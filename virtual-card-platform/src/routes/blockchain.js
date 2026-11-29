import { Router } from "express";
import { getNetwork, getNativeBalance } from "../services/blockchain.js";

const router = Router();
router.get("/network", async (_req, res, next) => {
  try { res.json(await getNetwork()); }
  catch (error) { error.status = error.status || 503; error.expose = true; next(error); }
});
router.get("/balance/:address", async (req, res, next) => {
  try { res.json(await getNativeBalance(req.params.address)); }
  catch (error) { error.status = error.status || 503; error.expose = true; next(error); }
});
export default router;
