import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { mongoReady } from "../lib/mongo";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: mongoReady() ? "ok" : "degraded" });
  res.json(data);
});

export default router;
