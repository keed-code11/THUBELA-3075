import { liveSecret, testSecret } from "./paystack";

const storeEnv = () => process.env as Record<string, string | undefined>;
export function storeSettings() {
  const env = storeEnv();
  const postcodes = (env.STORE_CAPE_TOWN_POSTCODES ?? "7455,7750").split(",").map((x) => x.trim());
  const testers = (env.STORE_TEST_BUYER_EMAILS ?? "")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  const address = env.STORE_SELLER_ADDRESS?.trim() ?? "";
  const phone = env.STORE_SELLER_PHONE?.trim() ?? "";
  const returnsAddress = env.STORE_RETURNS_ADDRESS?.trim() || address;
  const paused = env.STORE_PAUSE_LIVE_CHECKOUT === "true";
  const liveRequested = Boolean(env.PAYSTACK_LIVE_SECRET_KEY?.trim());
  const origin = liveRequested
    ? env.STORE_LIVE_ORIGIN || "https://reentertainment.runable.site"
    : env.STORE_TEST_ORIGIN;
  const seller =
    address.length >= 10 && returnsAddress.length >= 10 && /^(?:\+27|0)[1-8][0-9]{8}$/.test(phone)
      ? {
          name: "Reaoboka Thubela",
          address,
          returnsAddress,
          phone,
          email: "reeentertainment@gmail.com",
        }
      : null;
  let mode: "live" | "test" | null = null;
  if (origin && postcodes.every((x) => /^\d{4}$/.test(x))) {
    try {
      const u = new URL(origin);
      if (u.protocol === "https:" && u.origin === origin) {
        if (liveRequested && liveSecret() && seller && !paused) mode = "live";
        else if (!liveRequested && testSecret() && testers.length) mode = "test";
      }
    } catch {
      /* Invalid deployment settings keep checkout closed. */
    }
  }
  return {
    mode,
    origin,
    postcodes,
    testers,
    seller: liveRequested && liveSecret() ? seller : null,
  };
}
