import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import User, { Card } from "../models.js";
import { createVirtualCard, updateCardState } from "../services/issuer.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const cards = await Card.find({ owner: req.user.id }).sort({ createdAt: -1 }).lean();
    res.json({ cards: cards.map(({ issuerCardToken, owner, __v, ...card }) => ({ ...card, id: card._id })) });
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const schema = z.object({
      memo: z.string().trim().min(1).max(40).default("Virtual card"),
      spendLimit: z.number().int().positive().max(100000000).optional(),
      spendLimitDuration: z.enum(["TRANSACTION", "MONTHLY", "ANNUALLY", "FOREVER"]).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid card settings." });
    const user = await User.findById(req.user.id).select("+issuerAccountToken");
    if (user.issuerVerificationStatus !== "approved" || !user.issuerAccountToken) {
      return res.status(403).json({
        error: "Issuer verification is required before issuing a real card.",
        action: "Complete the provider-approved account-holder verification and attach its account token to this user."
      });
    }
    const cents = parsed.data.spendLimit === undefined ? undefined : parsed.data.spendLimit * 100;
    const issued = await createVirtualCard({
      accountToken: user.issuerAccountToken,
      memo: parsed.data.memo,
      spendLimit: cents,
      spendLimitDuration: parsed.data.spendLimitDuration,
      userId: req.user.id,
      idempotencyKey: req.get("Idempotency-Key") || randomUUID()
    });
    const saved = await Card.create({
      owner: req.user.id,
      issuerCardToken: issued.token,
      lastFour: issued.last_four || null,
      memo: issued.memo || parsed.data.memo,
      state: issued.state || "OPEN",
      type: issued.type || "VIRTUAL",
      spendLimit: issued.spend_limit ?? cents ?? null,
      spendLimitDuration: issued.spend_limit_duration || parsed.data.spendLimitDuration || null
    });
    res.status(201).json({ card: { id: saved.id, lastFour: saved.lastFour, memo: saved.memo, state: saved.state, type: saved.type } });
  } catch (e) { next(e); }
});

router.post("/:id/freeze", async (req, res, next) => setState(req, res, next, "PAUSED"));
router.post("/:id/unfreeze", async (req, res, next) => setState(req, res, next, "OPEN"));
router.delete("/:id", async (req, res, next) => setState(req, res, next, "CLOSED", true));

async function setState(req, res, next, state, remove = false) {
  try {
    const card = await Card.findOne({ _id: req.params.id, owner: req.user.id });
    if (!card) return res.status(404).json({ error: "Card not found." });
    if (card.state === "CLOSED") return res.status(409).json({ error: "Closed cards cannot be reopened." });
    await updateCardState(card.issuerCardToken, state);
    card.state = state;
    await card.save();
    res.json({ card: { id: card.id, state: card.state }, message: remove ? "Card permanently closed." : `Card ${state === "PAUSED" ? "frozen" : "unfrozen"}.` });
  } catch (e) { next(e); }
}

export default router;
