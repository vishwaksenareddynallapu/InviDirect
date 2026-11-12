import mongoose, { Schema } from "mongoose";

const timestamps = { timestamps: true, versionKey: false } as const;

const factorySchema = new Schema(
  {
    ownerUserId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true },
    industryType: { type: String, required: true, trim: true },
    address: { type: String, default: null },
    contactEmail: { type: String, default: null },
    contactPhone: { type: String, default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);
factorySchema.index({ name: 1, industryType: 1 });

const warehouseSchema = new Schema(
  {
    factoryId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    location: { type: String, default: null },
    capacity: { type: Number, default: null, min: 0 },
    manager: { type: String, default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);
warehouseSchema.index({ factoryId: 1, name: 1 });

const productSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true, unique: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: null },
    imageUrl: { type: String, default: null },
    specifications: { type: String, default: null },
    factoryId: { type: String, default: null, index: true },
    unit: { type: String, required: true, default: "pieces" },
    minimumStock: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 0, min: 0 },
    maximumStock: { type: Number, default: null, min: 0 },
    supplierId: { type: String, default: null, index: true },
    unitCost: { type: Number, default: null, min: 0 },
    sellingPrice: { type: Number, default: null, min: 0 },
    minimumOrderQuantity: { type: Number, default: 1, min: 1 },
    sensorDeviceId: { type: String, default: null },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);
productSchema.index({ name: "text", sku: "text", category: "text" });

const inventorySchema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    warehouseId: { type: String, required: true, index: true },
    storageLocation: { type: String, default: null },
    quantity: { type: Number, required: true, default: 0, min: 0 },
    batchNumber: { type: String, default: null },
    lotNumber: { type: String, default: null },
    expiryDate: { type: String, default: null },
    weight: { type: Number, default: null, min: 0 },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);
inventorySchema.index({ productId: 1, warehouseId: 1, batchNumber: 1, lotNumber: 1 }, { unique: true });

const supplierSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, default: null },
    phone: { type: String, default: null },
    email: { type: String, default: null },
    address: { type: String, default: null },
    leadTimeDays: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);

const transactionSchema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    type: { type: String, enum: ["stock_in", "stock_out", "adjustment", "transfer"], required: true },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
    sourceWarehouseId: { type: String, default: null, index: true },
    targetWarehouseId: { type: String, default: null, index: true },
    reason: { type: String, default: null },
    supplierId: { type: String, default: null },
    batchNumber: { type: String, default: null },
    lotNumber: { type: String, default: null },
    userId: { type: String, required: true, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);
transactionSchema.index({ productId: 1, timestamp: -1 });

const userSchema = new Schema(
  {
    authId: { type: String, required: true, unique: true, index: true },
    email: { type: String, default: null, lowercase: true, trim: true, unique: true, sparse: true },
    name: { type: String, default: null, trim: true, maxlength: 120 },
    passwordHash: { type: String, default: null },
    factoryId: { type: String, default: null, index: true },
    role: {
      type: String,
      enum: ["SUPER_ADMIN", "MANUFACTURER", "CUSTOMER", "FACTORY_ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_MANAGER", "VIEWER"],
      default: "VIEWER",
      index: true,
    },
  },
  timestamps,
);

const authSessionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const deviceSchema = new Schema(
  {
    deviceId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    deviceType: { type: String, required: true },
    factoryId: { type: String, required: true, index: true },
    warehouseId: { type: String, default: null, index: true },
    sensorType: { type: String, default: null },
    tokenHash: { type: String, required: true },
    productId: { type: String, default: null, index: true },
    updateInventory: { type: Boolean, default: false },
    firmwareVersion: { type: String, default: null },
    status: { type: String, enum: ["ONLINE", "OFFLINE", "WARNING"], default: "OFFLINE" },
    lastSeen: { type: Date, default: null, index: true },
    maxTemperature: { type: Number, default: null },
    maxHumidity: { type: Number, default: null },
  },
  timestamps,
);

const sensorReadingSchema = new Schema(
  {
    deviceId: { type: String, required: true, index: true },
    sensorType: { type: String, required: true, index: true },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    productId: { type: String, default: null, index: true },
    warehouseId: { type: String, default: null },
    temperature: { type: Number, default: null },
    humidity: { type: Number, default: null },
    timestamp: { type: Date, required: true, index: true },
    source: { type: String, enum: ["live", "simulated"], default: "live", index: true },
  },
  timestamps,
);
sensorReadingSchema.index({ deviceId: 1, timestamp: -1 });

const rfidTagSchema = new Schema(
  {
    tagId: { type: String, required: true, unique: true, index: true },
    productId: { type: String, required: true, index: true },
    batchNumber: { type: String, default: null },
    lotNumber: { type: String, default: null },
    warehouseId: { type: String, required: true, index: true },
    location: { type: String, default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  timestamps,
);

const rfidEventSchema = new Schema(
  {
    deviceId: { type: String, required: true, index: true },
    tagId: { type: String, required: true, index: true },
    productId: { type: String, default: null },
    status: { type: String, enum: ["matched", "unauthorized"], required: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  timestamps,
);

const alertSchema = new Schema(
  {
    factoryId: { type: String, default: null, index: true },
    warehouseId: { type: String, default: null, index: true },
    entityName: { type: String, default: null },
    type: { type: String, required: true, index: true },
    severity: { type: String, enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"], required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ["active", "resolved"], default: "active", index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    resolvedBy: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    dedupeKey: { type: String, default: null },
    isSimulated: { type: Boolean, default: false, index: true },
  },
  timestamps,
);
alertSchema.index({ dedupeKey: 1, status: 1 });

const aiInsightSchema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    generatedAt: { type: Date, default: Date.now, index: true },
    averageDailyUsage: { type: Number, default: null },
    daysUntilReorder: { type: Number, default: null },
    estimatedReorderDate: { type: Date, default: null },
    recommendedQuantity: { type: Number, default: null },
    anomaly: { type: Boolean, default: false },
    confidence: { type: String, enum: ["sufficient", "insufficient"], required: true },
    reason: { type: String, required: true },
  },
  timestamps,
);

const auditLogSchema = new Schema(
  {
    userId: { type: String, default: null, index: true },
    actorName: { type: String, default: null },
    action: { type: String, required: true, index: true },
    resource: { type: String, required: true },
    resourceId: { type: String, default: null, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    ip: { type: String, default: null },
  },
  { versionKey: false },
);


const connectionSchema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    productSku: { type: String, required: true },
    productImageUrl: { type: String, default: null },
    productSpecifications: { type: String, default: null },
    manufacturerFactoryId: { type: String, required: true, index: true },
    manufacturerName: { type: String, required: true },
    manufacturerEmail: { type: String, default: null },
    manufacturerPhone: { type: String, default: null },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, default: null },
    customerEmail: { type: String, default: null },
    message: { type: String, required: true },
    requestedQuantity: { type: Number, default: null, min: 0 },
    requirements: { type: String, default: null },
    reply: { type: String, default: null },
    status: { type: String, enum: ["open", "replied", "closed"], default: "open", index: true },
    lastRespondedBy: { type: String, default: null },
    respondedAt: { type: Date, default: null },
  },
  timestamps,
);
connectionSchema.index({ customerId: 1, createdAt: -1 });
connectionSchema.index({ manufacturerFactoryId: 1, createdAt: -1 });

const appSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  timestamps,
);

function model(name: string, schema: Schema, collection: string): mongoose.Model<any> {
  const existing = mongoose.models[name] as mongoose.Model<any> | undefined;
  if (existing) return existing;
  return mongoose.model<any>(name, schema, collection) as mongoose.Model<any>;
}

export const Factory = model("Factory", factorySchema, "factories");
export const Warehouse = model("Warehouse", warehouseSchema, "warehouses");
export const Product = model("Product", productSchema, "products");
export const Inventory = model("Inventory", inventorySchema, "inventory");
export const Supplier = model("Supplier", supplierSchema, "suppliers");
export const Transaction = model("Transaction", transactionSchema, "transactions");
export const AppUser = model("AppUser", userSchema, "users");
export const AuthSession = model("AuthSession", authSessionSchema, "auth_sessions");
export const IoTDevice = model("IoTDevice", deviceSchema, "iot_devices");
export const SensorReading = model("SensorReading", sensorReadingSchema, "sensor_readings");
export const RFIDTag = model("RFIDTag", rfidTagSchema, "rfid_tags");
export const RFIDEvent = model("RFIDEvent", rfidEventSchema, "rfid_events");
export const Alert = model("Alert", alertSchema, "alerts");
export const AIInsight = model("AIInsight", aiInsightSchema, "ai_insights");
export const AuditLog = model("AuditLog", auditLogSchema, "audit_logs");
export const AppSetting = model("AppSetting", appSettingSchema, "app_settings");
export const DirectConnection = model("DirectConnection", connectionSchema, "direct_connections");

export type Actor = {
  id: string;
  email: string | null;
  name: string | null;
  role: "SUPER_ADMIN" | "MANUFACTURER" | "CUSTOMER" | "FACTORY_ADMIN" | "WAREHOUSE_MANAGER" | "INVENTORY_MANAGER" | "VIEWER";
  factoryId: string | null;
};