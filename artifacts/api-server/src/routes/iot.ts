import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Router, type IRouter, type RequestHandler } from "express";
import mongoose from "mongoose";
import {
  GetDeviceParams,
  GetDeviceResponse,
  IngestRfidBody,
  IngestRfidResponse,
  IngestSensorDataBody,
  IngestSensorDataResponse,
  ListDevicesResponse,
  ListRfidTagsResponse,
  ListSensorReadingsParams,
  ListSensorReadingsResponse,
  RegisterDeviceBody,
  RegisterDeviceResponse,
  RegisterRfidTagBody,
  RegisterRfidTagResponse,
  UpdateDeviceStatusBody,
  UpdateDeviceStatusResponse,
} from "@workspace/api-zod";
import {
  Alert,
  Factory,
  Inventory,
  IoTDevice,
  Product,
  RFIDEvent,
  RFIDTag,
  SensorReading,
  Warehouse,
} from "../lib/models";
import { logger } from "../lib/logger";
import { announceDataChange } from "../lib/realtime";
import {
  idOf,
  iso,
  serializeDevice,
  serializeSensorReading,
} from "../lib/serializers";
import { mongoReady } from "../lib/mongo";
import { getAuthenticatedActor, requireRoles } from "../lib/auth";

const router: IRouter = Router();
const managerRouter: IRouter = Router();
const sha256 = (value: string) =>
  createHash("sha256").update(value, "utf8").digest();

const requireDeviceToken: RequestHandler = async (req, res, next) => {
  const deviceId = typeof req.body?.deviceId === "string" ? req.body.deviceId : "";
  const token = req.get("X-Device-Token") ?? "";
  if (!mongoReady()) {
    res.status(503).json({ error: "MongoDB is not connected." });
    return;
  }
  if (!deviceId) {
    res.status(401).json({ error: "Device ID and X-Device-Token are required." });
    return;
  }
  try {
    const device = await IoTDevice.findOne({ deviceId });
    if (!token && req.body?.source === "simulated") {
      const actor = await getAuthenticatedActor(req);
      if (
        actor &&
        ["SUPER_ADMIN", "FACTORY_ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_MANAGER"].includes(actor.role) &&
        device
      ) {
        res.locals.device = device;
        res.locals.readingSource = "simulated";
        next();
        return;
      }
      res.status(actor ? 403 : 401).json({ error: actor ? "Only signed-in inventory managers can submit simulated readings." : "Authentication required." });
      return;
    }
    if (!token) {
      res.status(401).json({ error: "Device ID and X-Device-Token are required." });
      return;
    }
    const suppliedHash = sha256(token);
    if (!device) {
      res.status(401).json({ error: "Invalid device credentials." });
      return;
    }
    const storedHash = Buffer.from(device.tokenHash, "hex");
    if (
      storedHash.length !== suppliedHash.length ||
      !timingSafeEqual(storedHash, suppliedHash)
    ) {
      res.status(401).json({ error: "Invalid device credentials." });
      return;
    }
    res.locals.device = device;
    res.locals.readingSource = "live";
    next();
  } catch (error) {
    next(error);
  }
};

function addAlertOnce(
  type: string,
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  message: string,
  data: { factoryId?: string | null; warehouseId?: string | null; entityName?: string | null; dedupeKey: string },
) {
  return Alert.findOneAndUpdate(
    { dedupeKey: data.dedupeKey, status: "active" },
    {
      $setOnInsert: {
        type,
        severity,
        message,
        factoryId: data.factoryId ?? null,
        warehouseId: data.warehouseId ?? null,
        entityName: data.entityName ?? null,
        dedupeKey: data.dedupeKey,
        status: "active",
        timestamp: new Date(),
        isSimulated: false,
      },
    },
    { upsert: true, new: true },
  );
}

async function evaluateStock(product: any, warehouseId: string | null) {
  const rows = await Inventory.find({
    productId: idOf(product),
    ...(warehouseId ? { warehouseId } : {}),
    isSimulated: false,
  });
  const quantity = rows.reduce((sum, row) => sum + row.quantity, 0);
  const warehouse = warehouseId ? await Warehouse.findById(warehouseId).lean() : null;
  if (quantity <= 0) {
    await Alert.updateMany(
      {
        dedupeKey: `stock:${idOf(product)}:${warehouseId ?? "all"}:low`,
        status: "active",
      },
      { $set: { status: "resolved", resolvedAt: new Date() } },
    );
    await addAlertOnce(
      "out_of_stock",
      "HIGH",
      `${product.name} is out of stock.`,
      {
        warehouseId,
        factoryId: warehouse?.factoryId ?? null,
        entityName: product.name,
        dedupeKey: `stock:${idOf(product)}:${warehouseId ?? "all"}:out`,
      },
    );
  } else if (quantity <= Number(product.reorderLevel || product.minimumStock || 0)) {
    await Alert.updateMany(
      {
        dedupeKey: `stock:${idOf(product)}:${warehouseId ?? "all"}:out`,
        status: "active",
      },
      { $set: { status: "resolved", resolvedAt: new Date() } },
    );
    await addAlertOnce(
      "low_stock",
      "MEDIUM",
      `${product.name} has ${quantity} ${product.unit} remaining.`,
      {
        warehouseId,
        factoryId: warehouse?.factoryId ?? null,
        entityName: product.name,
        dedupeKey: `stock:${idOf(product)}:${warehouseId ?? "all"}:low`,
      },
    );
  } else {
    await Alert.updateMany(
      {
        dedupeKey: {
          $in: [
            `stock:${idOf(product)}:${warehouseId ?? "all"}:low`,
            `stock:${idOf(product)}:${warehouseId ?? "all"}:out`,
          ],
        },
        status: "active",
      },
      { $set: { status: "resolved", resolvedAt: new Date() } },
    );
  }
}

export async function recordSensorReading(
  payload: unknown,
  device: any,
  source: "live" | "simulated" = "live",
) {
  const parsed = IngestSensorDataBody.safeParse(payload);
  if (!parsed.success) {
    throw new Error(`Invalid sensor payload: ${parsed.error.message}`);
  }
  const data = parsed.data;
  if (data.deviceId !== device.deviceId) {
    throw new Error("The device ID does not match the authenticated device.");
  }
  if (device.productId && data.productId && device.productId !== data.productId) {
    throw new Error("This device is not associated with the submitted product.");
  }

  const timestamp = data.timestamp ? new Date(data.timestamp) : new Date();
  if (Number.isNaN(timestamp.getTime())) throw new Error("Invalid sensor timestamp.");
  const productId = device.productId ?? data.productId ?? null;
  const sensorType = data.sensorType.toLowerCase();
  const temperature =
    data.temperature ??
    (sensorType.includes("temperature") || sensorType === "temp" ? data.value : null);
  const humidity =
    data.humidity ??
    (sensorType.includes("humidity") ? data.value : null);

  const reading = await SensorReading.create({
    deviceId: device.deviceId,
    sensorType: data.sensorType,
    value: data.value,
    unit: data.unit,
    productId,
    warehouseId: device.warehouseId ?? null,
    temperature: temperature ?? null,
    humidity: humidity ?? null,
    timestamp,
    source,
  });

  if (source === "live") {
    device.status = "ONLINE";
    device.lastSeen = new Date();
    await device.save();
  }

  if (source === "live" && temperature !== null && device.maxTemperature != null && temperature > device.maxTemperature) {
    await addAlertOnce(
      "temperature_high",
      "HIGH",
      `${device.name} reported ${temperature}°; configured maximum is ${device.maxTemperature}°.`,
      {
        factoryId: device.factoryId,
        warehouseId: device.warehouseId,
        entityName: device.name,
        dedupeKey: `environment:${device.deviceId}:temperature`,
      },
    );
  } else if (source === "live" && temperature !== null && device.maxTemperature != null && temperature <= device.maxTemperature) {
    await Alert.updateOne(
      { dedupeKey: `environment:${device.deviceId}:temperature`, status: "active" },
      { $set: { status: "resolved", resolvedAt: new Date() } },
    );
  }
  if (source === "live" && humidity !== null && device.maxHumidity != null && humidity > device.maxHumidity) {
    await addAlertOnce(
      "humidity_high",
      "HIGH",
      `${device.name} reported ${humidity}% humidity; configured maximum is ${device.maxHumidity}%.`,
      {
        factoryId: device.factoryId,
        warehouseId: device.warehouseId,
        entityName: device.name,
        dedupeKey: `environment:${device.deviceId}:humidity`,
      },
    );
  } else if (source === "live" && humidity !== null && device.maxHumidity != null && humidity <= device.maxHumidity) {
    await Alert.updateOne(
      { dedupeKey: `environment:${device.deviceId}:humidity`, status: "active" },
      { $set: { status: "resolved", resolvedAt: new Date() } },
    );
  }

  if (
    source === "live" &&
    device.updateInventory &&
    productId &&
    (sensorType.includes("weight") || sensorType.includes("load_cell"))
  ) {
    const product = await Product.findById(productId);
    if (product) {
      const unit = data.unit.toLowerCase();
      const productUnit = product.unit.toLowerCase();
      let measuredQuantity = data.value;
      if (unit === "g" && productUnit === "kg") measuredQuantity /= 1000;
      else if (unit === "kg" && productUnit === "g") measuredQuantity *= 1000;
      else if ((unit === "tonne" || unit === "tonnes" || unit === "t") && productUnit === "kg") measuredQuantity *= 1000;
      else if (unit === "kg" && (productUnit === "tonne" || productUnit === "tonnes" || productUnit === "t")) measuredQuantity /= 1000;

      if (unit === productUnit || ["kg:g", "g:kg", "kg:tonne", "tonne:kg", "kg:tonnes", "tonnes:kg", "kg:t", "t:kg"].includes(`${unit}:${productUnit}`)) {
        const inventory = await Inventory.findOne({
          productId,
          warehouseId: device.warehouseId,
        });
        if (inventory) {
          inventory.quantity = Math.max(0, measuredQuantity);
          await inventory.save();
          await evaluateStock(product, device.warehouseId ?? null);
        }
      }
    }
  }

  announceDataChange();
  return reading;
}

router.post("/iot/sensor-data", requireDeviceToken, async (req, res, next): Promise<void> => {
  try {
    const result = await recordSensorReading(
      req.body,
      res.locals.device,
      res.locals.readingSource === "simulated" ? "simulated" : "live",
    );
    res.status(201).json(
      IngestSensorDataResponse.parse(serializeSensorReading(result)),
    );
  } catch (error) {
    next(error);
  }
});

router.post("/iot/rfid", requireDeviceToken, async (req, res, next): Promise<void> => {
  const parsed = IngestRfidBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const device = res.locals.device;
    const tag = await RFIDTag.findOne({ tagId: parsed.data.tagId, status: "active" });
    const warehouse = tag ? await Warehouse.findById(tag.warehouseId).lean() : null;
    const matched = Boolean(
      tag &&
      warehouse &&
      warehouse.factoryId === device.factoryId &&
      (!device.warehouseId || device.warehouseId === tag.warehouseId),
    );
    const timestamp = parsed.data.timestamp ? new Date(parsed.data.timestamp) : new Date();
    const event = await RFIDEvent.create({
      deviceId: device.deviceId,
      tagId: parsed.data.tagId,
      productId: matched ? tag?.productId : null,
      status: matched ? "matched" : "unauthorized",
      timestamp,
    });

    device.lastSeen = new Date();
    device.status = "ONLINE";
    await device.save();

    if (matched && tag) {
      tag.location = device.name;
      await tag.save();
    } else {
      await addAlertOnce(
        "unauthorized_rfid",
        "HIGH",
        `Unrecognized or out-of-scope RFID tag ${parsed.data.tagId} was read by ${device.name}.`,
        {
          factoryId: device.factoryId,
          warehouseId: device.warehouseId,
          entityName: device.name,
          dedupeKey: `rfid:${device.deviceId}:${parsed.data.tagId}`,
        },
      );
    }
    announceDataChange();
    res.status(201).json(
      IngestRfidResponse.parse({
        id: idOf(event),
        deviceId: event.deviceId,
        tagId: event.tagId,
        productId: event.productId ?? null,
        status: event.status,
        timestamp: iso(event.timestamp),
      }),
    );
  } catch (error) {
    next(error);
  }
});

router.post("/iot/device-status", requireDeviceToken, async (req, res, next): Promise<void> => {
  const parsed = UpdateDeviceStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const device = res.locals.device;
    device.firmwareVersion = parsed.data.firmwareVersion;
    device.status = parsed.data.status ?? "ONLINE";
    device.lastSeen = new Date();
    await device.save();
    announceDataChange();
    res.json(UpdateDeviceStatusResponse.parse(serializeDevice(device)));
  } catch (error) {
    next(error);
  }
});

managerRouter.get("/iot/devices", async (_req, res, next): Promise<void> => {
  try {
    const devices = await IoTDevice.find().sort({ createdAt: -1 }).limit(500);
    res.json(ListDevicesResponse.parse(devices.map(serializeDevice)));
  } catch (error) {
    next(error);
  }
});

managerRouter.post(
  "/iot/devices",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "WAREHOUSE_MANAGER"),
  async (req, res, next): Promise<void> => {
  const parsed = RegisterDeviceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const data = parsed.data;
    const factory = await Factory.findById(data.factoryId);
    if (!factory || factory.status !== "active") {
      res.status(400).json({ error: "Choose an active factory." });
      return;
    }
    if (data.warehouseId) {
      const warehouse = await Warehouse.findById(data.warehouseId);
      if (!warehouse || warehouse.factoryId !== data.factoryId) {
        res.status(400).json({ error: "The warehouse must belong to the selected factory." });
        return;
      }
    }
    if (data.productId) {
      const product = await Product.findById(data.productId);
      if (!product) {
        res.status(400).json({ error: "The associated product does not exist." });
        return;
      }
    }
    const token = randomBytes(32).toString("base64url");
    const device = await IoTDevice.create({
      deviceId: data.deviceId,
      name: data.name,
      deviceType: data.deviceType,
      factoryId: data.factoryId,
      warehouseId: data.warehouseId ?? null,
      sensorType: data.sensorType ?? null,
      productId: data.productId ?? null,
      updateInventory: data.updateInventory ?? false,
      maxTemperature: data.maxTemperature ?? null,
      maxHumidity: data.maxHumidity ?? null,
      firmwareVersion: data.firmwareVersion ?? null,
      status: "OFFLINE",
      tokenHash: sha256(token).toString("hex"),
    });
    const response = RegisterDeviceResponse.parse({
      ...serializeDevice(device),
      deviceToken: token,
    });
    res.status(201).json(response);
    announceDataChange();
  } catch (error) {
    if (error instanceof mongoose.Error || (error as { code?: number }).code === 11000) {
      res.status(409).json({ error: "That device ID is already registered." });
      return;
    }
    next(error);
  }
  },
);

managerRouter.get("/iot/devices/:id", async (req, res, next): Promise<void> => {
  const params = GetDeviceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const { id } = params.data;
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { $or: [{ _id: id }, { deviceId: id }] }
      : { deviceId: id };
    const device = await IoTDevice.findOne(query);
    if (!device) {
      res.status(404).json({ error: "Device not found." });
      return;
    }
    res.json(GetDeviceResponse.parse(serializeDevice(device)));
  } catch (error) {
    next(error);
  }
});

managerRouter.get("/iot/sensors/:id/readings", async (req, res, next): Promise<void> => {
  const params = ListSensorReadingsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const { id } = params.data;
    const device = mongoose.Types.ObjectId.isValid(id)
      ? await IoTDevice.findById(id)
      : await IoTDevice.findOne({ deviceId: id });
    const deviceId = device?.deviceId ?? id;
    const readings = await SensorReading.find({ deviceId })
      .sort({ timestamp: -1 })
      .limit(500);
    res.json(ListSensorReadingsResponse.parse(readings.map(serializeSensorReading)));
  } catch (error) {
    next(error);
  }
});

managerRouter.get("/iot/rfid-tags", async (_req, res, next): Promise<void> => {
  try {
    const tags = await RFIDTag.find().sort({ createdAt: -1 }).limit(500);
    const products = await Product.find({ _id: { $in: tags.map((tag) => tag.productId) } });
    const productNames = new Map(products.map((product) => [idOf(product), product.name]));
    res.json(
      ListRfidTagsResponse.parse(
        tags.map((tag) => ({
          id: idOf(tag),
          tagId: tag.tagId,
          productId: tag.productId,
          productName: productNames.get(tag.productId) ?? null,
          batchNumber: tag.batchNumber ?? null,
          lotNumber: tag.lotNumber ?? null,
          warehouseId: tag.warehouseId,
          location: tag.location ?? null,
          status: tag.status,
        })),
      ),
    );
  } catch (error) {
    next(error);
  }
});

managerRouter.post(
  "/iot/rfid-tags",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "INVENTORY_MANAGER"),
  async (req, res, next): Promise<void> => {
  const parsed = RegisterRfidTagBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const data = parsed.data;
    const [product, warehouse] = await Promise.all([
      Product.findById(data.productId),
      Warehouse.findById(data.warehouseId),
    ]);
    if (!product || !warehouse || warehouse.status !== "active") {
      res.status(400).json({ error: "Choose an existing product and active warehouse." });
      return;
    }
    const tag = await RFIDTag.create({
      tagId: data.tagId.trim(),
      productId: data.productId,
      batchNumber: data.batchNumber ?? null,
      lotNumber: data.lotNumber ?? null,
      warehouseId: data.warehouseId,
      location: data.location ?? null,
      status: "active",
    });
    const response = RegisterRfidTagResponse.parse({
      id: idOf(tag),
      tagId: tag.tagId,
      productId: tag.productId,
      productName: product.name,
      batchNumber: tag.batchNumber ?? null,
      lotNumber: tag.lotNumber ?? null,
      warehouseId: tag.warehouseId,
      location: tag.location ?? null,
      status: tag.status,
    });
    res.status(201).json(response);
    announceDataChange();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      res.status(409).json({ error: "That RFID tag is already registered." });
      return;
    }
    next(error);
  }
  },
);

export { router as iotIngestionRouter, managerRouter as iotManagementRouter };