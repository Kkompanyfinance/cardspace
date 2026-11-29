import { Router } from "express";
import { WebhookReceipt } from "../models.js";
import { verifyLithicWebhook } from "../services/webhook-verifier.js";

const router = Router();


router.post("/lithic", async (req, res, next) => {
  try {
    const secret = process.env.LITHIC_WEBHOOK_SECRET;
    if (!verifyLithicWebhook(req.body, req.headers, secret)) {
      return res.status(401).json({ error: "Invalid webhook signature." });
    }
    let event;
    try { event = JSON.parse(req.body.toString("utf8")); }
    catch { return res.status(400).json({ error: "Invalid webhook JSON." }); }

    const eventId = req.headers["webhook-id"];
    const eventType = typeof event.event_type === "string" ? event.event_type : "unknown";
    try {
      await WebhookReceipt.create({ eventId, eventType });
    } catch (error) {
      if (error.code === 11000) return res.status(200).json({ received: true, duplicate: true });
      throw error;
    }

    // Deliberately acknowledge only after durable receipt. Event-specific state changes
    // must be added against the event schemas enabled for this approved Lithic program.
    return res.status(200).json({ received: true, processed: false });
  } catch (error) { next(error); }
});

export default router;
