import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import User from "../models.js";

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: "Too many authentication attempts. Try again later." } });
router.use(authLimiter);
const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128)
});

router.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Use a valid email and a password of at least 12 characters." });
    const email = parsed.data.email.toLowerCase();
    if (await User.exists({ email })) return res.status(409).json({ error: "An account with that email already exists." });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await User.create({ email, passwordHash, status: "active" });
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "2h", issuer: "virtual-card-platform" });
    res.status(201).json({ token, user: { id: user.id, email: user.email }, issuerVerification: "not_started" });
  } catch (e) { next(e); }
});

router.post("/login", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid email or password." });
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash)) || user.status !== "active") {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "2h", issuer: "virtual-card-platform" });
    res.json({ token, user: { id: user.id, email: user.email } });
  } catch (e) { next(e); }
});

export default router;
