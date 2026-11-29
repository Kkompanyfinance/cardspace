import { Router } from "express";
import { Transaction } from "../models.js";

const router = Router();
router.get("/", async (req, res, next) => {
  try {
    const transactions = await Transaction.find({ owner: req.user.id }).sort({ occurredAt: -1 }).limit(100).lean();
    res.json({ transactions: transactions.map(({ __v, owner, ...t }) => t) });
  } catch (e) { next(e); }
});
export default router;
