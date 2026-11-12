import type { Request } from "express";
import type { Actor } from "./models";
import { AuditLog } from "./models";

export async function writeAudit(
  req: Request,
  actor: Actor | null,
  action: string,
  resource: string,
  resourceId?: string | null,
) {
  await AuditLog.create({
    userId: actor?.id ?? null,
    actorName: actor?.name ?? actor?.email ?? null,
    action,
    resource,
    resourceId: resourceId ?? null,
    timestamp: new Date(),
    ip: req.ip ?? null,
  });
}