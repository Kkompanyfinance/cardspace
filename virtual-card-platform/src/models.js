import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  status: { type: String, enum: ["active", "pending", "suspended"], default: "pending" },
  // Set only after the issuer has completed the required account-holder verification.
  issuerAccountToken: { type: String, select: false },
  issuerVerificationStatus: { type: String, enum: ["not_started", "pending", "approved", "rejected"], default: "not_started" }
}, { timestamps: true });

const cardSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  issuerCardToken: { type: String, required: true, unique: true },
  lastFour: { type: String, default: null },
  memo: { type: String, default: "Virtual card" },
  state: { type: String, default: "OPEN" },
  type: { type: String, default: "VIRTUAL" },
  spendLimit: { type: Number, default: null },
  spendLimitDuration: { type: String, default: null }
}, { timestamps: true });

const transactionSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  issuerTransactionToken: { type: String, index: true },
  cardToken: String,
  merchant: String,
  amount: Number,
  currency: { type: String, default: "USD" },
  status: String,
  occurredAt: Date
}, { timestamps: true });

export const Card = mongoose.models.Card || mongoose.model("Card", cardSchema);
export const Transaction = mongoose.models.Transaction || mongoose.model("Transaction", transactionSchema);

const webhookReceiptSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  eventType: { type: String, required: true },
  receivedAt: { type: Date, default: Date.now }
}, { versionKey: false });
export const WebhookReceipt = mongoose.models.WebhookReceipt || mongoose.model("WebhookReceipt", webhookReceiptSchema);
const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;

const bankAccountSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  lithicToken: { type: String, required: true, unique: true },
  lastFour: String, name: String, accountType: String,
  verificationState: { type: String, default: "PENDING" },
  state: { type: String, default: "ENABLED" }
}, { timestamps: true });
export const BankAccount = mongoose.models.BankAccount || mongoose.model("BankAccount", bankAccountSchema);

const fundingPaymentSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  bankAccount: { type: mongoose.Schema.Types.ObjectId, ref: "BankAccount", required: true },
  lithicPaymentToken: { type: String, required: true, unique: true },
  amount: { type: Number, required: true }, currency: { type: String, default: "USD" },
  status: { type: String, default: "PENDING" }, result: String,
  events: [{ type: String, result: String, created: Date }]
}, { timestamps: true });
export const FundingPayment = mongoose.models.FundingPayment || mongoose.model("FundingPayment", fundingPaymentSchema);
