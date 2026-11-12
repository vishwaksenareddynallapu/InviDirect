import { createHash, timingSafeEqual } from "node:crypto";
import mqtt from "mqtt";
import {
  IngestRfidBody,
  UpdateDeviceStatusBody,
} from "@workspace/api-zod";
import { Alert, IoTDevice, RFIDEvent, RFIDTag, Warehouse } from "./models";
import { logger } from "./logger";
import { announceDataChange } from "./realtime";
import { recordSensorReading } from "../routes/iot";

let started = false;

function matchesDeviceToken(plainToken: string, storedHash: string): boolean {
  const supplied = createHash("sha256").update(plainToken, "utf8").digest();
  const stored = Buffer.from(storedHash, "hex");
  return stored.length === supplied.length && timingSafeEqual(stored, supplied);
}

function topicScopeMatches(topic: string, device: any): boolean {
  const parts = topic.split("/");
  if (parts.length !== 7 || parts[0] !== "factory" || parts[2] !== "warehouse" || parts[4] !== "device") {
    return false;
  }
  return (
    parts[1] === device.factoryId &&
    parts[3] === (device.warehouseId ?? "-") &&
    parts[5] === device.deviceId &&
    ["sensor", "rfid", "status"].includes(parts[6])
  );
}

async function saveRfidEvent(payload: unknown, device: any) {
  const parsed = IngestRfidBody.safeParse(payload);
  if (!parsed.success || parsed.data.deviceId !== device.deviceId) {
    throw new Error("Invalid RFID payload for this device.");
  }
  const tag = await RFIDTag.findOne({ tagId: parsed.data.tagId, status: "active" });
  const warehouse = tag ? await Warehouse.findById(tag.warehouseId).lean() : null;
  const matched = Boolean(
    tag &&
      warehouse &&
      warehouse.factoryId === device.factoryId &&
      (!device.warehouseId || device.warehouseId === tag.warehouseId),
  );
  await RFIDEvent.create({
    deviceId: device.deviceId,
    tagId: parsed.data.tagId,
    productId: matched ? tag?.productId : null,
    status: matched ? "matched" : "unauthorized",
    timestamp: parsed.data.timestamp ?? new Date(),
  });
  device.lastSeen = new Date();
  device.status = "ONLINE";
  await device.save();
  if (matched && tag) {
    tag.location = device.name;
    await tag.save();
  } else {
    const dedupeKey = `rfid:${device.deviceId}:${parsed.data.tagId}`;
    await Alert.findOneAndUpdate(
      { dedupeKey, status: "active" },
      {
        $setOnInsert: {
          factoryId: device.factoryId,
          warehouseId: device.warehouseId ?? null,
          entityName: device.name,
          type: "unauthorized_rfid",
          severity: "HIGH",
          message: `Unrecognized or out-of-scope RFID tag ${parsed.data.tagId} was read by ${device.name}.`,
          status: "active",
          timestamp: new Date(),
          dedupeKey,
          isSimulated: false,
        },
      },
      { upsert: true },
    );
  }
}

async function handleBrokerMessage(topic: string, message: Buffer) {
  let payload: Record<string, unknown>;
  try {
    const decoded: unknown = JSON.parse(message.toString("utf8"));
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
      throw new Error("Payload must be a JSON object.");
    }
    payload = decoded as Record<string, unknown>;
  } catch (error) {
    logger.warn({ topic, err: error }, "Ignoring malformed MQTT message");
    return;
  }

  const deviceId = typeof payload.deviceId === "string" ? payload.deviceId : "";
  const token = typeof payload.deviceToken === "string" ? payload.deviceToken : "";
  if (!deviceId || !token) {
    logger.warn({ topic }, "Ignoring MQTT message without device credentials");
    return;
  }
  const device = await IoTDevice.findOne({ deviceId });
  if (!device || !topicScopeMatches(topic, device) || !matchesDeviceToken(token, device.tokenHash)) {
    logger.warn({ topic, deviceId }, "Ignoring MQTT message with invalid scope or credentials");
    return;
  }

  const kind = topic.split("/")[6];
  try {
    if (kind === "sensor") {
      await recordSensorReading(payload, device, "live");
    } else if (kind === "rfid") {
      await saveRfidEvent(payload, device);
      announceDataChange();
    } else {
      const parsed = UpdateDeviceStatusBody.safeParse(payload);
      if (!parsed.success || parsed.data.deviceId !== device.deviceId) {
        throw new Error("Invalid device status payload.");
      }
      device.status = parsed.data.status ?? "ONLINE";
      device.firmwareVersion = parsed.data.firmwareVersion;
      device.lastSeen = new Date();
      await device.save();
      announceDataChange();
    }
  } catch (error) {
    logger.warn({ topic, deviceId, err: error }, "Could not process MQTT message");
  }
}

export function startMqttSubscriber(): void {
  if (started) return;
  const brokerUrl = process.env.MQTT_URL;
  if (!brokerUrl) {
    logger.info("MQTT bridge is idle; MQTT_URL has not been configured");
    return;
  }
  started = true;
  const client = mqtt.connect(brokerUrl, {
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined,
    clientId: process.env.MQTT_CLIENT_ID || `factory-inventory-${process.pid}`,
    reconnectPeriod: 5_000,
    connectTimeout: 20_000,
    clean: true,
  });

  client.on("connect", () => {
    logger.info("Connected to configured MQTT broker");
    client.subscribe("factory/+/warehouse/+/device/+/+", { qos: 1 }, (error) => {
      if (error) logger.error({ err: error }, "Could not subscribe to MQTT inventory topics");
    });
  });
  client.on("message", (topic, message) => {
    void handleBrokerMessage(topic, message).catch((error: unknown) => {
      logger.warn({ topic, err: error }, "MQTT message handler failed");
    });
  });
  client.on("error", (error) => {
    logger.error({ err: error }, "MQTT broker connection error");
  });
  client.on("close", () => {
    logger.warn("MQTT broker connection closed; reconnecting");
  });
}