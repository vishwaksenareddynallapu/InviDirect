import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import {
  ArchiveProductParams,
  ArchiveProductResponse,
  CreateFactoryBody,
  CreateFactoryResponse,
  CreateProductBody,
  CreateProductResponse,
  CreateSupplierBody,
  CreateSupplierResponse,
  CreateTransactionBody,
  CreateTransactionResponse,
  CreateWarehouseBody,
  CreateWarehouseResponse,
  DeactivateFactoryParams,
  DeactivateFactoryResponse,
  DeactivateWarehouseParams,
  DeactivateWarehouseResponse,
  ListFactoriesResponse,
  ListProductsQueryParams,
  ListProductsResponse,
  ListSuppliersResponse,
  ListTransactionsQueryParams,
  ListTransactionsResponse,
  ListWarehousesQueryParams,
  ListWarehousesResponse,
  UpdateFactoryBody,
  UpdateFactoryParams,
  UpdateFactoryResponse,
  UpdateProductBody,
  UpdateProductParams,
  UpdateProductResponse,
  UpdateSupplierBody,
  UpdateSupplierParams,
  UpdateSupplierResponse,
  UpdateWarehouseBody,
  UpdateWarehouseParams,
  UpdateWarehouseResponse,
} from "@workspace/api-zod";
import {
  Alert,
  Factory,
  Inventory,
  IoTDevice,
  Product,
  Supplier,
  Transaction,
  Warehouse,
} from "../lib/models";
import { requireRoles } from "../lib/auth";
import type { Actor } from "../lib/models";
import { writeAudit } from "../lib/audit";
import { announceDataChange } from "../lib/realtime";
import {
  actorFrom,
  idOf,
  serializeFactory,
  serializeProduct,
  serializeTransaction,
  serializeWarehouse,
} from "../lib/serializers";

const router: IRouter = Router();
const ADMIN = ["SUPER_ADMIN", "FACTORY_ADMIN"] as const;
const STOCK_MANAGER = [
  "SUPER_ADMIN",
  "FACTORY_ADMIN",
  "WAREHOUSE_MANAGER",
  "INVENTORY_MANAGER",
] as const;
function canAccessFactory(actor: Actor, factoryId: string | null | undefined): boolean {
  if (actor.role === "SUPER_ADMIN") return true;

  if (!factoryId || !actor.factoryId) return false;

  return actor.factoryId === factoryId;
}

function validId(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value);
}

function cleanUpdate<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  );
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stockStatus(quantity: number, minimum: number, reorder: number, maximum: number | null) {
  if (quantity <= 0) return "out";
  if (quantity <= Math.max(minimum, reorder)) return "low";
  if (maximum !== null && quantity > maximum) return "excess";
  return "healthy";
}

async function responseProduct(product: any, warehouseId?: string) {
  const [inventory, warehouses, supplier] = await Promise.all([
    Inventory.find({ productId: idOf(product) }),
    Warehouse.find(),
    product.supplierId ? Supplier.findById(product.supplierId) : null,
  ]);
  const warehouseNames = new Map(warehouses.map((warehouse) => [idOf(warehouse), warehouse.name]));
  return serializeProduct(
    product,
    inventory,
    warehouseId,
    warehouseNames,
    supplier?.name ?? null,
  );
}

async function findInventory(
  productId: string,
  warehouseId: string,
  batchNumber?: string,
  lotNumber?: string,
) {
  return Inventory.findOne({
    productId,
    warehouseId,
    batchNumber: batchNumber || null,
    lotNumber: lotNumber || null,
  });
}

async function createStockAlert(product: any, warehouseId: string | null) {
  const warehouse = warehouseId ? await Warehouse.findById(warehouseId).lean() : null;
  const inventory = await Inventory.find({
    productId: idOf(product),
    ...(warehouseId ? { warehouseId } : {}),
    isSimulated: false,
  });
  const quantity = inventory.reduce((total, row) => total + Number(row.quantity || 0), 0);
  const level = Math.max(Number(product.minimumStock || 0), Number(product.reorderLevel || 0));
  const issue = quantity <= 0 ? "out" : quantity <= level ? "low" : null;
  if (issue) {
    await Alert.findOneAndUpdate(
      { dedupeKey: `stock:${idOf(product)}:${warehouseId ?? "all"}:${issue}`, status: "active" },
      {
        $setOnInsert: {
          factoryId: warehouse?.factoryId ?? null,
          warehouseId,
          entityName: product.name,
          type: issue === "out" ? "out_of_stock" : "low_stock",
          severity: issue === "out" ? "HIGH" : "MEDIUM",
          message: issue === "out"
            ? `${product.name} is out of stock.`
            : `${product.name} has ${quantity} ${product.unit} remaining.`,
          dedupeKey: `stock:${idOf(product)}:${warehouseId ?? "all"}:${issue}`,
          status: "active",
          timestamp: new Date(),
          isSimulated: false,
        },
      },
      { upsert: true, new: true },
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

router.get("/factories", async (_req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    const factoryFilter = actor.role === "SUPER_ADMIN" ? {} : actor.factoryId ? { _id: actor.factoryId } : { _id: { $in: [] } };
    const factories = await Factory.find(factoryFilter).sort({ name: 1 }).limit(500);
    res.json(ListFactoriesResponse.parse(factories.map(serializeFactory)));
  } catch (error) {
    next(error);
  }
});

router.post("/factories", requireRoles(...ADMIN), async (req, res, next): Promise<void> => {
  const parsed = CreateFactoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const factory = await Factory.create(cleanUpdate(parsed.data));
    await writeAudit(req, actorFrom(res), "created", "factory", idOf(factory));
    res.status(201).json(CreateFactoryResponse.parse(serializeFactory(factory)));
    announceDataChange();
  } catch (error) {
    next(error);
  }
});

router.patch("/factories/:id", requireRoles(...ADMIN), async (req, res, next): Promise<void> => {
  const params = UpdateFactoryParams.safeParse(req.params);
  const body = UpdateFactoryBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: params.error?.message ?? body.error?.message });
    return;
  }
  if (!validId(params.data.id)) {
    res.status(404).json({ error: "Factory not found." });
    return;
  }
  try {
    const factory = await Factory.findByIdAndUpdate(
      params.data.id,
      { $set: cleanUpdate(body.data) },
      { new: true, runValidators: true },
    );
    if (!factory) {
      res.status(404).json({ error: "Factory not found." });
      return;
    }
    await writeAudit(req, actorFrom(res), "updated", "factory", idOf(factory));
    res.json(UpdateFactoryResponse.parse(serializeFactory(factory)));
    announceDataChange();
  } catch (error) {
    next(error);
  }
});

router.delete("/factories/:id", requireRoles(...ADMIN), async (req, res, next): Promise<void> => {
  const parsed = DeactivateFactoryParams.safeParse(req.params);
  if (!parsed.success || !validId(parsed.data.id)) {
    res.status(404).json({ error: "Factory not found." });
    return;
  }
  try {
    const factory = await Factory.findByIdAndUpdate(
      parsed.data.id,
      { $set: { status: "inactive" } },
      { new: true },
    );
    if (!factory) {
      res.status(404).json({ error: "Factory not found." });
      return;
    }
    await Warehouse.updateMany({ factoryId: parsed.data.id }, { $set: { status: "inactive" } });
    await writeAudit(req, actorFrom(res), "deactivated", "factory", parsed.data.id);
    res.status(204).end();
    announceDataChange();
  } catch (error) {
    next(error);
  }
});

router.get("/warehouses", async (req, res, next): Promise<void> => {
  const parsed = ListWarehousesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const actor = actorFrom(res);
    const filter: Record<string, unknown> = {};
    if (actor.role !== "SUPER_ADMIN") {
      if (!actor.factoryId) {
        res.status(403).json({ error: "Your account is not linked to a factory." });
        return;
      }
      filter.factoryId = actor.factoryId;
      if (parsed.data.factoryId && String(parsed.data.factoryId) !== String(actor.factoryId)) {
        res.status(403).json({ error: "You can only view warehouses in your own factory." });
        return;
      }
    } else if (parsed.data.factoryId) {
      filter.factoryId = parsed.data.factoryId;
    }
    const warehouses = await Warehouse.find(filter).sort({ name: 1 }).limit(500);
    const factoryIds = [...new Set(warehouses.map((warehouse) => warehouse.factoryId))];
    const factories = await Factory.find({ _id: { $in: factoryIds } });
    const factoryNames = new Map(factories.map((factory) => [idOf(factory), factory.name]));
    res.json(
      ListWarehousesResponse.parse(
        warehouses.map((warehouse) =>
          serializeWarehouse(warehouse, factoryNames.get(warehouse.factoryId) ?? null),
        ),
      ),
    );
  } catch (error) {
    next(error);
  }
});

router.post(
  "/warehouses",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "WAREHOUSE_MANAGER", "MANUFACTURER"),
  async (req, res, next): Promise<void> => {
    const parsed = CreateWarehouseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const actor = actorFrom(res);
      // Manufacturers may create warehouses only for the factory linked to their own account.
      const factoryId = actor.role === "MANUFACTURER" ? actor.factoryId : parsed.data.factoryId;
      if (!factoryId) {
        res.status(400).json({ error: "Your manufacturer account is not linked to a factory. Please contact an administrator." });
        return;
      }
      if (actor.role === "MANUFACTURER" && String(parsed.data.factoryId) !== String(actor.factoryId)) {
        res.status(403).json({ error: "You can only create warehouses for your own factory." });
        return;
      }
      const factory = await Factory.findById(factoryId);
      if (!factory || factory.status !== "active") {
        res.status(400).json({ error: "Choose an active factory." });
        return;
      }
      const warehouse = await Warehouse.create({ ...cleanUpdate(parsed.data), factoryId: String(factoryId), status: "active" });
      await writeAudit(req, actor, "created", "warehouse", idOf(warehouse));
      res.status(201).json(
        CreateWarehouseResponse.parse(serializeWarehouse(warehouse, factory.name)),
      );
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/warehouses/:id",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "WAREHOUSE_MANAGER"),
  async (req, res, next): Promise<void> => {
    const params = UpdateWarehouseParams.safeParse(req.params);
    const body = UpdateWarehouseBody.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({ error: params.error?.message ?? body.error?.message });
      return;
    }
    if (!validId(params.data.id)) {
      res.status(404).json({ error: "Warehouse not found." });
      return;
    }
    try {
      const warehouse = await Warehouse.findByIdAndUpdate(
        params.data.id,
        { $set: cleanUpdate(body.data) },
        { new: true, runValidators: true },
      );
      if (!warehouse) {
        res.status(404).json({ error: "Warehouse not found." });
        return;
      }
      const factory = await Factory.findById(warehouse.factoryId);
      await writeAudit(req, actorFrom(res), "updated", "warehouse", idOf(warehouse));
      res.json(UpdateWarehouseResponse.parse(serializeWarehouse(warehouse, factory?.name ?? null)));
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/warehouses/:id",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "WAREHOUSE_MANAGER"),
  async (req, res, next): Promise<void> => {
    const parsed = DeactivateWarehouseParams.safeParse(req.params);
    if (!parsed.success || !validId(parsed.data.id)) {
      res.status(404).json({ error: "Warehouse not found." });
      return;
    }
    try {
      const warehouse = await Warehouse.findByIdAndUpdate(
        parsed.data.id,
        { $set: { status: "inactive" } },
        { new: true },
      );
      if (!warehouse) {
        res.status(404).json({ error: "Warehouse not found." });
        return;
      }
      await writeAudit(req, actorFrom(res), "deactivated", "warehouse", parsed.data.id);
      res.status(204).end();
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.get("/products", async (req, res, next): Promise<void> => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const actor = actorFrom(res);
    const { search, warehouseId, stockStatus: requestedStatus } = parsed.data;
    const productFilter: Record<string, unknown> = { status: "active" };
    if (actor.role !== "SUPER_ADMIN") {
      if (!actor.factoryId || actor.role === "CUSTOMER") {
        res.status(403).json({ error: "Use the public marketplace to browse manufacturer products." });
        return;
      }
      productFilter.factoryId = actor.factoryId;
      if (warehouseId) {
        const requestedWarehouse = await Warehouse.findById(warehouseId).lean();
        if (!requestedWarehouse || String(requestedWarehouse.factoryId) !== String(actor.factoryId)) {
          res.status(403).json({ error: "You can only view inventory in your own factory." });
          return;
        }
      }
    }
    if (search?.trim()) {
      const escaped = escapeRegex(search.trim());
      productFilter.$or = [
        { sku: { $regex: escaped, $options: "i" } },
        { name: { $regex: escaped, $options: "i" } },
        { category: { $regex: escaped, $options: "i" } },
      ];
    }
    const products = await Product.find(productFilter).sort({ name: 1 }).limit(500);
    const productIds = products.map((product) => idOf(product));
    const [inventory, warehouses, suppliers] = await Promise.all([
      Inventory.find({
        productId: { $in: productIds },
        ...(warehouseId ? { warehouseId } : {}),
      }),
      Warehouse.find(actor.role === "SUPER_ADMIN" ? {} : { factoryId: actor.factoryId }),
      Supplier.find(),
    ]);
    const byProduct = new Map<string, any[]>();
    for (const row of inventory) {
      const rows = byProduct.get(row.productId) ?? [];
      rows.push(row);
      byProduct.set(row.productId, rows);
    }
    const warehouseNames = new Map(warehouses.map((warehouse) => [idOf(warehouse), warehouse.name]));
    const supplierNames = new Map(suppliers.map((supplier) => [idOf(supplier), supplier.name]));
    const result = products
      .filter((product) => !warehouseId || byProduct.has(idOf(product)))
      .map((product) => {
        const rows = byProduct.get(idOf(product)) ?? [];
        const total = rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
        const status = stockStatus(
          total,
          Number(product.minimumStock || 0),
          Number(product.reorderLevel || 0),
          typeof product.maximumStock === "number" ? product.maximumStock : null,
        );
        return {
          ...serializeProduct(product, rows, warehouseId, warehouseNames, supplierNames.get(product.supplierId) ?? null),
          stockStatus: status,
        };
      })
      .filter((product) => {
        if (!requestedStatus || requestedStatus === "all") return true;
        if (requestedStatus === "healthy") return product.stockStatus === "healthy";
        return product.stockStatus === requestedStatus;
      });
    res.json(ListProductsResponse.parse(result));
  } catch (error) {
    next(error);
  }
});

router.post(
  "/products",
  requireRoles(...STOCK_MANAGER, "MANUFACTURER"),
  async (req, res, next): Promise<void> => {
    const parsed = CreateProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const data = parsed.data;
const actor = actorFrom(res);

const warehouse = await Warehouse.findById(data.warehouseId);

if (!warehouse || warehouse.status !== "active") {
  res.status(400).json({ error: "Choose an active warehouse." });
  return;
}

if (
  actor.role === "MANUFACTURER" &&
  (!actor.factoryId ||
    String(warehouse.factoryId) !== String(actor.factoryId))
) {
  res.status(403).json({
    error: "You can create products only in your own factory.",
  });
  return;
}
      if (data.supplierId && !(await Supplier.exists({ _id: data.supplierId, status: "active" }))) {
        res.status(400).json({ error: "Choose an active supplier." });
        return;
      }
      if (data.sensorDeviceId && !(await IoTDevice.exists({ deviceId: data.sensorDeviceId }))) {
        res.status(400).json({ error: "The selected sensor device does not exist." });
        return;
      }
      const product = await Product.create({
        sku: data.sku.trim(),
        name: data.name.trim(),
        category: data.category.trim(),
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        specifications: data.specifications ?? null,
        factoryId: warehouse.factoryId,
        unit: data.unit.trim(),
        minimumStock: data.minimumStock ?? 0,
        reorderLevel: data.reorderLevel ?? 0,
        maximumStock: data.maximumStock ?? null,
        supplierId: data.supplierId ?? null,
        sensorDeviceId: data.sensorDeviceId ?? null,
        unitCost: data.unitCost ?? null,
        sellingPrice: data.sellingPrice ?? null,
        minimumOrderQuantity: data.minimumOrderQuantity ?? 1,
      });
      await Inventory.create({
        productId: idOf(product),
        warehouseId: data.warehouseId,
        quantity: data.quantity ?? 0,
        storageLocation: data.storageLocation ?? null,
        batchNumber: data.batchNumber ?? null,
        lotNumber: data.lotNumber ?? null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate).toISOString().slice(0, 10) : null,
        weight: data.weight ?? null,
      });
      if (data.sensorDeviceId) {
        await IoTDevice.updateOne(
          { deviceId: data.sensorDeviceId },
          { $set: { productId: idOf(product), warehouseId: data.warehouseId, updateInventory: true } },
        );
      }
      const response = await responseProduct(product, data.warehouseId);
      await writeAudit(req, actorFrom(res), "created", "product", idOf(product));
      res.status(201).json(CreateProductResponse.parse(response));
      announceDataChange();
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        res.status(409).json({ error: "That SKU is already in use." });
        return;
      }
      next(error);
    }
  },
);

router.patch(
  "/products/:id",
  requireRoles(...STOCK_MANAGER, "MANUFACTURER"),
  async (req, res, next): Promise<void> => {
    const params = UpdateProductParams.safeParse(req.params);
    const body = UpdateProductBody.safeParse(req.body);

    if (!params.success || !body.success) {
      res.status(400).json({
        error: params.error?.message ?? body.error?.message,
      });
      return;
    }

    if (!validId(params.data.id)) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    try {
      const actor = actorFrom(res);
      const updates = cleanUpdate(body.data);
      // Factory ownership is immutable through product updates.
      delete updates.factoryId;

      // Find the existing product before allowing any changes.
      const existingProduct = await Product.findById(params.data.id);

      if (!existingProduct) {
        res.status(404).json({ error: "Product not found." });
        return;
      }

      // Only the owning factory's manufacturer may edit this product.
      if (
        actor.role !== "SUPER_ADMIN" &&
        (!actor.factoryId || String(existingProduct.factoryId) !== String(actor.factoryId))
      ) {
        res.status(403).json({
          error: "You can edit products only in your own factory.",
        });
        return;
      }

      // Validate a requested warehouse change BEFORE modifying the product.
      let targetWarehouse: any = null;

      if (updates.warehouseId) {
        targetWarehouse = await Warehouse.findById(
          String(updates.warehouseId),
        );

        if (!targetWarehouse || targetWarehouse.status !== "active") {
          res.status(400).json({ error: "Choose an active warehouse." });
          return;
        }
        if (actor.role !== "SUPER_ADMIN" && String(targetWarehouse.factoryId) !== String(actor.factoryId)) {
          res.status(403).json({ error: "You can only assign products to a warehouse in your own factory." });
          return;
        }

        if (
          String(targetWarehouse.factoryId) !==
          String(existingProduct.factoryId)
        ) {
          res.status(400).json({
            error: "The warehouse must belong to the product's factory.",
          });
          return;
        }
      }

      // Do not allow clients to transfer a product by supplying factoryId.
      const productUpdates: Record<string, unknown> = {};

      for (const key of [
        "sku",
        "name",
        "category",
        "description",
        "imageUrl",
        "specifications",
        "unit",
        "minimumStock",
        "reorderLevel",
        "maximumStock",
        "supplierId",
        "sensorDeviceId",
        "unitCost",
        "sellingPrice",
        "minimumOrderQuantity",
      ]) {
        if (key in updates) {
          productUpdates[key] = updates[key];
        }
      }

      if (typeof productUpdates.sku === "string") {
        productUpdates.sku = productUpdates.sku.trim();
      }

      if (typeof productUpdates.name === "string") {
        productUpdates.name = productUpdates.name.trim();
      }

      // Validate the selected sensor before changing the product.
      if (
        "sensorDeviceId" in updates &&
        updates.sensorDeviceId
      ) {
        const device: any = await IoTDevice.findOne({
  deviceId: String(updates.sensorDeviceId),
});

        if (!device) {
          res.status(400).json({
            error: "The selected sensor device does not exist.",
          });
          return;
        }

        if (
          String(device.factoryId) !== String(existingProduct.factoryId) ||
          (device.warehouseId &&
            String(device.warehouseId) !==
              String(
  targetWarehouse?._id ??
    (
      await Inventory.findOne({
        productId: idOf(existingProduct),
      }).lean()
    )?.warehouseId,
))
        ) {
          res.status(400).json({
            error:
              "The sensor device must belong to the product's factory and warehouse.",
          });
          return;
        }
      }

      const product = await Product.findByIdAndUpdate(
        params.data.id,
        { $set: productUpdates },
        { new: true, runValidators: true },
      );

      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }

      // Move inventory only after the target warehouse has been validated.
      if (updates.warehouseId && targetWarehouse) {
        const current = await Inventory.findOne({
          productId: idOf(product),
        });

        if (
          current &&
          String(current.warehouseId) !== String(updates.warehouseId)
        ) {
          const duplicate = await findInventory(
            idOf(product),
            String(updates.warehouseId),
            current.batchNumber ?? undefined,
            current.lotNumber ?? undefined,
          );

          if (duplicate) {
            duplicate.quantity += current.quantity;
            await duplicate.save();
            await Inventory.deleteOne({ _id: current._id });
          } else {
            current.warehouseId = String(updates.warehouseId);
            await current.save();
          }
        }
      }

      const firstInventory = await Inventory.findOne({
        productId: idOf(product),
      });

      if (firstInventory) {
        for (const key of [
          "storageLocation",
          "batchNumber",
          "lotNumber",
          "expiryDate",
          "weight",
        ]) {
          if (key in updates) {
            (firstInventory as any)[key] = updates[key];
          }
        }

        await firstInventory.save();
      }

      if ("sensorDeviceId" in updates) {
        if (updates.sensorDeviceId) {
          await IoTDevice.updateOne(
            { deviceId: String(updates.sensorDeviceId) },
            {
              $set: {
                productId: idOf(product),
                warehouseId:
                  firstInventory?.warehouseId ??
                  updates.warehouseId ??
                  null,
                updateInventory: true,
              },
            },
          );
        } else {
          // Unlink the previous device if the sensor is cleared.
          await IoTDevice.updateMany(
            { productId: idOf(product) },
            {
              $set: {
                productId: null,
                updateInventory: false,
              },
            },
          );
        }
      }

      const response = await responseProduct(
        product,
        typeof updates.warehouseId === "string"
          ? updates.warehouseId
          : undefined,
      );

      await writeAudit(
        req,
        actor,
        "updated",
        "product",
        idOf(product),
      );

      res.json(UpdateProductResponse.parse(response));
      announceDataChange();
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        res.status(409).json({
          error: "That SKU is already in use.",
        });
        return;
      }

      next(error);
    }
  },
);
router.delete(
  "/products/:id",
  requireRoles(...STOCK_MANAGER, "MANUFACTURER"),
  async (req, res, next): Promise<void> => {
    const parsed = ArchiveProductParams.safeParse(req.params);
    if (!parsed.success || !validId(parsed.data.id)) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    try {
      const actor = actorFrom(res);
      const existing = await Product.findById(parsed.data.id);
      if (!existing) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      if (
        actor.role !== "SUPER_ADMIN" &&
        (!actor.factoryId || String(existing.factoryId) !== String(actor.factoryId))
      ) {
        res.status(403).json({ error: "You can archive products only in your own factory." });
        return;
      }
      const product = await Product.findByIdAndUpdate(
        parsed.data.id,
        { $set: { status: "archived" } },
        { new: true },
      );
      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      await writeAudit(req, actorFrom(res), "archived", "product", parsed.data.id);
      res.status(204).end();
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.get("/transactions", async (req, res, next): Promise<void> => {
  const normalizedQuery = {
    ...req.query,
    from: typeof req.query.from === "string" ? new Date(req.query.from) : undefined,
    to: typeof req.query.to === "string" ? new Date(req.query.to) : undefined,
  };
  const parsed = ListTransactionsQueryParams.safeParse(normalizedQuery);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const actor = actorFrom(res);
    const filter: Record<string, unknown> = {};
    if (actor.role !== "SUPER_ADMIN") {
      if (!actor.factoryId) { res.status(403).json({ error: "Your account is not linked to a factory." }); return; }
      const ownedProducts = await Product.find({ factoryId: actor.factoryId }).select("_id").lean();
      filter.productId = { $in: ownedProducts.map((product) => String(product._id)) };
    }
    if (parsed.data.type) filter.type = parsed.data.type;
    if (parsed.data.from || parsed.data.to) {
      filter.timestamp = {
        ...(parsed.data.from ? { $gte: parsed.data.from } : {}),
        ...(parsed.data.to ? { $lte: parsed.data.to } : {}),
      };
    }
    const rows = await Transaction.find(filter).sort({ timestamp: -1 }).limit(1000);
    res.json(ListTransactionsResponse.parse(rows.map(serializeTransaction)));
  } catch (error) {
    next(error);
  }
});

router.post(
  "/transactions",
  requireRoles(...STOCK_MANAGER),
  async (req, res, next): Promise<void> => {
    const parsed = CreateTransactionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const data = parsed.data;
      if (!validId(data.productId)) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      const product = await Product.findOne({ _id: data.productId, status: "active" });
      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      const { sourceWarehouseId, targetWarehouseId } = data;
      const batchNumber = data.batchNumber || undefined;
      const lotNumber = data.lotNumber || undefined;
      let transactionQuantity = data.quantity;

      if (data.type === "stock_in") {
        if (!targetWarehouseId || !validId(targetWarehouseId)) {
          res.status(400).json({ error: "Choose a destination warehouse for stock received." });
          return;
        }
        const warehouse = await Warehouse.findById(targetWarehouseId);
        if (!warehouse || warehouse.status !== "active") {
          res.status(400).json({ error: "The destination warehouse is not active." });
          return;
        }
        const inventory = await findInventory(idOf(product), targetWarehouseId, batchNumber, lotNumber);
        if (inventory) {
          inventory.quantity += data.quantity;
          await inventory.save();
        } else {
          await Inventory.create({
            productId: idOf(product),
            warehouseId: targetWarehouseId,
            quantity: data.quantity,
            batchNumber: batchNumber ?? null,
            lotNumber: lotNumber ?? null,
          });
        }
      } else if (data.type === "stock_out") {
        if (!sourceWarehouseId || !validId(sourceWarehouseId)) {
          res.status(400).json({ error: "Choose a source warehouse for stock issued." });
          return;
        }
        const inventory = await findInventory(idOf(product), sourceWarehouseId, batchNumber, lotNumber);
        if (!inventory || inventory.quantity < data.quantity) {
          res.status(409).json({ error: "There is not enough stock in that warehouse." });
          return;
        }
        inventory.quantity -= data.quantity;
        await inventory.save();
      } else if (data.type === "adjustment") {
        if (!sourceWarehouseId || !validId(sourceWarehouseId)) {
          res.status(400).json({ error: "Choose the warehouse being counted." });
          return;
        }
        const warehouse = await Warehouse.findById(sourceWarehouseId);
        if (!warehouse) {
          res.status(400).json({ error: "The selected warehouse does not exist." });
          return;
        }
        const inventory = await findInventory(idOf(product), sourceWarehouseId, batchNumber, lotNumber);
        const currentQuantity = inventory?.quantity ?? 0;
        transactionQuantity = data.quantity - currentQuantity;
        if (inventory) {
          inventory.quantity = data.quantity;
          await inventory.save();
        } else {
          await Inventory.create({
            productId: idOf(product),
            warehouseId: sourceWarehouseId,
            quantity: data.quantity,
            batchNumber: batchNumber ?? null,
            lotNumber: lotNumber ?? null,
          });
        }
      } else {
        if (
          !sourceWarehouseId ||
          !targetWarehouseId ||
          !validId(sourceWarehouseId) ||
          !validId(targetWarehouseId) ||
          sourceWarehouseId === targetWarehouseId
        ) {
          res.status(400).json({ error: "Choose different source and destination warehouses." });
          return;
        }
        const [source, target] = await Promise.all([
          Warehouse.findById(sourceWarehouseId),
          Warehouse.findById(targetWarehouseId),
        ]);
        if (!source || !target || source.status !== "active" || target.status !== "active") {
          res.status(400).json({ error: "Both transfer warehouses must be active." });
          return;
        }
        const sourceInventory = await findInventory(idOf(product), sourceWarehouseId, batchNumber, lotNumber);
        if (!sourceInventory || sourceInventory.quantity < data.quantity) {
          res.status(409).json({ error: "There is not enough stock in the source warehouse." });
          return;
        }
        sourceInventory.quantity -= data.quantity;
        await sourceInventory.save();
        const targetInventory = await findInventory(idOf(product), targetWarehouseId, batchNumber, lotNumber);
        if (targetInventory) {
          targetInventory.quantity += data.quantity;
          await targetInventory.save();
        } else {
          await Inventory.create({
            productId: idOf(product),
            warehouseId: targetWarehouseId,
            quantity: data.quantity,
            batchNumber: batchNumber ?? null,
            lotNumber: lotNumber ?? null,
          });
        }
      }

      const transaction = await Transaction.create({
        productId: idOf(product),
        productName: product.name,
        type: data.type,
        quantity: transactionQuantity,
        unit: product.unit,
        sourceWarehouseId: sourceWarehouseId ?? null,
        targetWarehouseId: targetWarehouseId ?? null,
        reason: data.reason ?? null,
        supplierId: data.supplierId ?? null,
        batchNumber: batchNumber ?? null,
        lotNumber: lotNumber ?? null,
        userId: actorFrom(res).id,
        timestamp: new Date(),
      });
      await Promise.all([
        sourceWarehouseId ? createStockAlert(product, sourceWarehouseId) : undefined,
        targetWarehouseId ? createStockAlert(product, targetWarehouseId) : undefined,
      ]);
      await writeAudit(req, actorFrom(res), `stock_${data.type}`, "transaction", idOf(transaction));
      res.status(201).json(CreateTransactionResponse.parse(serializeTransaction(transaction)));
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.get("/suppliers", async (_req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    let supplierFilter: Record<string, unknown> = {};
    if (actor.role !== "SUPER_ADMIN") {
      if (!actor.factoryId) { res.status(403).json({ error: "Your account is not linked to a factory." }); return; }
      const ownedProducts = await Product.find({ factoryId: actor.factoryId }).select("supplierId").lean();
      const supplierIds = [...new Set(ownedProducts.map((product) => product.supplierId).filter(Boolean))];
      supplierFilter = { _id: { $in: supplierIds } };
    }
    const suppliers = await Supplier.find(supplierFilter).sort({ name: 1 }).limit(500);
    const result = suppliers.map((supplier) => ({
      id: idOf(supplier),
      name: supplier.name,
      contactPerson: supplier.contactPerson ?? null,
      phone: supplier.phone ?? null,
      email: supplier.email ?? null,
      address: supplier.address ?? null,
      leadTimeDays: supplier.leadTimeDays,
      status: supplier.status,
      createdAt: supplier.createdAt,
      isSimulated: Boolean(supplier.isSimulated),
    }));
    res.json(ListSuppliersResponse.parse(result));
  } catch (error) {
    next(error);
  }
});

router.post(
  "/suppliers",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "INVENTORY_MANAGER"),
  async (req, res, next): Promise<void> => {
    const parsed = CreateSupplierBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const supplier = await Supplier.create({
        ...cleanUpdate(parsed.data),
        leadTimeDays: parsed.data.leadTimeDays ?? 0,
      });
      const response = {
        id: idOf(supplier),
        name: supplier.name,
        contactPerson: supplier.contactPerson ?? null,
        phone: supplier.phone ?? null,
        email: supplier.email ?? null,
        address: supplier.address ?? null,
        leadTimeDays: supplier.leadTimeDays,
        status: supplier.status,
        createdAt: supplier.createdAt,
        isSimulated: Boolean(supplier.isSimulated),
      };
      await writeAudit(req, actorFrom(res), "created", "supplier", idOf(supplier));
      res.status(201).json(CreateSupplierResponse.parse(response));
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/suppliers/:id",
  requireRoles("SUPER_ADMIN", "FACTORY_ADMIN", "INVENTORY_MANAGER"),
  async (req, res, next): Promise<void> => {
    const params = UpdateSupplierParams.safeParse(req.params);
    const body = UpdateSupplierBody.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({ error: params.error?.message ?? body.error?.message });
      return;
    }
    if (!validId(params.data.id)) {
      res.status(404).json({ error: "Supplier not found." });
      return;
    }
    try {
      const supplier = await Supplier.findByIdAndUpdate(
        params.data.id,
        { $set: cleanUpdate(body.data) },
        { new: true, runValidators: true },
      );
      if (!supplier) {
        res.status(404).json({ error: "Supplier not found." });
        return;
      }
      const response = {
        id: idOf(supplier),
        name: supplier.name,
        contactPerson: supplier.contactPerson ?? null,
        phone: supplier.phone ?? null,
        email: supplier.email ?? null,
        address: supplier.address ?? null,
        leadTimeDays: supplier.leadTimeDays,
        status: supplier.status,
        createdAt: supplier.createdAt,
        isSimulated: Boolean(supplier.isSimulated),
      };
      await writeAudit(req, actorFrom(res), "updated", "supplier", idOf(supplier));
      res.json(UpdateSupplierResponse.parse(response));
      announceDataChange();
    } catch (error) {
      next(error);
    }
  },
);

export default router;