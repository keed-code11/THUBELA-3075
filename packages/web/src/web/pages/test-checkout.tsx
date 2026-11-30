import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useSession } from "../lib/supabase";
import { useCatalogue } from "../queries/catalogue";
import {
  checkoutConfig,
  createOrder,
  pendingOrder,
  quoteOrder,
  testOrders,
  verifyOrder,
} from "../queries/orders";

export const orderMoney = (cents: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(cents / 100);
const provinces = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Northern Cape",
  "Western Cape",
] as const;

export function TestCheckout() {
  const session = useSession();
  const { data: config } = useQuery(checkoutConfig);
  const { data: products } = useCatalogue();
  const quote = useMutation(quoteOrder);
  const create = useMutation(createOrder);
  const pending = useMutation(pendingOrder);
  const verify = useMutation(verifyOrder);
  const q = new URLSearchParams(window.location.search);
  const order = q.get("order");
  const item = products?.find((p) => p.id === Number(q.get("item")) && p.confirmed);
  type Input = Parameters<typeof create.mutate>[0];
  const [draft, setDraft] = useState<Input | null>(null);
  function prepare(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const province = provinces.find((p) => p === get("province"));
    if (!province || !item) return;
    const delivery = {
      recipient: get("recipient"),
      phone: get("phone"),
      address: get("address"),
      city: get("city"),
      postcode: get("postcode"),
      province,
    };
    setDraft(null);
    quote.mutate(
      { postcode: delivery.postcode, province },
      {
        onSuccess: ({ deliveryFee }) =>
          setDraft({
            productId: item.id,
            size: get("size"),
            delivery,
            expectedFee: deliveryFee,
            expectedSubtotal: Math.round(item.price * 100),
          }),
      },
    );
  }
  return (
    <main className="business-preview">
      <section className="bp-customer">
        <div className="bp-panel">
          <Link href="/clothes">← Back to collection</Link>
          <h1>{config?.testCheckout ? "Test checkout" : "Online ordering isn’t open yet."}</h1>
          {config?.testCheckout && (
            <>
              <p>
                Paystack Test Mode. No money is charged and no goods are dispatched. Use fictional
                delivery details.
              </p>
              {session && !order && (
                <div className="bp-feedback">
                  <button
                    type="button"
                    disabled={pending.isPending}
                    onClick={() => pending.mutate(undefined)}
                  >
                    Find my pending test order
                  </button>
                  {pending.isError && <p role="alert">{pending.error.message}</p>}
                  {pending.isSuccess &&
                    (pending.data ? (
                      <p>
                        <Link href={`/checkout?order=${pending.data.id}`}>Check order status</Link>
                        {pending.data.checkoutUrl ? (
                          <>
                            {" "}
                            · <a href={pending.data.checkoutUrl}>Resume Paystack Test Mode</a>
                          </>
                        ) : (
                          " · No payment link was saved. Contact support."
                        )}
                      </p>
                    ) : (
                      <p>No pending test order.</p>
                    ))}
                </div>
              )}
              {session === undefined ? (
                <p>Checking your session…</p>
              ) : !session ? (
                <Link href="/sign-in">Sign in with Google or email, then return here.</Link>
              ) : order ? (
                <>
                  <button
                    className="bp-primary"
                    disabled={verify.isPending}
                    onClick={() => verify.mutate({ id: order })}
                  >
                    Check payment status
                  </button>
                  {verify.data && (
                    <p>
                      {verify.data.status === "paid"
                        ? "Test payment verified."
                        : "Awaiting payment confirmation."}{" "}
                      Order {verify.data.id}
                    </p>
                  )}
                  {verify.isError && (
                    <p role="alert">
                      Payment could not be verified yet. Try again or contact support.
                    </p>
                  )}
                </>
              ) : item ? (
                <>
                  <h2>
                    {item.name} · {orderMoney(Math.round(item.price * 100))}
                  </h2>
                  <p>Owner delivery across South Africa, weekdays 12:00–16:00. No VAT charged.</p>
                  {!draft && (
                    <form method="post" onSubmit={prepare}>
                      <label>
                        Size
                        <select name="size" aria-label="Size" required>
                          {item.sizes
                            .filter((s) => item.sizeStock[s] > 0)
                            .map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Recipient
                        <input
                          name="recipient"
                          aria-label="Recipient"
                          minLength={2}
                          maxLength={100}
                          required
                        />
                      </label>
                      <label>
                        Delivery phone
                        <input
                          name="phone"
                          aria-label="Delivery phone"
                          type="tel"
                          pattern={String.raw`(?:\+27|0)[1-8][0-9]{8}`}
                          required
                        />
                      </label>
                      <label>
                        Street address
                        <input
                          name="address"
                          aria-label="Street address"
                          minLength={5}
                          maxLength={180}
                          required
                        />
                      </label>
                      <label>
                        City or suburb
                        <input
                          name="city"
                          aria-label="City or suburb"
                          minLength={2}
                          maxLength={100}
                          required
                        />
                      </label>
                      <label>
                        Province
                        <select name="province" aria-label="Province" required>
                          <option value="">Select province</option>
                          {provinces.map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Postal code
                        <input
                          name="postcode"
                          aria-label="Postal code"
                          inputMode="numeric"
                          pattern="[0-9]{4}"
                          required
                        />
                      </label>
                      <button className="bp-primary" disabled={quote.isPending || !item.stock}>
                        Review delivery and total
                      </button>
                    </form>
                  )}
                  {quote.isError && <p role="alert">Could not calculate delivery.</p>}
                  {draft && quote.data && (
                    <>
                      <p>
                        {item.name} · {draft.size} · {orderMoney(draft.expectedSubtotal)}
                      </p>
                      <p>
                        Delivery to {draft.delivery.city} {draft.delivery.postcode}:{" "}
                        {orderMoney(quote.data.deliveryFee)}
                      </p>
                      <p>
                        <strong>
                          Total: {orderMoney(draft.expectedSubtotal + draft.expectedFee)}
                        </strong>
                      </p>
                      <button
                        className="bp-primary"
                        disabled={create.isPending}
                        onClick={() =>
                          create.mutate(draft, {
                            onSuccess: (data) => window.location.assign(data.checkoutUrl),
                          })
                        }
                      >
                        Continue to Paystack Test Mode
                      </button>{" "}
                      <button
                        type="button"
                        disabled={create.isPending}
                        onClick={() => {
                          create.reset();
                          setDraft(null);
                        }}
                      >
                        Edit delivery
                      </button>
                      {create.isError && <p role="alert">{create.error.message}</p>}
                    </>
                  )}
                </>
              ) : (
                <p>Choose an available design from the collection.</p>
              )}
              <p>
                Returns and order support:{" "}
                <a href="mailto:reeentertainment@gmail.com">reeentertainment@gmail.com</a>.
                Statutory return rights are not limited.
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export function TestOrderList() {
  const orders = useQuery(testOrders);
  return (
    <div className="bp-panel">
      <h2>Paystack test orders</h2>
      <p>Do not fulfil these orders. They are not real sales.</p>
      {orders.isPending ? (
        <p>Loading orders…</p>
      ) : orders.isError ? (
        <p>Could not load test orders.</p>
      ) : !orders.data.length ? (
        <p>No test orders yet.</p>
      ) : (
        orders.data.map((o) => (
          <article className="bp-feedback" key={o.id}>
            <strong>
              {o.product_name} · {o.size}
            </strong>
            <p>
              {o.status} · {orderMoney(o.total)}
            </p>
            <small>{o.id}</small>
          </article>
        ))
      )}
    </div>
  );
}
