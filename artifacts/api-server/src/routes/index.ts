import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { iotIngestionRouter, iotManagementRouter } from "./iot";
import inventoryRouter from "./inventory";
import systemRouter from "./system";
import connectionsRouter from "./connections";
import { requireAppUser } from "../lib/auth";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(iotIngestionRouter);
router.use(authRouter);
router.use(requireAppUser);
router.use(inventoryRouter);
router.use(iotManagementRouter);
router.use(systemRouter);
router.use(connectionsRouter);

export default router;
