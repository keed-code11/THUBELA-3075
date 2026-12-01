import { ORPCError } from "@orpc/server";
import { requireSupabase } from "./supabase";

export const testSecret = () => {
  const { PAYSTACK_SECRET_KEY: key } = process.env as Record<string, string | undefined>;
  return key?.startsWith("sk_test_") ? key : null;
};

export const liveSecret = () => {
  const key = (process.env as Record<string, string | undefined>).PAYSTACK_LIVE_SECRET_KEY?.trim();
  return key && /^sk_live_[a-zA-Z0-9]{32,}$/.test(key) ? key : null;
};
export type PaymentMode = "test" | "live";
const secretFor = (mode: PaymentMode) => (mode === "live" ? liveSecret() : testSecret());

export function hostedCheckoutUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      url.origin === "https://checkout.paystack.com" &&
      !url.username &&
      !url.password &&
      /^\/[a-z0-9_-]+$/i.test(url.pathname)
    )
      return url.toString();
  } catch {
    /* Reject malformed gateway links. */
  }
  return null;
}

export async function paystack(
  path: string,
  body?: Record<string, unknown>,
  mode: PaymentMode = "test",
) {
  const key = secretFor(mode);
  if (!key) throw new ORPCError("SERVICE_UNAVAILABLE");
  try {
    const r = await fetch(`https://api.paystack.co/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    const json = await r.json();
    if (r.ok && json.status === true) return json.data;
  } catch {
    /* Do not expose gateway errors or credentials. */
  }
  throw new ORPCError("SERVICE_UNAVAILABLE", {
    message: "Payment service could not complete the request.",
  });
}

export async function reconcileOrder(id: string, mode: PaymentMode) {
  const db = requireSupabase();
  const { data: order, error } = await db
    .from("store_orders")
    .select("id,total,status")
    .eq("id", id)
    .eq("mode", mode)
    .maybeSingle();
  if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
  if (!order || !["pending", "expired"].includes(order.status)) return order?.status ?? null;
  const reference = `re-${mode}-${id}`;
  const p = await paystack(`transaction/verify/${reference}`, undefined, mode);
  if (p?.status !== "success") return order.status;
  if (
    p.reference !== reference ||
    p.currency !== "ZAR" ||
    p.domain !== mode ||
    p.amount !== order.total
  )
    throw new ORPCError("CONFLICT", { message: "Payment details do not match the order." });
  if (mode === "live") {
    if (typeof p.paid_at !== "string") throw new ORPCError("SERVICE_UNAVAILABLE");
    const paidAt = new Date(p.paid_at);
    if (!Number.isFinite(paidAt.getTime())) throw new ORPCError("SERVICE_UNAVAILABLE");
    const { data, error } = await db.rpc("store_confirm_live_payment", {
      p_id: id,
      p_paid_at: paidAt.toISOString(),
    });
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    return data as string | null;
  }
  const { error: writeError } = await db
    .from("store_orders")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", id)
    .eq("mode", mode)
    .eq("status", "pending");
  if (writeError) throw new ORPCError("SERVICE_UNAVAILABLE");
  return "paid";
}

export async function validPaystackSignature(
  body: ArrayBuffer,
  signature: string | undefined,
  mode: PaymentMode = "test",
) {
  const key = secretFor(mode);
  if (!key || !signature || !/^[a-f0-9]{128}$/i.test(signature)) return false;
  const text = new TextEncoder();
  const hmac = await crypto.subtle.importKey(
    "raw",
    text.encode(key),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["verify"],
  );
  const bytes = Uint8Array.from({ length: 64 }, (_, i) =>
    Number.parseInt(signature.slice(i * 2, i * 2 + 2), 16),
  );
  return crypto.subtle.verify("HMAC", hmac, bytes, body);
}
