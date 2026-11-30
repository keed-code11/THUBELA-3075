import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { base } from "../__core/app";
import { admin } from "../middleware/admin";
import { requireSupabase } from "../services/supabase";
import { hostedCheckoutUrl, paystack, reconcileTestOrder, testSecret } from "../services/paystack";

const buyer = base.use(async ({ context, next }) => {
  const token = /^Bearer ([^\s]+)$/i.exec(context.headers.get("authorization") || "")?.[1];
  if (!token) throw new ORPCError("UNAUTHORIZED");
  const db = requireSupabase();
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token);
  if (error || !user?.email || !user.email_confirmed_at) throw new ORPCError("UNAUTHORIZED");
  const allowed = config()?.testers.includes(user.email.toLowerCase());
  if (!allowed)
    throw new ORPCError("FORBIDDEN", {
      message: "Test checkout is limited to approved test accounts.",
    });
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
function config() {
  const env = process.env as Record<string, string | undefined>;
  const origin = env.STORE_TEST_ORIGIN;
  const postcodes = (env.STORE_CAPE_TOWN_POSTCODES ?? "").split(",").map((x) => x.trim());
  const testers = (env.STORE_TEST_BUYER_EMAILS ?? "")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  if (
    !origin ||
    !testSecret() ||
    !postcodes.every((code) => /^\d{4}$/.test(code)) ||
    !testers.length
  )
    return null;
  try {
    const url = new URL(origin);
    if (url.protocol === "https:" && url.origin === origin) return { origin, postcodes, testers };
  } catch {
    /* Invalid config disables checkout. */
  }
  return null;
}
const summary = "id,product_name,size,subtotal,delivery_fee,total,status,created_at";
export const orders = {
  config: base.handler(() => ({ testCheckout: Boolean(config()) })),
  quote: buyer.input(delivery.pick({ postcode: true, province: true })).handler(({ input }) => {
    const cfg = config();
    if (!cfg) throw new ORPCError("SERVICE_UNAVAILABLE");
    return {
      deliveryFee:
        input.province === "Western Cape" && cfg.postcodes.includes(input.postcode) ? 5000 : 10000,
    };
  }),
  pending: buyer.handler(async ({ context: { db, user } }) => {
    const { data, error } = await db
      .from("store_orders")
      .select("id,checkout_url")
      .eq("buyer", user.id)
      .eq("status", "pending")
      .maybeSingle();
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    return data
      ? { id: data.id as string, checkoutUrl: hostedCheckoutUrl(data.checkout_url) }
      : null;
  }),
  create: buyer
    .input(
      z.object({
        expectedSubtotal: z.number().int().positive(),
        expectedFee: z.union([z.literal(5000), z.literal(10000)]),
        productId: z.number().int().positive(),
        size: z.string().trim().min(1).max(30),
        delivery,
      }),
    )
    .handler(async ({ input, context: { db, user, email } }) => {
      const cfg = config();
      if (!cfg) throw new ORPCError("SERVICE_UNAVAILABLE", { message: "Checkout is not open." });
      const { data: order, error } = await db
        .rpc("store_reserve_test_order", {
          p_expected_subtotal: input.expectedSubtotal,
          p_expected_fee: input.expectedFee,
          p_buyer: user.id,
          p_product: input.productId,
          p_size: input.size,
          p_delivery: input.delivery,
          p_fee:
            input.delivery.province === "Western Cape" &&
            cfg.postcodes.includes(input.delivery.postcode)
              ? 5000
              : 10000,
        })
        .single();
      if (error?.code === "23505")
        throw new ORPCError("CONFLICT", {
          message:
            "You already have an order awaiting payment. Open your pending test order to resume it.",
        });
      if (error?.code === "P0003")
        throw new ORPCError("CONFLICT", {
          message: "The price or delivery fee changed. Refresh and review the new total.",
        });
      if (error?.code === "P0002")
        throw new ORPCError("CONFLICT", { message: "This size is no longer available." });
      if (error || !order) throw new ORPCError("SERVICE_UNAVAILABLE");
      const row = order as { id: string; total: number };
      const data = await paystack("transaction/initialize", {
        email,
        amount: row.total,
        currency: "ZAR",
        reference: `re-test-${row.id}`,
        callback_url: `${cfg.origin}/checkout?order=${row.id}`,
      });
      const url = hostedCheckoutUrl(data?.authorization_url);
      if (!url) throw new ORPCError("SERVICE_UNAVAILABLE");
      const { error: saveError } = await db
        .from("store_orders")
        .update({ checkout_url: url })
        .eq("id", row.id)
        .eq("buyer", user.id);
      if (saveError) throw new ORPCError("SERVICE_UNAVAILABLE");
      return { checkoutUrl: url };
    }),
  verify: buyer
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, context: { db, user } }) => {
      const { data, error } = await db
        .from("store_orders")
        .select(summary)
        .eq("buyer", user.id)
        .eq("id", input.id)
        .maybeSingle();
      if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
      if (!data) throw new ORPCError("NOT_FOUND");
      return { ...data, status: await reconcileTestOrder(input.id) };
    }),
  listAdmin: admin.handler(async ({ context: { db } }) => {
    const { data, error } = await db
      .from("store_orders")
      .select(summary)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new ORPCError("SERVICE_UNAVAILABLE");
    return data;
  }),
};
