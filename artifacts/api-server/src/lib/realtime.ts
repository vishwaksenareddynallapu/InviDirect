import type { Server } from "socket.io";

let io: Server | undefined;

export function attachRealtime(server: Server): void {
  io = server;
}

export function announceDataChange(): void {
  io?.emit("data:changed");
}