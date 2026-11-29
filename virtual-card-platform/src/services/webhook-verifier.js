import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyLithicWebhook(rawBody, headers, secret) {
  const id = headers["webhook-id"];
  const timestamp = headers["webhook-timestamp"];
  const signatures = headers["webhook-signature"];
  if (!id || !timestamp || !signatures || !secret || !Buffer.isBuffer(rawBody)) return false;
  const seconds = Number(timestamp);
  if (!Number.isInteger(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return false;
  const keyText = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  let key;
  try { key = Buffer.from(keyText, "base64"); } catch { return false; }
  if (!key.length) return false;
  const signed = `${id}.${timestamp}.${rawBody.toString("utf8")}`;
  const expected = createHmac("sha256", key).update(signed).digest();
  return signatures.split(" ").some((item) => {
    const [version, value] = item.split(",", 2);
    if (version !== "v1" || !value) return false;
    try {
      const supplied = Buffer.from(value, "base64");
      return supplied.length === expected.length && timingSafeEqual(supplied, expected);
    } catch { return false; }
  });
}
