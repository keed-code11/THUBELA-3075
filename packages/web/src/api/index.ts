import type { RouterClient } from "@orpc/server";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { admin as storeAdmin } from "./routes/admin";
import { orders } from "./routes/orders";
import { reconcileOrder, validPaystackSignature } from "./services/paystack";
import { catalogue } from "./routes/catalogue";

// API features are oRPC procedures, one file per feature in ./routes/,
// composed into this router — typed end-to-end via the clients
// (web: src/web/lib/api.ts, mobile: lib/api.ts).
// Keep each routes/ file under 500 lines (`bun run lint` enforces this);
// split into more feature files as they grow.
// Patterns and examples: skills/app/references/api.md
export const router = {
  ping,
  catalogue,
  orders,
  storeAdmin,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);
// Rare plain-HTTP endpoints (webhooks, streaming, the Better Auth handler)
// register here with full paths, e.g. app.post("/api/webhooks/example", ...)

app.post("/api/webhooks/paystack", async (c) => {
  const body = await c.req.arrayBuffer();
  const signature = c.req.header("x-paystack-signature");
  const mode = (await validPaystackSignature(body, signature, "live"))
    ? "live"
    : (await validPaystackSignature(body, signature, "test"))
      ? "test"
      : null;
  if (!mode) return c.json({ error: "Invalid signature" }, 401);
  try {
    const event = JSON.parse(new TextDecoder().decode(body));
    if (event?.event === "charge.success" && typeof event.data?.reference === "string") {
      const match = /^re-(live|test)-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(
        event.data.reference,
      );
      if (match?.[1] === mode) {
        const status = await reconcileOrder(match[2], mode);
        if (status === "pending" || status === "expired")
          return c.json({ error: "Waiting for Paystack verification" }, 503);
      }
    }
    return c.json({ received: true }, 200);
  } catch {
    return c.json({ error: "Could not process verified event" }, 503);
  }
});

export default app;
