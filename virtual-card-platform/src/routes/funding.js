import { Router } from "express";
import { z } from "zod";
import User, { BankAccount, FundingPayment } from "../models.js";
import { createExternalBankAccount, verifyExternalBankAccount, createAchCollection, getPayment, listFinancialAccounts, getFinancialAccountBalance } from "../services/issuer.js";
const router = Router();
const objectId = (id) => String(id);
function fail(message, status = 400) { const e = new Error(message); e.status = status; e.expose = true; throw e; }
async function currentUser(req) { const user = await User.findById(req.user.id).select("+issuerAccountToken"); if (!user) fail("Customer not found", 404); return user; }
function operatingToken() { const token = process.env.LITHIC_OPERATING_FINANCIAL_ACCOUNT_TOKEN; if (!token) fail("Lithic program OPERATING financial account token is not configured", 503); return token; }
router.get("/financial-accounts", async (req, res, next) => { try { const user = await currentUser(req); if (!user.issuerAccountToken) fail("Issuer account is not provisioned", 409); const result = await listFinancialAccounts(user.issuerAccountToken); res.json(result); } catch (e) { next(e); } });
router.post("/bank-accounts", async (req, res, next) => {
  try {
    const user = await currentUser(req);
    if (user.issuerVerificationStatus !== "approved" || !user.issuerAccountToken) fail("Complete issuer-approved identity verification and account provisioning first", 403);
    const schema = z.object({ owner: z.string().min(2).max(100), type: z.enum(["CHECKING", "SAVINGS"]), routingNumber: z.string().regex(/^\d{9}$/), accountNumber: z.string().min(1).max(17).regex(/^[0-9-]+$/), name: z.string().max(50).optional() });
    const input = schema.parse(req.body);
    const accounts = await listFinancialAccounts(user.issuerAccountToken);
    const issuing = (accounts.data || []).find(a => a.type === "ISSUING" && a.status === "OPEN");
    if (!issuing) fail("Customer ISSUING financial account is not available", 409);
    const created = await createExternalBankAccount({ verification_method: "MICRO_DEPOSIT", owner_type: "INDIVIDUAL", owner: input.owner, account_token: user.issuerAccountToken, type: input.type, routing_number: input.routingNumber, account_number: input.accountNumber, name: input.name, country: "USA", currency: "USD", financial_account_token: operatingToken() });
    const saved = await BankAccount.create({ owner: user._id, lithicToken: created.token, lastFour: created.last_four, name: created.name || input.name, accountType: created.type, verificationState: created.verification_state, state: created.state });
    res.status(201).json({ id: saved._id, lastFour: saved.lastFour, name: saved.name, verificationState: saved.verificationState, state: saved.state, message: "Bank details were sent to Lithic for micro-deposit verification. Raw account details are not stored by Cardspace." });
  } catch (e) { next(e); }
});
router.post("/bank-accounts/:id/verify", async (req, res, next) => {
  try {
    const deposits = z.array(z.number().int().min(1).max(99)).length(2).parse(req.body.microDeposits);
    const bank = await BankAccount.findOne({ _id: req.params.id, owner: req.user.id }); if (!bank) fail("Bank account not found", 404);
    const result = await verifyExternalBankAccount(bank.lithicToken, deposits);
    bank.verificationState = result.verification_state || bank.verificationState; bank.state = result.state || bank.state; await bank.save();
    res.json({ id: bank._id, verificationState: bank.verificationState, state: bank.state });
  } catch (e) { next(e); }
});
router.get("/bank-accounts", async (req, res, next) => { try { const rows = await BankAccount.find({ owner: req.user.id }).select("-lithicToken -owner -__v"); res.json(rows); } catch (e) { next(e); } });
router.post("/ach", async (req, res, next) => {
  try {
    const user = await currentUser(req);
    if (user.issuerVerificationStatus !== "approved" || !user.issuerAccountToken) fail("Issuer account is not approved", 403);
    const input = z.object({ bankAccountId: z.string(), amountCents: z.number().int().min(100).max(Number(process.env.ACH_MAX_CENTS || 100000)) , method: z.enum(["ACH_NEXT_DAY", "ACH_SAME_DAY"]).default("ACH_NEXT_DAY"), authorizationAccepted: z.literal(true), idempotencyKey: z.string().uuid().optional() }).parse(req.body);
    const bank = await BankAccount.findOne({ _id: input.bankAccountId, owner: user._id }); if (!bank) fail("Bank account not found", 404);
    if (bank.verificationState !== "ENABLED" || bank.state !== "ENABLED") fail("Bank account must be verified and enabled before funding", 409);
    const accounts = await listFinancialAccounts(user.issuerAccountToken);
    const issuing = (accounts.data || []).find(a => a.type === "ISSUING" && a.status === "OPEN"); if (!issuing) fail("Customer ISSUING account is unavailable", 409);
    const payment = await createAchCollection({ type: "COLLECTION", method: input.method, financial_account_token: issuing.token, external_bank_account_token: bank.lithicToken, amount: input.amountCents, method_attributes: { sec_code: "WEB" }, memo: "Cardspace customer funding" }, input.idempotencyKey);
    const saved = await FundingPayment.create({ owner: user._id, bankAccount: bank._id, lithicPaymentToken: payment.token, amount: input.amountCents, status: payment.status || "PENDING", result: payment.result, events: (payment.events || []).map(e => ({ type: e.type, result: e.result, created: e.created })) });
    res.status(201).json({ id: saved._id, paymentToken: saved.lithicPaymentToken, amountCents: saved.amount, status: saved.status, result: saved.result, message: "ACH collection submitted. Funds are not spendable until Lithic reports ACH_ORIGINATION_RELEASED." });
  } catch (e) { next(e); }
});
router.get("/ach", async (req, res, next) => { try { const rows = await FundingPayment.find({ owner: req.user.id }).select("bankAccount amount currency status result events createdAt").sort({ createdAt: -1 }).limit(50).populate("bankAccount", "lastFour name"); res.json(rows); } catch (e) { next(e); } });
router.get("/ach/:id", async (req, res, next) => { try { const row = await FundingPayment.findOne({ _id: req.params.id, owner: req.user.id }); if (!row) fail("Funding payment not found", 404); const latest = await getPayment(row.lithicPaymentToken); row.status = latest.status || row.status; row.result = latest.result || row.result; row.events = (latest.events || []).map(e => ({ type: e.type, result: e.result, created: e.created })); await row.save(); res.json({ id: row._id, amountCents: row.amount, status: row.status, result: row.result, events: row.events }); } catch (e) { next(e); } });
router.get("/balance", async (req, res, next) => { try { const user = await currentUser(req); if (!user.issuerAccountToken) fail("Issuer account is not provisioned", 409); const accounts = await listFinancialAccounts(user.issuerAccountToken); const issuing = (accounts.data || []).find(a => a.type === "ISSUING" && a.status === "OPEN"); if (!issuing) fail("Customer ISSUING account is unavailable", 409); const balance = await getFinancialAccountBalance(issuing.token); res.json({ financialAccountToken: issuing.token, ...balance }); } catch (e) { next(e); } });
export default router;
