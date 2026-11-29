import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyLithicWebhook } from "../src/services/webhook-verifier.js";

test("accepts a valid Lithic webhook signature", () => {
  const secretBytes = Buffer.from("cardspace-test-webhook-secret");
  const secret = `whsec_${secretBytes.toString("base64")}`;
  const body = Buffer.from(JSON.stringify({ event_type: "card.created" }));
  const id = "event-test-1";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signed = `${id}.${timestamp}.${body.toString("utf8")}`;
  const signature = createHmac("sha256", secretBytes).update(signed).digest("base64");
  const headers = { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": `v1,${signature}` };
  assert.equal(verifyLithicWebhook(body, headers, secret), true);
});

test("rejects a modified body", () => {
  const secretBytes = Buffer.from("cardspace-test-webhook-secret");
  const secret = `whsec_${secretBytes.toString("base64")}`;
  const body = Buffer.from('{"event_type":"card.created"}');
  const id = "event-test-2";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secretBytes).update(`${id}.${timestamp}.${body}`).digest("base64");
  const headers = { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": `v1,${signature}` };
  assert.equal(verifyLithicWebhook(Buffer.from('{"event_type":"card.closed"}'), headers, secret), false);
});
