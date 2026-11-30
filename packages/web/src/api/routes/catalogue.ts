import { ORPCError } from "@orpc/server";
import { serverSupabase } from "../services/supabase";
import { base } from "../__core/app";
const designs = [
  ["Signature Beanie", "Accessories", "Onyx", 349],
  ["Essential Cap", "Accessories", "Onyx", 399],
  ["Signature Hoodie", "Hoodies", "Onyx", 1299],
  ["Essential Joggers", "Bottoms", "Onyx", 899],
  ["Signature Shorts", "Bottoms", "Onyx", 649],
  ["Graphic Tee", "T-shirts", "Onyx", 549],
  ["Signature Polo", "Polos", "Onyx", 749],
  ["Signature Cap", "Accessories", "Ivory", 449],
  ["Signature Hoodie", "Hoodies", "Ivory", 1399],
  ["Essential Joggers", "Bottoms", "Ivory", 949],
  ["Signature Shorts", "Bottoms", "Ivory", 699],
  ["Tonal Beanie", "Accessories", "Charcoal", 349],
  ["Trucker Cap", "Accessories", "Charcoal", 429],
  ["Tonal Hoodie", "Hoodies", "Charcoal", 1199],
  ["Essential Joggers", "Bottoms", "Charcoal", 899],
  ["Essential Shorts", "Bottoms", "Charcoal", 629],
  ["Signature Beanie", "Accessories", "Midnight", 379],
  ["Monogram Cap", "Accessories", "Midnight", 449],
  ["Signature Hoodie", "Hoodies", "Midnight", 1349],
  ["Essential Joggers", "Bottoms", "Midnight", 949],
  ["Signature Shorts", "Bottoms", "Midnight", 699],
  ["Essential Beanie", "Accessories", "Ivory", 379],
  ["Graphic Tee", "T-shirts", "White", 579],
  ["Signature Polo", "Polos", "Ivory", 799],
] as const;
export const products = designs.map(([name, category, color, price], index) => ({
  id: index + 1,
  name,
  category,
  color,
  price,
  stock: 5,
  saved: false,
  confirmed: false,
  sizes: category === "Accessories" ? ["One size"] : ["XS", "S", "M", "L", "XL"],
  sizeStock: category === "Accessories" ? { "One size": 5 } : { XS: 1, S: 1, M: 1, L: 1, XL: 1 },
  images: [`/images/product-${index + 1}-0.png`, `/images/product-${index + 1}-1.png`],
  catalogue: `/images/catalogue-${index + 1}.jpg`,
}));
export const catalogue = {
  list: base.handler(async () => {
    const db = serverSupabase();
    if (!db) return products;
    const { data, error } = await db
      .from("store_catalogue_overrides")
      .select("product_id,name,price_cents,variants,checkout_confirmed");
    if (error?.code === "PGRST205" || error?.code === "42703") return products; // Staging setup is incomplete: show the sample catalogue.
    if (error)
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "The catalogue is temporarily unavailable.",
      });
    return products.map((p) => {
      const row = data.find((x) => x.product_id === p.id);
      if (!row) return p;
      const variants = row.variants as { size: string; stock: number }[];
      return {
        ...p,
        saved: true,
        confirmed: row.checkout_confirmed === true,
        name: row.name as string,
        price: Number(row.price_cents) / 100,
        sizes: variants.map((v) => v.size),
        sizeStock: Object.fromEntries(variants.map((v) => [v.size, v.stock])),
        stock: variants.reduce((n, v) => n + v.stock, 0),
      };
    });
  }),
};
