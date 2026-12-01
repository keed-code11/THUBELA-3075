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
  adminOrders,
  ownOrders,
  deliverOrder,
  orderStatus,
  checkAdminPayment,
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

const support = "reeentertainment@gmail.com";
const statusText: Record<string, string> = {
  pending: "Awaiting payment confirmation",
  paid: "Payment verified",
  delivered: "Delivered",
  expired:
    "Stock reservation expired. If you paid, check payment status or contact us before paying again.",
  payment_review:
    "Payment received. Do not pay again. The store needs to check stock and arrange fulfilment or a refund.",
};

export function Checkout() {
  const session = useSession();
  const { data: config } = useQuery(checkoutConfig);
  const { data: products } = useCatalogue();
  const quote = useMutation(quoteOrder);
  const create = useMutation(createOrder);
  const pending = useMutation(pendingOrder);
  const q = new URLSearchParams(window.location.search);
  const order = q.get("order");
  const orderOptions = orderStatus(order ?? "");
  const validOrder = !!order && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(order);
  const verify = useQuery({
    ...orderOptions,
    queryKey: [...orderOptions.queryKey, session?.user.id],
    enabled: !!session && validOrder,
    retry: false,
  });
  const open = Boolean(config?.mode);
  const test = config?.mode === "test";
  const { data: history, isError: historyError } = useQuery({
    ...ownOrders,
    queryKey: [...ownOrders.queryKey, session?.user.id],
    enabled: !!session && !order && !q.has("item"),
  });
  const backToCheckout = `/sign-in?from=${encodeURIComponent(order ? `?order=${order}` : q.has("item") ? `?item=${q.get("item")}` : "")}`;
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
        onSuccess: ({ deliveryFee, mode }) =>
          setDraft({
            mode,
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
          <h1>
            {order
              ? "Order status"
              : !q.has("item")
                ? "Your orders"
                : test
                  ? "Test checkout"
                  : open
                    ? "Checkout"
                    : "Online ordering isn’t open yet."}
          </h1>
          {(open || order || !q.has("item")) && (
            <>
              {test && !order && (
                <p>
                  Paystack Test Mode. No money is charged and no goods are dispatched. Use fictional
                  delivery details.
                </p>
              )}
              {session && !order && open && (
                <div className="bp-feedback">
                  <button
                    type="button"
                    disabled={pending.isPending}
                    onClick={() => pending.mutate(undefined)}
                  >
                    Find my pending order
                  </button>
                  {pending.isError && <p role="alert">{pending.error.message}</p>}
                  {pending.isSuccess &&
                    (pending.data ? (
                      <p>
                        <Link href={`/checkout?order=${pending.data.id}`}>Check order status</Link>
                        {pending.data.checkoutUrl ? (
                          <>
                            {" "}
                            · <a href={pending.data.checkoutUrl}>Resume payment</a>
                          </>
                        ) : (
                          " · No payment link is available yet. Check again or contact support."
                        )}
                      </p>
                    ) : (
                      <p>No pending order.</p>
                    ))}
                </div>
              )}
              {session === undefined ? (
                <p>Checking your session…</p>
              ) : !session ? (
                <Link href={backToCheckout}>Sign in with Google or email to continue.</Link>
              ) : order ? (
                <>
                  <button
                    className="bp-primary"
                    disabled={verify.isFetching || !validOrder}
                    onClick={() => void verify.refetch()}
                  >
                    {verify.isFetching ? "Checking payment…" : "Check payment status"}
                  </button>
                  {verify.data && (
                    <div>
                      <p>
                        <output>
                          {verify.data.mode === "test" ? "Test order · " : ""}
                          {statusText[verify.data.status] ?? verify.data.status}
                        </output>
                      </p>
                      <p>
                        {verify.data.product_name} · {verify.data.size}
                      </p>
                      <p>
                        Item {orderMoney(verify.data.subtotal)} · Delivery{" "}
                        {orderMoney(verify.data.delivery_fee)} · Total{" "}
                        {orderMoney(verify.data.total)}
                      </p>
                      <small>Order {verify.data.id}</small>
                    </div>
                  )}
                  <p>
                    <Link href="/checkout">All my orders</Link>
                  </p>
                  {(verify.isError || !validOrder) && (
                    <p role="alert">
                      Payment could not be verified yet. Try again or contact support.
                    </p>
                  )}
                </>
              ) : item && open ? (
                <>
                  <h2>
                    {item.name} · {orderMoney(Math.round(item.price * 100))}
                  </h2>
                  <p>
                    Owner delivery across South Africa, Monday–Thursday, 12:00–16:00. Allow up to 48
                    hours during delivery days; orders outside those days roll to the next delivery
                    day. No VAT charged.
                  </p>
                  <form hidden={!!draft} method="post" onSubmit={prepare}>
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
                  {quote.isError && <p role="alert">Could not calculate delivery.</p>}
                  {draft && quote.data && (
                    <>
                      <p>
                        {item.name} · {draft.size} · {orderMoney(draft.expectedSubtotal)}
                      </p>
                      <p>
                        Delivery to {draft.delivery.recipient}, {draft.delivery.address},{" "}
                        {draft.delivery.city}, {draft.delivery.province} {draft.delivery.postcode} ·{" "}
                        {draft.delivery.phone}: {orderMoney(quote.data.deliveryFee)}
                      </p>
                      <p>
                        <strong>
                          Total: {orderMoney(draft.expectedSubtotal + draft.expectedFee)}
                        </strong>
                      </p>
                      {draft.mode === "live" && (
                        <p>
                          Review your address and <a href="#store-terms">store terms</a> before
                          placing your order.
                        </p>
                      )}
                      <button
                        className="bp-primary"
                        disabled={create.isPending}
                        onClick={() =>
                          create.mutate(draft, {
                            onSuccess: (data) => window.location.assign(data.checkoutUrl),
                          })
                        }
                      >
                        {draft.mode === "live"
                          ? "Place order and continue to Paystack"
                          : "Continue to Paystack Test Mode"}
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
              ) : !q.has("item") ? (
                <div>
                  <h2>Order history</h2>
                  {historyError && <p role="alert">Could not load your orders.</p>}
                  {history?.length === 0 && <p>No orders yet.</p>}
                  {history?.map((o) => (
                    <article className="bp-feedback" key={o.id}>
                      <Link href={`/checkout?order=${o.id}`}>
                        {o.product_name} · {o.size}
                      </Link>
                      <p>
                        {o.mode === "test" ? "Test order · " : ""}
                        {orderMoney(o.total)} · {statusText[o.status] ?? o.status}
                      </p>
                    </article>
                  ))}
                  <Link href="/clothes">Shop the collection</Link>
                </div>
              ) : (
                <p>Choose an available design from the collection.</p>
              )}
            </>
          )}
          {config?.seller && (
            <section id="store-terms" aria-label="Seller and store terms">
              <h2>Seller and store terms</h2>
              <p>{config.seller.name} trading as RE Entertainment, an online clothing store.</p>
              <p>
                Business address: {config.seller.address}. Returns address:{" "}
                {config.seller.returnsAddress}. Phone:{" "}
                <a href={`tel:${config.seller.phone}`}>{config.seller.phone}</a>.
              </p>
              <p>
                Payment in ZAR through Paystack. We use your contact and delivery details to
                process, deliver and support your order. Card details are entered on Paystack, not
                on this website.
              </p>
              <p>
                Please contact us within 24 hours of purchase if you need to change or cancel an
                order. This is a request, not a deadline for statutory rights. Where South African
                law provides a seven-day cooling-off period, it runs from receipt of the goods;
                direct return costs may apply. Rights for defective goods are not limited.
              </p>
            </section>
          )}
          <p>
            Support and returns: <a href={`mailto:${support}`}>{support}</a>.
          </p>
        </div>
      </section>
    </main>
  );
}

export function OrderList() {
  const [filter, setFilter] = useState<"live" | "test">("live");
  const orders = useQuery({ ...adminOrders(filter), refetchInterval: 15000 });
  const advance = useMutation(deliverOrder);
  const check = useMutation(checkAdminPayment);
  const rows = orders.data;
  return (
    <div className="bp-panel">
      <h2>Orders</h2>
      <div className="bp-auth-actions">
        <button type="button" aria-pressed={filter === "live"} onClick={() => setFilter("live")}>
          Live orders
        </button>
        <button type="button" aria-pressed={filter === "test"} onClick={() => setFilter("test")}>
          Test orders
        </button>
        <button type="button" onClick={() => void orders.refetch()}>
          Refresh
        </button>
      </div>
      <p>
        {filter === "live"
          ? "Only fulfil verified paid orders. Review flagged payments in Paystack before taking action."
          : "Do not fulfil these orders. They are not real sales."}
      </p>
      {advance.isError && <p role="alert">{advance.error.message}</p>}
      {check.isError && (
        <p role="alert">
          Payment could not be verified. Compare the reference in your Paystack dashboard.
        </p>
      )}
      {check.isSuccess && (
        <p>
          <output>{statusText[check.data.status] ?? check.data.status}</output>
        </p>
      )}
      {orders.isPending ? (
        <p>Loading orders…</p>
      ) : orders.isError ? (
        <p>Could not load orders.</p>
      ) : !rows?.length ? (
        <p>No {filter} orders yet.</p>
      ) : (
        rows.map((o) => (
          <article className="bp-feedback" key={o.id}>
            <strong>
              {o.product_name} · {o.size}
            </strong>
            <p>
              {statusText[o.status] ?? o.status} · {orderMoney(o.total)}
            </p>
            {o.buyer_email && (
              <p>
                <a href={`mailto:${o.buyer_email}`}>{o.buyer_email}</a>
              </p>
            )}
            {o.delivery && (
              <p>
                {o.delivery.recipient} · <a href={`tel:${o.delivery.phone}`}>{o.delivery.phone}</a>
                <br />
                {o.delivery.address}, {o.delivery.city}, {o.delivery.province} {o.delivery.postcode}
              </p>
            )}
            <small>
              Paystack reference: re-{o.mode}-{o.id}
            </small>
            {["pending", "expired"].includes(o.status) && (
              <p>
                <button
                  type="button"
                  disabled={check.isPending}
                  onClick={() =>
                    check.mutate({ id: o.id }, { onSuccess: () => void orders.refetch() })
                  }
                >
                  Check with Paystack
                </button>
              </p>
            )}
            {o.mode === "live" && o.status === "paid" && (
              <p>
                <button
                  type="button"
                  className="bp-primary"
                  disabled={advance.isPending}
                  onClick={() =>
                    advance.mutate({ id: o.id }, { onSuccess: () => void orders.refetch() })
                  }
                >
                  Mark delivered
                </button>
              </p>
            )}
          </article>
        ))
      )}
    </div>
  );
}
