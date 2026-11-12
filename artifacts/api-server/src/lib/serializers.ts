import type { Actor } from "./models";

export function idOf(value: unknown): string {
  if (value && typeof value === "object" && "_id" in value) {
    return String((value as { _id: unknown })._id);
  }
  return String(value);
}

export function nullableString(value: unknown): string | null {
  return typeof value === "string" && value.length ? value : null;
}

export function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function actorFrom(res: { locals: Record<string, unknown> }): Actor {
  return res.locals.actor as Actor;
}

export function serializeFactory(doc: any) {
  return {
    id: idOf(doc),
    name: doc.name,
    industryType: doc.industryType,
    address: doc.address ?? null,
    contactEmail: doc.contactEmail ?? null,
    contactPhone: doc.contactPhone ?? null,
    status: doc.status,
    createdAt: iso(doc.createdAt),
    isSimulated: Boolean(doc.isSimulated),
  };
}

export function serializeWarehouse(doc: any, factoryName: string | null = null) {
  return {
    id: idOf(doc),
    factoryId: doc.factoryId,
    factoryName,
    name: doc.name,
    location: doc.location ?? null,
    capacity: doc.capacity ?? null,
    manager: doc.manager ?? null,
    status: doc.status,
    createdAt: iso(doc.createdAt),
    isSimulated: Boolean(doc.isSimulated),
  };
}

export function stockStatus(quantity: number, minimum: number, maximum: number | null) {
  if (quantity <= 0) return "out" as const;
  if (quantity <= minimum) return "low" as const;
  if (maximum !== null && quantity > maximum) return "excess" as const;
  return "healthy" as const;
}

export function serializeProduct(
  product: any,
  inventory: any[],
  selectedWarehouseId?: string,
  warehouseNames: Map<string, string> = new Map(),
  supplierName: string | null = null,
) {
  const scoped = selectedWarehouseId
    ? inventory.filter((item) => item.warehouseId === selectedWarehouseId)
    : inventory;
  const quantity = scoped.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const first = scoped[0];
  const minimumStock = Number(product.minimumStock || 0);
  const maximumStock =
    typeof product.maximumStock === "number" ? product.maximumStock : null;
  const warehouseIds = [...new Set(scoped.map((item) => item.warehouseId))];
  return {
    id: idOf(product),
    sku: product.sku,
    name: product.name,
    category: product.category,
    description: product.description ?? null,
    imageUrl: product.imageUrl ?? null,
    specifications: product.specifications ?? null,
    factoryId: product.factoryId ?? null,
    unit: product.unit,
    quantity,
    minimumStock,
    reorderLevel: Number(product.reorderLevel || 0),
    maximumStock,
    warehouseId: selectedWarehouseId ?? warehouseIds[0] ?? "",
    warehouseName:
      selectedWarehouseId
        ? warehouseNames.get(selectedWarehouseId) ?? null
        : warehouseIds.length > 1
          ? "Multiple locations"
          : warehouseNames.get(warehouseIds[0] ?? "") ?? null,
    storageLocation: first?.storageLocation ?? null,
    supplierId: product.supplierId ?? null,
    supplierName,
    sensorDeviceId: product.sensorDeviceId ?? null,
    batchNumber: first?.batchNumber ?? null,
    lotNumber: first?.lotNumber ?? null,
    expiryDate: first?.expiryDate ?? null,
    weight: first?.weight ?? null,
    unitCost: product.unitCost ?? null,
    sellingPrice: product.sellingPrice ?? null,
    minimumOrderQuantity: product.minimumOrderQuantity ?? 1,
    status: product.status,
    stockStatus: stockStatus(quantity, minimumStock, maximumStock),
    createdAt: iso(product.createdAt),
    updatedAt: iso(product.updatedAt),
    isSimulated: Boolean(product.isSimulated || scoped.some((item) => item.isSimulated)),
  };
}

export function serializeTransaction(doc: any) {
  return {
    id: idOf(doc),
    productId: doc.productId,
    productName: doc.productName,
    type: doc.type,
    quantity: doc.quantity,
    unit: doc.unit,
    sourceWarehouseId: doc.sourceWarehouseId ?? null,
    targetWarehouseId: doc.targetWarehouseId ?? null,
    reason: doc.reason ?? null,
    supplierId: doc.supplierId ?? null,
    batchNumber: doc.batchNumber ?? null,
    lotNumber: doc.lotNumber ?? null,
    userId: doc.userId,
    timestamp: iso(doc.timestamp),
    isSimulated: Boolean(doc.isSimulated),
  };
}

export function serializeAlert(doc: any) {
  return {
    id: idOf(doc),
    factoryId: doc.factoryId ?? null,
    warehouseId: doc.warehouseId ?? null,
    entityName: doc.entityName ?? null,
    type: doc.type,
    severity: doc.severity,
    message: doc.message,
    status: doc.status,
    timestamp: iso(doc.timestamp),
    resolvedBy: doc.resolvedBy ?? null,
    resolvedAt: iso(doc.resolvedAt),
    isSimulated: Boolean(doc.isSimulated),
  };
}

export function serializeDevice(doc: any) {
  const lastSeen = doc.lastSeen ? new Date(doc.lastSeen) : null;
  const onlineWithinMs = 5 * 60 * 1000;
  const isRecent = Boolean(lastSeen && Date.now() - lastSeen.getTime() <= onlineWithinMs);
  const status = doc.status === "WARNING" ? "WARNING" : isRecent ? "ONLINE" : "OFFLINE";
  return {
    id: idOf(doc),
    deviceId: doc.deviceId,
    name: doc.name,
    deviceType: doc.deviceType,
    factoryId: doc.factoryId,
    warehouseId: doc.warehouseId ?? null,
    sensorType: doc.sensorType ?? null,
    productId: doc.productId ?? null,
    updateInventory: Boolean(doc.updateInventory),
    maxTemperature: doc.maxTemperature ?? null,
    maxHumidity: doc.maxHumidity ?? null,
    status,
    firmwareVersion: doc.firmwareVersion ?? null,
    lastSeen: iso(doc.lastSeen),
    createdAt: iso(doc.createdAt),
  };
}

export function serializeSensorReading(doc: any) {
  return {
    id: idOf(doc),
    deviceId: doc.deviceId,
    sensorType: doc.sensorType,
    value: Number(doc.value),
    unit: doc.unit,
    productId: doc.productId ?? null,
    warehouseId: doc.warehouseId ?? null,
    temperature: doc.temperature ?? null,
    humidity: doc.humidity ?? null,
    timestamp: iso(doc.timestamp),
    source: doc.source,
  };
}