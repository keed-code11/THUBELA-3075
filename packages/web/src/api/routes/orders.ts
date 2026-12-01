import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { base } from "../__core/app";
import { admin } from "../middleware/admin";
import { requireSupabase } from "../services/supabase";
import {
  hostedCheckoutUrl,
  paystack,
  reconcileOrder,
  type PaymentMode,
} from "../services/paystack";

import { storeSettings } from "../services/store-settings";

const buyer = base.use(async ({ context, next }) => {
  const token = /^Bearer ([^\s]+)$/i.exec(context.headers.get("authorization") || "")?.[1];
  if (!token) throw new ORPCError("UNAUTHORIZED");
  const db = requireSupabase();
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token);
  if (error || !user?.email || !user.email_confirmed_at) throw new ORPCError("UNAUTHORIZED");
  return next({ context: { db, user, email: user.email } });
});
const delivery = z.object({
  recipient: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+27|0)[1-8][0-9]{8}$/),
  address: z.string().trim().min(5).max(180),
  city: z.string().trim().min(2).max(100),
  postcode: z.string().regex(/^\d{4}$/),
  province: z.enum([
    "Eastern Cape",
    "Free State",
    "Gauteng",
    "KwaZulu-Natal",
    "Limpopo",
    "Mpumalanga",
    "North West",
    "Northern Cape",
    "Western Cape",
  ]),
});
function checkout(email: string, expectedMode?: PaymentMode) {
  const cfg = storeSettings();
  if (!cfg.mode || !cfg.origin || (expectedMode && cfg.mode !== expectedMode))
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "Checkout settings changed. Reload and review your order.",
    });
  if (cfg.mode === "test" && !cfg.testers.includes(email.toLowerCase()))
    throw new ORPCError("FORBIDDEN", {
      message: "Test checkout is limited to approved test accounts.",
    });
  return { ...cfg, mode: cfg.mode, origin: cfg.origin };
}
const deliveryFee = (
  postcodes: string[],
  input: Pick<z.infer<typeof delivery>, "postcode" | "province">,
) =>
  input.province === "Western Cape" && postcodes.includes(input.postcode)
    ? (5000 as const)
    : (10000 as const);
const summary =
  "id,product_name,size,subtotal,delivery_fee,total,status,mode,created_at,expires_at";
const orderId = z.object({ id: z.uuid() });
function displayStatus(status: string, expiresAt: string | null) {
  return status === "pending" && expiresAt && Date.parse(expiresAt) <= Date.now()
    ? "expired"
    : status;
}
export const orders = {
  config: base.handler(() => {
    const { mode, seller } = storeSettings();
    return {
      mode,
      testCheckout: mode === "test",
      liveCheckout: mode === "live",
      seller,
    };
  }),
  quote: buyer
    .input(delivery.pick({ postcode: true, province: true }))
    .handler(({ input, context: { email } }) => {
      const { mode, postcodes } = checkout(email);
      return { deliveryFee: deliveryFee(postcodes, input), mode };
    }),
  pending: buyer.handler(async ({ context: { db, user, email } }) => {
    const { mode } = checkout(email);
    const { data, error } = await db
      .from("store_orders")
      .select("id,checkout_url,expires_at")
      .eq("buyer", user.id)
      .eq("mode", mode)
      .eq("status", "pending")
      .maybeSingle();
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    return data && displayStatus("pending", data.expires_at) === "pending"
      ? { id: data.id as string, checkoutUrl: hostedCheckoutUrl(data.checkout_url) }
      : null;
  }),
  create: buyer
    .input(
      z.object({
        mode: z.enum(["test", "live"]),
        expectedSubtotal: z.number().int().positive(),
        expectedFee: z.union([z.literal(5000), z.literal(10000)]),
        productId: z.number().int().positive(),
        size: z.string().trim().min(1).max(30),
        delivery,
      }),
    )
    .handler(async ({ input, context: { db, user, email } }) => {
      const cfg = checkout(email, input.mode);
      const args = {
        p_expected_subtotal: input.expectedSubtotal,
        p_expected_fee: input.expectedFee,
        p_buyer: user.id,
        p_product: input.productId,
        p_size: input.size,
        p_delivery: input.delivery,
        p_fee: deliveryFee(cfg.postcodes, input.delivery),
      };
      const { data: order, error } = await (
        cfg.mode === "live"
          ? db.rpc("store_reserve_live_order", { ...args, p_email: email })
          : db.rpc("store_reserve_test_order", args)
      ).single();
      if (error?.code === "23505")
        throw new ORPCError("CONFLICT", {
          message:
            "You already have an order awaiting payment. Find your pending order to resume it.",
        });
      if (error?.code === "P0003")
        throw new ORPCError("CONFLICT", {
          message: "The price or delivery fee changed. Refresh and review the new total.",
        });
      if (error?.code === "P0002")
        throw new ORPCError("CONFLICT", { message: "This size is no longer available." });
      if (error || !order) throw new ORPCError("SERVICE_UNAVAILABLE");
      const row = order as { id: string; total: number };
      let url: string | null;
      try {
        const reference = `re-${cfg.mode}-${row.id}`;
        const data = await paystack(
          "transaction/initialize",
          {
            email,
            amount: row.total,
            currency: "ZAR",
            reference,
            callback_url: `${cfg.origin}/checkout?order=${row.id}`,
          },
          cfg.mode,
        );
        url = data?.reference === reference ? hostedCheckoutUrl(data.authorization_url) : null;
        if (!url) throw new ORPCError("SERVICE_UNAVAILABLE");
      } catch {
        // The hosted URL was never published, so this reservation can be released.
        await db
          .from("store_orders")
          .update({ status: "expired" })
          .eq("id", row.id)
          .eq("buyer", user.id)
          .eq("mode", cfg.mode)
          .eq("status", "pending")
          .is("checkout_url", null);
        throw new ORPCError("SERVICE_UNAVAILABLE", {
          message: "Could not start Paystack checkout. Please try again.",
        });
      }
      const { error: saveError, data: saved } = await db
        .from("store_orders")
        .update({ checkout_url: url })
        .eq("id", row.id)
        .eq("buyer", user.id)
        .eq("mode", cfg.mode)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (saveError || !saved)
        throw new ORPCError("SERVICE_UNAVAILABLE", {
          message: "Could not open checkout. Check your pending order before trying again.",
        });
      return { checkoutUrl: url };
    }),
  mine: buyer.handler(async ({ context: { db, user } }) => {
    const { data, error } = await db
      .from("store_orders")
      .select(summary)
      .eq("buyer", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    return data.map((order) => ({
      ...order,
      status: displayStatus(order.status, order.expires_at),
    }));
  }),
  verify: buyer.input(orderId).handler(async ({ input, context: { db, user } }) => {
    const { data, error } = await db
      .from("store_orders")
      .select(summary)
      .eq("buyer", user.id)
      .eq("id", input.id)
      .maybeSingle();
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    if (!data) throw new ORPCError("NOT_FOUND");
    return {
      ...data,
      status: displayStatus(
        (await reconcileOrder(input.id, data.mode as PaymentMode)) ?? data.status,
        data.expires_at,
      ),
    };
  }),
  checkAdminPayment: admin.input(orderId).handler(async ({ input, context: { db } }) => {
    const { data, error } = await db
      .from("store_orders")
      .select("mode,status,expires_at")
      .eq("id", input.id)
      .maybeSingle();
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    if (!data) throw new ORPCError("NOT_FOUND");
    const status = await reconcileOrder(input.id, data.mode as PaymentMode);
    return { status: displayStatus(status ?? data.status, data.expires_at) };
  }),
  listAdmin: admin
    .input(z.object({ mode: z.enum(["test", "live"]) }))
    .handler(async ({ input, context: { db } }) => {
      const { data, error } = await db
        .from("store_orders")
        .select(`${summary},buyer_email,delivery,paid_at,delivered_at`)
        .eq("mode", input.mode)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
      return data.map(({ delivery: address, buyer_email, ...order }) => ({
        ...order,
        status: displayStatus(order.status, order.expires_at),
        delivery:
          order.mode === "live" && ["paid", "delivered"].includes(order.status)
            ? delivery.parse(address)
            : null,
        buyer_email:
          order.mode === "live" && ["paid", "delivered", "payment_review"].includes(order.status)
            ? buyer_email
            : null,
      }));
    }),
  markDelivered: admin.input(orderId).handler(async ({ input, context: { db } }) => {
    const { data, error } = await db
      .from("store_orders")
      .update({ status: "delivered", delivered_at: new Date().toISOString() })
      .eq("id", input.id)
      .eq("mode", "live")
      .eq("status", "paid")
      .select("id")
      .maybeSingle();
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    if (!data)
      throw new ORPCError("CONFLICT", {
        message: "Only a paid, undelivered live order can be marked delivered.",
      });
    return data;
  }),
};
