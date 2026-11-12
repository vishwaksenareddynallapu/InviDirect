import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { DirectConnection, Factory, Inventory, Product, Warehouse } from "../lib/models";
import { actorFrom, idOf, iso } from "../lib/serializers";
import { announceDataChange } from "../lib/realtime";

const router: IRouter = Router();
const MANUFACTURER_ROLES = new Set(["SUPER_ADMIN", "MANUFACTURER", "FACTORY_ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_MANAGER"]);

function validId(value: string) {
  return mongoose.Types.ObjectId.isValid(value);
}

function serializeConnection(doc: any) {
  return {
    id: idOf(doc),
    productId: doc.productId,
    productName: doc.productName,
    productSku: doc.productSku,
    productImageUrl: doc.productImageUrl ?? null,
    productSpecifications: doc.productSpecifications ?? null,
    manufacturerFactoryId: doc.manufacturerFactoryId,
    manufacturerName: doc.manufacturerName,
    manufacturerEmail: doc.manufacturerEmail ?? null,
    manufacturerPhone: doc.manufacturerPhone ?? null,
    customerId: doc.customerId,
    customerName: doc.customerName ?? null,
    customerEmail: doc.customerEmail ?? null,
    message: doc.message,
    requestedQuantity: doc.requestedQuantity ?? null,
    requirements: doc.requirements ?? null,
    reply: doc.reply ?? null,
    status: doc.status,
    lastRespondedBy: doc.lastRespondedBy ?? null,
    respondedAt: iso(doc.respondedAt),
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}

async function resolveManufacturer(product: any) {
  let factoryId = product.factoryId ? String(product.factoryId) : null;
  if (!factoryId) {
    const inventory = await Inventory.findOne({ productId: idOf(product) }).sort({ createdAt: 1 }).lean();
    if (inventory?.warehouseId) {
      const warehouse = await Warehouse.findById(inventory.warehouseId).lean();
      factoryId = warehouse?.factoryId ? String(warehouse.factoryId) : null;
    }
  }
  if (!factoryId || !validId(factoryId)) return null;
  const factory = await Factory.findById(factoryId).lean();
  return factory ? { id: factoryId, name: factory.name, email: factory.contactEmail ?? null, phone: factory.contactPhone ?? null } : null;
}

router.get("/marketplace/products", async (_req, res, next): Promise<void> => {
  try {
    const products = await Product.find({ status: "active" }).sort({ name: 1 }).limit(500).lean();
    const rows = await Promise.all(products.map(async (product) => {
      const inventory = await Inventory.find({ productId: idOf(product) }).lean();
      const quantity = inventory.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
      const manufacturer = await resolveManufacturer(product);
      return {
        id: idOf(product),
        sku: product.sku,
        name: product.name,
        category: product.category,
        description: product.description ?? null,
        imageUrl: product.imageUrl ?? null,
        specifications: product.specifications ?? null,
        unit: product.unit,
        quantity,
        sellingPrice: product.sellingPrice ?? null,
        minimumOrderQuantity: product.minimumOrderQuantity ?? 1,
        manufacturer,
      };
    }));
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.get("/connections", async (req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    const scope = req.query.scope === "received" ? "received" : "sent";
    const isManufacturer = MANUFACTURER_ROLES.has(actor.role);
    let filter: Record<string, unknown>;
    if (scope === "received" && isManufacturer) {
      filter = actor.role === "SUPER_ADMIN" ? {} : { manufacturerFactoryId: actor.factoryId };
    } else {
      filter = { customerId: actor.id };
    }
    const rows = await DirectConnection.find(filter).sort({ createdAt: -1 }).limit(500);
    res.json(rows.map(serializeConnection));
  } catch (error) {
    next(error);
  }
});

router.post("/connections", async (req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    if (actor.role !== "CUSTOMER") {
      res.status(403).json({ error: "Only customer accounts can start a manufacturer enquiry." });
      return;
    }
    const productId = typeof req.body?.productId === "string" ? req.body.productId : "";
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const requirements = typeof req.body?.requirements === "string" ? req.body.requirements.trim() : "";
    const requestedQuantity = req.body?.requestedQuantity == null || req.body.requestedQuantity === ""
      ? null
      : Number(req.body.requestedQuantity);

    if (!validId(productId)) {
      res.status(400).json({ error: "Choose a valid product." });
      return;
    }
    if (!message) {
      res.status(400).json({ error: "Add a message for the manufacturer." });
      return;
    }
    if (requestedQuantity !== null && (!Number.isFinite(requestedQuantity) || requestedQuantity < 0)) {
      res.status(400).json({ error: "Requested quantity must be a valid positive number." });
      return;
    }

    const product = await Product.findOne({ _id: productId, status: "active" }).lean();
    if (!product) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    const manufacturer = await resolveManufacturer(product);
    if (!manufacturer) {
      res.status(400).json({ error: "This product is not linked to a manufacturer yet." });
      return;
    }

    const connection = await DirectConnection.create({
      productId,
      productName: product.name,
      productSku: product.sku,
      productImageUrl: product.imageUrl ?? null,
      productSpecifications: product.specifications ?? null,
      manufacturerFactoryId: manufacturer.id,
      manufacturerName: manufacturer.name,
      manufacturerEmail: manufacturer.email,
      manufacturerPhone: manufacturer.phone,
      customerId: actor.id,
      customerName: actor.name,
      customerEmail: actor.email,
      message,
      requestedQuantity,
      requirements: requirements || null,
      status: "open",
    });
    announceDataChange();
    res.status(201).json(serializeConnection(connection));
  } catch (error) {
    next(error);
  }
});

router.patch("/connections/:id", async (req, res, next): Promise<void> => {
  try {
    const actor = actorFrom(res);
    if (!validId(req.params.id)) {
      res.status(404).json({ error: "Connection not found." });
      return;
    }
    const connection = await DirectConnection.findById(req.params.id);
    if (!connection) {
      res.status(404).json({ error: "Connection not found." });
      return;
    }
    const isManufacturer = MANUFACTURER_ROLES.has(actor.role);
    const reply = typeof req.body?.reply === "string" ? req.body.reply.trim() : undefined;
    const status = typeof req.body?.status === "string" ? req.body.status : undefined;

    if (reply !== undefined) {
      if (!isManufacturer) {
        res.status(403).json({ error: "Only a manufacturer account can reply to a connection." });
        return;
      }
      if (actor.role !== "SUPER_ADMIN" && (!actor.factoryId || String(connection.manufacturerFactoryId) !== String(actor.factoryId))) {
        res.status(403).json({ error: "You can only reply to enquiries sent to your own factory." });
        return;
      }
      if (!reply) {
        res.status(400).json({ error: "Reply cannot be empty." });
        return;
      }
      connection.reply = reply;
      connection.status = "replied";
      connection.lastRespondedBy = actor.id;
      connection.respondedAt = new Date();
    }
    if (status !== undefined) {
      if (!["open", "replied", "closed"].includes(status)) {
        res.status(400).json({ error: "Invalid connection status." });
        return;
      }
      if (isManufacturer && actor.role !== "SUPER_ADMIN" && String(connection.manufacturerFactoryId) !== String(actor.factoryId)) {
        res.status(403).json({ error: "You can only update enquiries sent to your own factory." });
        return;
      }
      if (!isManufacturer && connection.customerId !== actor.id) {
        res.status(403).json({ error: "You can only update your own connections." });
        return;
      }
      connection.status = status;
    }
    await connection.save();
    announceDataChange();
    res.json(serializeConnection(connection));
  } catch (error) {
    next(error);
  }
});

export default router;
