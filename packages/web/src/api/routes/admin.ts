import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { admin as requireAdmin } from "../middleware/admin";
import { products } from "./catalogue";

export const admin = {
  session: requireAdmin.handler(() => ({ authorized: true })),
  saveProduct: requireAdmin
    .input(
      z
        .object({
          confirm: z.literal(true),
          id: z.number().int().positive(),
          name: z.string().trim().min(1).max(140),
          priceCents: z.number().int().min(1).max(100_000_000),
          variants: z
            .array(
              z.object({
                size: z.string().trim().min(1).max(30),
                stock: z.number().int().min(0).max(100_000),
              }),
            )
            .min(1)
            .max(30),
        })
        .refine(
          (value) =>
            new Set(value.variants.map((x) => x.size.toLowerCase())).size === value.variants.length,
          "Sizes must be unique.",
        ),
    )
    .handler(async ({ input, context: { db, user } }) => {
      if (!products.some((product) => product.id === input.id)) throw new ORPCError("NOT_FOUND");
      const { error } = await db.rpc("store_confirm_product", {
        p_product_id: input.id,
        p_name: input.name,
        p_price_cents: input.priceCents,
        p_variants: input.variants,
        p_actor: user.id,
      });
      if (error)
        throw new ORPCError("SERVICE_UNAVAILABLE", {
          message: "Product could not be saved. Check the Supabase migration and try again.",
        });
      return { saved: true };
    }),
};
