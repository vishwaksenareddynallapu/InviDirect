import dotenv from "dotenv";
dotenv.config({ path: new URL("../.env", import.meta.url) });
import "dotenv/config";
import app from "./app";
import { logger } from "./lib/logger";
import { connectMongo } from "./lib/mongo";
import { attachRealtime } from "./lib/realtime";
import { startMqttSubscriber } from "./lib/mqtt";
import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";

const port = Number(process.env["PORT"] || 5000);
if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT value: "${port}"`);

const server = createServer(app);
const socket = new SocketServer(server, {
  path: "/api/socket.io",
  cors: {
    origin: (process.env.CORS_ORIGINS ?? "http://localhost:5173,http://127.0.0.1:5173").split(",").map((value) => value.trim()).filter(Boolean),
    credentials: true,
  },
});
attachRealtime(socket);
socket.on("connection", (client) => {
  client.emit("connected", { service: "inventory-api" });
});

void connectMongo();
const retryMongo = setInterval(() => void connectMongo(), 30_000);
retryMongo.unref();
startMqttSubscriber();

server.listen(port, () => {
  logger.info({ port }, "Server listening");
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    clearInterval(retryMongo);
    socket.close();
    server.close(() => {
      logger.info({ signal }, "Server stopped");
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
