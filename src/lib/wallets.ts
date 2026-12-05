import crypto from "node:crypto";

/** JazzCash Hosted Checkout (v1.1) request signing: HMAC-SHA256 over the sorted pp_* values, salted with the integrity salt. */
export function jazzcashPayload(o: { orderId: string; amount: number; phone: string; returnUrl: string }) {
  const merchant = process.env.JAZZCASH_MERCHANT_ID!;
  const password = process.env.JAZZCASH_PASSWORD!;
  const salt = process.env.JAZZCASH_INTEGRITY_SALT!;
  const now = new Date();
  const ts = (d: Date) => d.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const fields: Record<string, string> = {
    pp_Version: "1.1",
    pp_TxnType: "MWALLET",
    pp_Language: "EN",
    pp_MerchantID: merchant,
    pp_Password: password,
    pp_TxnRefNo: `T${ts(now)}`,
    pp_Amount: String(Math.round(o.amount * 100)),
    pp_TxnCurrency: "PKR",
    pp_TxnDateTime: ts(now),
    pp_BillReference: o.orderId,
    pp_Description: `LIBAAS order ${o.orderId}`,
    pp_TxnExpiryDateTime: ts(new Date(now.getTime() + 3600_000)),
    pp_ReturnURL: o.returnUrl,
    ppmpf_1: o.phone,
  };
  const str = salt + "&" + Object.keys(fields).sort().map((k) => fields[k]).filter(Boolean).join("&");
  fields.pp_SecureHash = crypto.createHmac("sha256", salt).update(str).digest("hex").toUpperCase();
  return { action: process.env.JAZZCASH_ENDPOINT ?? "https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/", fields };
}

/** Easypaisa hosted checkout: AES-ECB hash of the sorted query string using the merchant hash key. */
export function easypaisaPayload(o: { orderId: string; amount: number; email: string; phone: string; returnUrl: string }) {
  const storeId = process.env.EASYPAISA_STORE_ID!;
  const hashKey = process.env.EASYPAISA_HASH_KEY!;
  const fields: Record<string, string> = {
    amount: o.amount.toFixed(1),
    emailAddr: o.email,
    mobileNum: o.phone,
    orderRefNum: o.orderId,
    paymentMethod: "MA_PAYMENT_METHOD",
    postBackURL: o.returnUrl,
    storeId,
  };
  const str = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("&");
  const cipher = crypto.createCipheriv("aes-128-ecb", Buffer.from(hashKey, "utf8"), null);
  fields.merchantHashedReq = Buffer.concat([cipher.update(str, "utf8"), cipher.final()]).toString("base64");
  return { action: process.env.EASYPAISA_ENDPOINT ?? "https://easypaystg.easypaisa.com.pk/easypay/Index.jsf", fields };
}
