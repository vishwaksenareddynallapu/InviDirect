import mongoose from "mongoose";
import { logger } from "./logger";

let connecting: Promise<void> | undefined;

export function mongoReady(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectMongo(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    logger.error("MONGODB_URI is not configured; persistent API routes will return 503");
    return;
  }
  if (mongoReady()) return;
  if (connecting) return connecting;

  connecting = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 10_000,
      autoIndex: process.env.NODE_ENV !== "production",
    })
    .then(() => {
      logger.info("Connected to MongoDB");
    })
    .catch((err: unknown) => {
      const error = err && typeof err === "object" ? err as Record<string, unknown> : {};
      const cause = error.cause && typeof error.cause === "object"
        ? error.cause as Record<string, unknown>
        : {};
      const safeMessage = (value: unknown) => String(value ?? "")
        .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, "[redacted MongoDB URI]")
        .slice(0, 500);
      const reason = error.reason && typeof error.reason === "object"
        ? error.reason as Record<string, unknown>
        : {};
      const servers = reason.servers instanceof Map
        ? Array.from(reason.servers.values())
        : [];
      const serverErrors = servers.flatMap((server) => {
        if (!server || typeof server !== "object") return [];
        const failure = (server as Record<string, unknown>).error;
        if (!failure || typeof failure !== "object") return [];
        const detail = failure as Record<string, unknown>;
        return [{
          name: typeof detail.name === "string" ? detail.name : undefined,
          code: detail.code === undefined ? undefined : String(detail.code),
          message: safeMessage(detail.message),
        }];
      });
      logger.error({
        errorName: typeof error.name === "string" ? error.name : undefined,
        code: error.code === undefined ? undefined : String(error.code),
        message: safeMessage(error.message),
        causeName: typeof cause.name === "string" ? cause.name : undefined,
        causeCode: cause.code === undefined ? undefined : String(cause.code),
        causeMessage: safeMessage(cause.message),
        serverErrors,
      }, "MongoDB connection failed");
    })
    .finally(() => {
      connecting = undefined;
    });
  return connecting;
}

export function requireMongo(_req: unknown, res: any, next: () => void): void {
  if (!mongoReady()) {
    res.status(503).json({
      error: "MongoDB is not connected. Check the Atlas URI and network access configuration.",
    });
    return;
  }
  next();
}