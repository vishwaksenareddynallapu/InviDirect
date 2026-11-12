import { createHash, randomBytes } from "node:crypto";
import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import {
  GenerateDemoDataResponse,
  GetCurrentUserResponse,
  GetDashboardSummaryResponse,
  GetDemoSettingsResponse,
  GetInsightsResponse,
  GetStockMovementReportQueryParams,
  GetStockMovementReportResponse,
  ListAlertsQueryParams,
  ListAlertsResponse,
  ListAuditLogsResponse,
  ListUsersResponse,
  ResolveAlertParams,
  ResolveAlertResponse,
  UpdateDemoSettingsBody,
  UpdateDemoSettingsResponse,
  UpdateUserRoleBody,
  UpdateUserRoleParams,
  UpdateUserRoleResponse,
} from "@workspace/api-zod";
import {
  AIInsight,
  Alert,
  AppSetting,
  AppUser,
  AuditLog,
  Factory,
  Inventory,
  IoTDevice,
  Product,
  SensorReading,
  Supplier,
  Transaction,
  Warehouse,
  DirectConnection,
} from "../lib/models";
import { requireRoles } from "../lib/auth";
import { writeAudit } from "../lib/audit";
import { announceDataChange } from "../lib/realtime";
import { actorFrom, idOf, iso, serializeAlert, serializeTransaction } from "../lib/serializers";

const router: IRouter = Router();
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

function validId(value: string) {
  return mongoose.Types.ObjectId.isValid(value);
}

function makeMovementSeries(from: Date, to: Date, rows: any[]) {
  const points: Array<{ date: string; stockIn: number; stockOut: number; isSimulated: boolean }> = [];
  const groups = new Map<string, { date: string; stockIn: number; stockOut: number; isSimulated: boolean }>();
  for (let cursor = new Date(from); cursor <= to; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const key = cursor.toISOString().slice(0, 10);
    groups.set(key, { date: key, stockIn: 0, stockOut: 0, isSimulated: false });
  }
  for (const row of rows) {
    const key = new Date(row.timestamp).toISOString().slice(0, 10);
    const point = groups.get(key);
    if (!point) continue;
    const quantity = Math.abs(Number(row.quantity || 0));
    if (row.type === "stock_in") point.stockIn += quantity;
    else if (row.type === "stock_out") point.stockOut += quantity;
    else if (row.type === "adjustment") {
      if (Number(row.quantity) >= 0) point.stockIn += quantity;
      else point.stockOut += quantity;
    } else if (row.type === "transfer") {
      point.stockIn += quantity;
      point.stockOut += quantity;
    }
    point.isSimulated ||= Boolean(row.isSimulated);
  }
  for (const group of groups.values()) points.push(group);
  return points;
}

router.get("/auth/me", async (_req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    const user = await AppUser.findOne({ authId: actor.id });
    if (!user) {
      res.status(404).json({ error: "Application profile not found." });
      return;
    }
    res.json(
      GetCurrentUserResponse.parse({
        id: user.authId,
        email: user.email ?? null,
        name: user.name ?? null,
        role: user.role,
        factoryId: user.factoryId ?? null,
        accountType: user.role === "MANUFACTURER" ? "MANUFACTURER" : user.role === "CUSTOMER" ? "CUSTOMER" : "ADMIN",
        createdAt: user.createdAt,
      }),
    );
  } catch (error) {
    next(error);
  }
});

router.get("/dashboard/summary", async (_req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    if (actor.role !== "SUPER_ADMIN" && !actor.factoryId) { res.status(403).json({ error: "Your account is not linked to a factory." }); return; }
    const productFilter: Record<string, unknown> = { status: "active" };
    if (actor.role !== "SUPER_ADMIN") productFilter.factoryId = actor.factoryId;
    const [
      products,
      inventory,
      alerts,
      devices,
      transactions,
      simulatedFactory,
      simulatedWarehouse,
      simulatedSupplier,
      simulatedProduct,
      simulatedReading,
    ] = await Promise.all([
      Product.find(productFilter).lean(),
      Inventory.find(actor.role === "SUPER_ADMIN" ? {} : { productId: { $in: (await Product.find(productFilter).select("_id").lean()).map((p) => String(p._id)) } }).lean(),
      Alert.countDocuments({ status: "active", ...(actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId }) }),
      IoTDevice.find(actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId }).lean(),
      Transaction.find(actor.role === "SUPER_ADMIN" ? {} : { productId: { $in: (await Product.find(productFilter).select("_id").lean()).map((p) => String(p._id)) } }).sort({ timestamp: -1 }).limit(1000).lean(),
      Factory.exists({ isSimulated: true, ...(actor.role === "SUPER_ADMIN" ? {} : { _id: actor.factoryId }) }),
      Warehouse.exists({ isSimulated: true, ...(actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId }) }),
      Supplier.exists({ isSimulated: true }),
      Product.exists({ isSimulated: true, ...(actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId }) }),
      SensorReading.exists({ source: "simulated" }),
    ]);
    const productById = new Map(products.map((product) => [String(product._id), product]));
    const qtyByProduct = new Map<string, number>();
    let totalQuantity = 0;
    let simulatedInventory = false;
    for (const row of inventory) {
      totalQuantity += row.quantity;
      qtyByProduct.set(row.productId, (qtyByProduct.get(row.productId) ?? 0) + row.quantity);
      simulatedInventory ||= Boolean(row.isSimulated);
    }

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let inventoryValue = 0;
    let inventoryHasValue = false;
    for (const product of products) {
      const quantity = qtyByProduct.get(String(product._id)) ?? 0;
      if (quantity <= 0) outOfStockCount += 1;
      else if (quantity <= Math.max(product.reorderLevel ?? 0, product.minimumStock ?? 0)) lowStockCount += 1;
      if (typeof product.unitCost === "number") {
        inventoryHasValue = true;
        inventoryValue += quantity * product.unitCost;
      }
    }
    const now = Date.now();
    const onlineDeviceCount = devices.filter(
      (device) =>
        device.status === "ONLINE" &&
        device.lastSeen &&
        now - new Date(device.lastSeen).getTime() <= 5 * 60 * 1000,
    ).length;
    const simulated =
      Boolean(simulatedFactory || simulatedWarehouse || simulatedSupplier || simulatedProduct || simulatedReading) ||
      simulatedInventory ||
      transactions.some((row) => row.isSimulated);
    const end = new Date();
    const start = new Date(end.getTime() - 13 * 24 * 60 * 60 * 1000);
    const series = makeMovementSeries(start, end, transactions);
    const data = {
      productCount: products.length,
      totalQuantity,
      lowStockCount,
      outOfStockCount,
      activeAlertCount: alerts,
      onlineDeviceCount,
      offlineDeviceCount: Math.max(0, devices.length - onlineDeviceCount),
      inventoryValue: inventoryHasValue ? inventoryValue : null,
      recentTransactions: transactions.slice(0, 8).map(serializeTransaction),
      stockMovement: series.map(({ date, stockIn, stockOut }) => ({ date, stockIn, stockOut })),
      isSimulated: simulated,
    };
    res.json(GetDashboardSummaryResponse.parse(data));
  } catch (error) {
    next(error);
  }
});

router.get("/alerts", async (req, res, next): Promise<void> => {
  const parsed = ListAlertsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const actor = actorFrom(res);
    const filter: Record<string, unknown> = actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId };
    if (parsed.data.status && parsed.data.status !== "all") filter.status = parsed.data.status;
    const alerts = await Alert.find(filter).sort({ timestamp: -1 }).limit(500);
    res.json(ListAlertsResponse.parse(alerts.map(serializeAlert)));
  } catch (error) {
    next(error);
  }
});

router.patch(
  "/alerts/:id/resolve",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_MANAGER"),
  async (req, res, next): Promise<void> => {
  const parsed = ResolveAlertParams.safeParse(req.params);
  if (!parsed.success || !validId(parsed.data.id)) {
    res.status(404).json({ error: "Alert not found." });
    return;
  }
  try {
    const actor = actorFrom(res);
    const existingAlert = await Alert.findById(parsed.data.id);
    if (!existingAlert) { res.status(404).json({ error: "Alert not found." }); return; }
    if (actor.role !== "SUPER_ADMIN" && (!actor.factoryId || String(existingAlert.factoryId) !== String(actor.factoryId))) {
      res.status(403).json({ error: "You can only resolve alerts in your own factory." }); return;
    }
    const alert = await Alert.findByIdAndUpdate(
      parsed.data.id,
      { $set: { status: "resolved", resolvedBy: actor.id, resolvedAt: new Date() } },
      { new: true },
    );
    if (!alert) {
      res.status(404).json({ error: "Alert not found." });
      return;
    }
    await writeAudit(req, actorFrom(res), "resolved", "alert", parsed.data.id);
    res.json(ResolveAlertResponse.parse(serializeAlert(alert)));
    announceDataChange();
  } catch (error) {
    next(error);
  }
  },
);

router.get("/reports/stock-movement", async (req, res, next): Promise<void> => {
  const normalized = {
    ...req.query,
    from: typeof req.query.from === "string" ? new Date(req.query.from) : undefined,
    to: typeof req.query.to === "string" ? new Date(req.query.to) : undefined,
  };
  const parsed = GetStockMovementReportQueryParams.safeParse(normalized);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const now = new Date();
    const to = parsed.data.to ? new Date(parsed.data.to) : now;
    to.setUTCHours(23, 59, 59, 999);
    const from = parsed.data.from
      ? new Date(parsed.data.from)
      : new Date(to.getTime() - NINETY_DAYS);
    from.setUTCHours(0, 0, 0, 0);
    if (to.getTime() < from.getTime()) {
      res.status(400).json({ error: "The report end date must be on or after the start date." });
      return;
    }
    if (to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
      res.status(400).json({ error: "Choose a report range of one year or less." });
      return;
    }
    const transactions = await Transaction.find({
      timestamp: { $gte: from, $lte: to },
    }).sort({ timestamp: 1 }).lean();
    res.json(GetStockMovementReportResponse.parse(makeMovementSeries(from, to, transactions)));
  } catch (error) {
    next(error);
  }
});

router.get(
  "/owner/overview",
  requireRoles("SUPER_ADMIN"),
  async (_req, res, next): Promise<void> => {
    try {
      const since = new Date(Date.now() - THIRTY_DAYS);
      const [
        totalUsers,
        newUsersLast30Days,
        superAdmins,
        factories,
        warehouses,
        products,
        devices,
        activeAlerts,
        directConnections,
      ] = await Promise.all([
        AppUser.countDocuments(),
        AppUser.countDocuments({ createdAt: { $gte: since } }),
        AppUser.countDocuments({ role: "SUPER_ADMIN" }),
        Factory.countDocuments(),
        Warehouse.countDocuments(),
        Product.countDocuments(),
        IoTDevice.countDocuments(),
        Alert.countDocuments({ status: "active" }),
        DirectConnection.countDocuments(),
      ]);
      res.json({
        totalUsers,
        newUsersLast30Days,
        superAdmins,
        factories,
        warehouses,
        products,
        devices,
        activeAlerts,
        directConnections,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get("/users", async (_req, res, next): Promise<void> => {
  try {
    const users = await AppUser.find().sort({ createdAt: 1 }).limit(500);
    res.json(
      ListUsersResponse.parse(
        users.map((user) => ({
          id: user.authId,
          email: user.email ?? null,
          name: user.name ?? null,
          role: user.role,
          createdAt: user.createdAt,
        })),
      ),
    );
  } catch (error) {
    next(error);
  }
});

router.patch(
  "/users/:id/role",
  requireRoles("SUPER_ADMIN"),
  async (req, res, next): Promise<void> => {
    const params = UpdateUserRoleParams.safeParse(req.params);
    const body = UpdateUserRoleBody.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({ error: params.error?.message ?? body.error?.message });
      return;
    }
    try {
      const target = await AppUser.findOne({ authId: params.data.id });
      if (!target) {
        res.status(404).json({ error: "User not found." });
        return;
      }
      if (
        target.role === "SUPER_ADMIN" &&
        body.data.role !== "SUPER_ADMIN" &&
        (await AppUser.countDocuments({ role: "SUPER_ADMIN" })) <= 1
      ) {
        res.status(409).json({ error: "At least one super administrator must remain." });
        return;
      }
      target.role = body.data.role;
      await target.save();
      await writeAudit(req, actorFrom(res), "role_updated", "user", target.authId);
      const response = {
        id: target.authId,
        email: target.email ?? null,
        name: target.name ?? null,
        role: target.role,
        createdAt: target.createdAt,
      };
      res.json(UpdateUserRoleResponse.parse(response));
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.get("/audit-logs", async (_req, res, next): Promise<void> => {
  try {
    const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(500);
    res.json(
      ListAuditLogsResponse.parse(
        logs.map((log) => ({
          id: idOf(log),
          userId: log.userId ?? null,
          actorName: log.actorName ?? null,
          action: log.action,
          resource: log.resource,
          resourceId: log.resourceId ?? null,
          timestamp: log.timestamp,
        })),
      ),
    );
  } catch (error) {
    next(error);
  }
});

router.get("/demo/settings", async (_req, res, next): Promise<void> => {
  try {
    let setting = await AppSetting.findOne({ key: "demoGeneratorEnabled" });
    if (!setting) {
      setting = await AppSetting.create({ key: "demoGeneratorEnabled", value: true });
    }
    res.json(GetDemoSettingsResponse.parse({ enabled: setting.value === true }));
  } catch (error) {
    next(error);
  }
});

router.patch(
  "/demo/settings",
  requireRoles("SUPER_ADMIN"),
  async (req, res, next): Promise<void> => {
    const parsed = UpdateDemoSettingsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const setting = await AppSetting.findOneAndUpdate(
        { key: "demoGeneratorEnabled" },
        { $set: { value: parsed.data.enabled } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      await writeAudit(req, actorFrom(res), parsed.data.enabled ? "enabled" : "disabled", "demo_generator");
      res.json(UpdateDemoSettingsResponse.parse({ enabled: setting.value === true }));
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/demo/generate",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN"),
  async (req, res, next): Promise<void> => {
    try {
      const setting = await AppSetting.findOne({ key: "demoGeneratorEnabled" });
      if (setting?.value === false) {
        res.status(403).json({ error: "The demo data generator is disabled by a super administrator." });
        return;
      }
      if (await Factory.exists({ isSimulated: true, name: "Example operations network" })) {
        res.status(409).json({ error: "The simulated example network already exists." });
        return;
      }

      const createdIds: Array<{ model: any; id: string }> = [];
      const remember = (model: any, document: any) => {
        createdIds.push({ model, id: idOf(document) });
        return document;
      };
      try {
        const factory = remember(
          Factory,
          await Factory.create({
            name: "Example operations network",
            industryType: "General manufacturing",
            address: "Simulated dataset",
            status: "active",
            isSimulated: true,
          }),
        );
        const north = remember(
          Warehouse,
          await Warehouse.create({
            factoryId: idOf(factory),
            name: "Example warehouse · North",
            location: "Simulated",
            capacity: 2400,
            manager: "Demo data",
            status: "active",
            isSimulated: true,
          }),
        );
        const south = remember(
          Warehouse,
          await Warehouse.create({
            factoryId: idOf(factory),
            name: "Example warehouse · South",
            location: "Simulated",
            capacity: 1800,
            manager: "Demo data",
            status: "active",
            isSimulated: true,
          }),
        );
        const supplier = remember(
          Supplier,
          await Supplier.create({
            name: "Example component supplier",
            contactPerson: "Demo data",
            email: "demo@example.invalid",
            leadTimeDays: 12,
            status: "active",
            isSimulated: true,
          }),
        );

        const catalog = [
          { sku: "SIM-RAW-001", name: "Aluminum housing", category: "Raw material", unit: "pieces", quantity: 82, minimumStock: 24, reorderLevel: 30, unitCost: 14.25, warehouse: north },
          { sku: "SIM-PKG-002", name: "Shipping carton · large", category: "Packaging", unit: "pieces", quantity: 16, minimumStock: 18, reorderLevel: 20, unitCost: 1.2, warehouse: north },
          { sku: "SIM-MRO-003", name: "Bearing assembly", category: "Maintenance", unit: "pieces", quantity: 140, minimumStock: 25, reorderLevel: 40, unitCost: 8.7, warehouse: south },
          { sku: "SIM-FIN-004", name: "Control module", category: "Finished goods", unit: "pieces", quantity: 37, minimumStock: 15, reorderLevel: 22, unitCost: 42, warehouse: south },
        ];
        const products: Array<{ product: any; warehouse: any; quantity: number }> = [];
        for (const item of catalog) {
          const product = remember(
            Product,
            await Product.create({
              sku: item.sku,
              name: item.name,
              category: item.category,
              unit: item.unit,
              minimumStock: item.minimumStock,
              reorderLevel: item.reorderLevel,
              maximumStock: item.quantity * 3,
              unitCost: item.unitCost,
              supplierId: idOf(supplier),
              status: "active",
              isSimulated: true,
            }),
          );
          remember(
            Inventory,
            await Inventory.create({
              productId: idOf(product),
              warehouseId: idOf(item.warehouse),
              quantity: item.quantity,
              storageLocation: `SIM-${idOf(item.warehouse).slice(-4)}-A1`,
              isSimulated: true,
            }),
          );
          products.push({ product, warehouse: item.warehouse, quantity: item.quantity });
        }

        const now = Date.now();
        let transactionCount = 0;
        for (const [productIndex, entry] of products.entries()) {
          for (let day = 1; day <= 14; day += 1) {
            const isIn = day % 4 === 0;
            const quantity = isIn ? 12 + productIndex * 2 : 2 + ((day + productIndex) % 6);
            remember(
              Transaction,
              await Transaction.create({
                productId: idOf(entry.product),
                productName: entry.product.name,
                type: isIn ? "stock_in" : "stock_out",
                quantity,
                unit: entry.product.unit,
                sourceWarehouseId: isIn ? null : idOf(entry.warehouse),
                targetWarehouseId: isIn ? idOf(entry.warehouse) : null,
                reason: "Simulated training record",
                supplierId: idOf(supplier),
                userId: actorFrom(res).id,
                timestamp: new Date(now - (15 - day) * 24 * 60 * 60 * 1000),
                isSimulated: true,
              }),
            );
            transactionCount += 1;
          }
        }

        const deviceId = `SIM-SENSOR-${randomBytes(3).toString("hex").toUpperCase()}`;
        const device = remember(
          IoTDevice,
          await IoTDevice.create({
            deviceId,
            name: "Example temperature sensor · simulated",
            deviceType: "environmental sensor",
            factoryId: idOf(factory),
            warehouseId: idOf(north),
            sensorType: "temperature",
            tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
            status: "OFFLINE",
            lastSeen: null,
            maxTemperature: 34,
          }),
        );
        for (let index = 0; index < 8; index += 1) {
          const temperature = [21.4, 21.6, 22.1, 21.9, 22.5, 22.2, 21.8, 22.4][index];
          remember(
            SensorReading,
            await SensorReading.create({
              deviceId,
              sensorType: "temperature",
              value: temperature,
              unit: "°C",
              warehouseId: idOf(north),
              temperature,
              timestamp: new Date(now - index * 60 * 60 * 1000),
              source: "simulated",
            }),
          );
        }
        const lowProduct = products[1];
        remember(
          Alert,
          await Alert.create({
            factoryId: idOf(factory),
            warehouseId: idOf(lowProduct.warehouse),
            entityName: lowProduct.product.name,
            type: "low_stock",
            severity: "MEDIUM",
            message: `${lowProduct.product.name} is below its simulated reorder threshold.`,
            status: "active",
            timestamp: new Date(),
            dedupeKey: `demo:low-stock:${idOf(lowProduct.product)}`,
            isSimulated: true,
          }),
        );

        await writeAudit(req, actorFrom(res), "generated", "simulated_dataset", idOf(factory));
        const createdCount = createdIds.length;
        res.status(201).json(
          GenerateDemoDataResponse.parse({
            message: "Simulated example data was added. It is not live factory or sensor data.",
            createdCount,
          }),
        );
        announceDataChange();
      } catch (error) {
        await Promise.allSettled(
          createdIds.map(({ model, id }) => model.deleteOne({ _id: id })),
        );
        throw error;
      }
    } catch (error) {
      next(error);
    }
  },
);

router.get("/ai/insights", async (_req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    if (actor.role !== "SUPER_ADMIN" && !actor.factoryId) { res.status(403).json({ error: "Your account is not linked to a factory." }); return; }
    const productFilter: Record<string, unknown> = { status: "active", isSimulated: { $ne: true } };
    if (actor.role !== "SUPER_ADMIN") productFilter.factoryId = actor.factoryId;
    const products = await Product.find(productFilter).lean();
    const productIds = products.map((product) => String(product._id));
    const [inventory, suppliers, warehouses] = await Promise.all([
      Inventory.find({ productId: { $in: productIds }, isSimulated: { $ne: true } }).lean(),
      Supplier.find({ isSimulated: { $ne: true } }).lean(),
      Warehouse.find({ isSimulated: { $ne: true }, ...(actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId }) }).lean(),
    ]);
    const qtyByProduct = new Map<string, number>();
    for (const row of inventory) {
      qtyByProduct.set(row.productId, (qtyByProduct.get(row.productId) ?? 0) + row.quantity);
    }
    const transactions = await Transaction.find({
      productId: { $in: productIds },
      type: "stock_out",
      timestamp: { $gte: new Date(Date.now() - THIRTY_DAYS) },
      isSimulated: { $ne: true },
    }).sort({ timestamp: 1 }).lean();
    const transactionsByProduct = new Map<string, any[]>();
    for (const row of transactions) {
      const list = transactionsByProduct.get(row.productId) ?? [];
      list.push(row);
      transactionsByProduct.set(row.productId, list);
    }
    const supplierById = new Map(suppliers.map((supplier) => [String(supplier._id), supplier]));
    const warehouseNameById = new Map(warehouses.map((warehouse) => [String(warehouse._id), warehouse.name]));
    const now = Date.now();
    const insights = products.map((product) => {
      const productId = String(product._id);
      const history = transactionsByProduct.get(productId) ?? [];
      const observedDays =
        history.length > 1
          ? (new Date(history[history.length - 1].timestamp).getTime() -
              new Date(history[0].timestamp).getTime()) /
            (24 * 60 * 60 * 1000)
          : 0;
      const enoughHistory = history.length >= 3 && observedDays >= 7;
      const usageTotal = history.reduce((sum, row) => sum + Math.abs(Number(row.quantity || 0)), 0);
      const dailyUsage = enoughHistory ? usageTotal / Math.max(1, observedDays) : null;
      const quantity = qtyByProduct.get(productId) ?? 0;
      const reorderLevel = Math.max(Number(product.reorderLevel || 0), Number(product.minimumStock || 0));
      const supplier = product.supplierId ? supplierById.get(product.supplierId) : undefined;
      // Order timing includes supplier lead time so the recommendation is not simply the stockout date.
      const daysUntilReorder = dailyUsage && dailyUsage > 0
        ? Math.max(0, (quantity - reorderLevel) / dailyUsage - Math.max(0, Number(supplier?.leadTimeDays || 0)))
        : null;
      const estimatedReorderDate = daysUntilReorder !== null
        ? new Date(now + daysUntilReorder * 24 * 60 * 60 * 1000)
        : null;
      const targetStock =
        typeof product.maximumStock === "number"
          ? product.maximumStock
          : Math.max(reorderLevel * 2, quantity);
      const recommendedQuantity =
        enoughHistory && quantity <= reorderLevel
          ? Math.max(0, Math.ceil(targetStock - quantity))
          : null;
      const quantities = history.map((row) => Math.abs(Number(row.quantity || 0)));
      const mean = quantities.length
        ? quantities.reduce((sum, value) => sum + value, 0) / quantities.length
        : 0;
      const variance = quantities.length
        ? quantities.reduce((sum, value) => sum + (value - mean) ** 2, 0) / quantities.length
        : 0;
      const standardDeviation = Math.sqrt(variance);
      const latest = quantities[quantities.length - 1] ?? 0;
      const anomaly = quantities.length >= 5 && latest > mean + 3 * standardDeviation;
      const reason = enoughHistory && dailyUsage
        ? `${history.length} non-simulated stock-out records span ${Math.round(observedDays)} days. The estimate uses a rolling 30-day transaction window and observed usage${supplier?.leadTimeDays ? ` plus the supplier's ${supplier.leadTimeDays}-day lead time` : ""}.`
        : `Only ${history.length} non-simulated stock-out record${history.length === 1 ? "" : "s"} are available over ${Math.max(0, Math.round(observedDays))} observed days. At least three events spanning seven days are required; no estimate is made.`;

      return {
        productId,
        productName: product.name,
        averageDailyUsage: dailyUsage === null ? null : Math.round(dailyUsage * 100) / 100,
        daysUntilReorder: daysUntilReorder === null ? null : Math.round(daysUntilReorder * 10) / 10,
        estimatedReorderDate,
        recommendedQuantity,
        anomaly,
        confidence: enoughHistory ? "sufficient" : "insufficient",
        reason,
      };
    });

    await Promise.all(
      insights.map((insight) =>
        AIInsight.updateOne(
          { productId: insight.productId },
          {
            $set: {
              productId: insight.productId,
              averageDailyUsage: insight.averageDailyUsage,
              daysUntilReorder: insight.daysUntilReorder,
              estimatedReorderDate: insight.estimatedReorderDate,
              recommendedQuantity: insight.recommendedQuantity,
              anomaly: insight.anomaly,
              confidence: insight.confidence,
              reason: insight.reason,
              generatedAt: new Date(),
            },
          },
          { upsert: true },
        ),
      ),
    );
    const anomalous = insights.filter((insight) => insight.anomaly);
    for (const insight of anomalous) {
      const product = products.find((candidate) => String(candidate._id) === insight.productId);
      const productInventory = inventory.find((row) => row.productId === insight.productId);
      const warehouseName = productInventory
        ? warehouseNameById.get(productInventory.warehouseId)
        : null;
      await Alert.findOneAndUpdate(
        { dedupeKey: `anomaly:${insight.productId}`, status: "active" },
        {
          $setOnInsert: {
            factoryId: actor.role === "SUPER_ADMIN" ? (product?.factoryId ?? null) : actor.factoryId,
            entityName: product?.name ?? null,
            warehouseId: productInventory?.warehouseId ?? null,
            type: "unusual_usage",
            severity: "MEDIUM",
            message: `${product?.name ?? "A product"} has an unusual non-simulated stock-out amount${warehouseName ? ` at ${warehouseName}` : ""}.`,
            status: "active",
            dedupeKey: `anomaly:${insight.productId}`,
            timestamp: new Date(),
            isSimulated: false,
          },
        },
        { upsert: true, new: true },
      );
    }
    if (anomalous.length) announceDataChange();
    res.json(
      GetInsightsResponse.parse({
        insights,
        insufficientDataCount: insights.filter((insight) => insight.confidence === "insufficient").length,
        generatedAt: new Date().toISOString(),
      }),
    );
  } catch (error) {
    next(error);
  }
});

export default router;