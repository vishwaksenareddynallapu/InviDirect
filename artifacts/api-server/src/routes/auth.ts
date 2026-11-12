import { randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import { rateLimit } from "express-rate-limit";
import { AppUser, Factory } from "../lib/models";
import { clearSessionCookie, createSession, destroySession, hashPassword, normalizeEmail, setSessionCookie, validEmail, validatePassword, verifyPassword } from "../lib/auth";

const router: IRouter = Router();
const authLimitMessage = { error: "Too many authentication attempts. Please wait 15 minutes before trying again." };
// Apply limits only to the sensitive endpoints, not every auth-related request.
// Successful logins are excluded; only failed login responses consume this budget.
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: authLimitMessage,
});
const registrationLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many registration attempts. Please wait 15 minutes before trying again." },
});
const bootstrapLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: authLimitMessage,
});

router.post("/auth/bootstrap-owner", bootstrapLimiter, async (req, res, next): Promise<void> => {
  try {
    const configuredKey = process.env.OWNER_BOOTSTRAP_KEY;
    const suppliedKey = typeof req.body?.key === "string" ? req.body.key : "";
    if (!configuredKey || suppliedKey !== configuredKey) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    const email = normalizeEmail(req.body?.email);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const password = req.body?.password;
    const passwordError = validatePassword(password);
    if (!validEmail(email) || name.length < 2 || passwordError) {
      res.status(400).json({ error: passwordError || "Enter a valid owner name and email." });
      return;
    }
    const existingOwner = await AppUser.findOne({ role: "SUPER_ADMIN" });
    const existing = await AppUser.findOne({ email });
    if (existing && existing.authId !== existingOwner?.authId) {
      res.status(409).json({ error: "That email is already registered." });
      return;
    }
    const user = existingOwner ?? existing;
    if (user) {
      user.email = email;
      user.name = name;
      user.passwordHash = hashPassword(password);
      user.role = "SUPER_ADMIN";
      await user.save();
    } else {
      await AppUser.create({ authId: `owner_${randomUUID()}`, email, name, passwordHash: hashPassword(password), role: "SUPER_ADMIN" });
    }
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.post("/auth/register", registrationLimiter, async (req, res, next): Promise<void> => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const accountType = req.body?.accountType === "MANUFACTURER" ? "MANUFACTURER" : "CUSTOMER";
    const companyName = typeof req.body?.companyName === "string" ? req.body.companyName.trim() : "";

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: "Enter a valid name." });
      return;
    }
    if (!validEmail(email)) {
      res.status(400).json({ error: "Enter a valid email address." });
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }
    if (accountType === "MANUFACTURER" && (companyName.length < 2 || companyName.length > 160)) {
      res.status(400).json({ error: "Enter a valid company name for a manufacturer account." });
      return;
    }
    if (await AppUser.exists({ email })) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }

    const user = await AppUser.create({
      authId: `user_${randomUUID()}`,
      email,
      name,
      passwordHash: hashPassword(password),
      role: accountType,
    });
    if (accountType === "MANUFACTURER") {
      const factory = await Factory.create({ ownerUserId: user.authId, name: companyName, industryType: "General manufacturing", contactEmail: email });
      user.factoryId = String(factory._id);
      await user.save();
    }
    const token = await createSession(user);
    setSessionCookie(res, token);
    res.status(201).json({
      id: user.authId,
      email: user.email,
      name: user.name,
      role: user.role,
      accountType,
      createdAt: user.createdAt,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/auth/login", loginLimiter, async (req, res, next): Promise<void> => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!validEmail(email) || !password) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const user = await AppUser.findOne({ email });
    if (!user?.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const token = await createSession(user);
    setSessionCookie(res, token);
    res.json({ id: user.authId, email: user.email, name: user.name, role: user.role, accountType: user.role, createdAt: user.createdAt });
  } catch (error) {
    next(error);
  }
});

router.post("/auth/logout", async (req, res, next): Promise<void> => {
  try {
    await destroySession(req);
    clearSessionCookie(res);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
