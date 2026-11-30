import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Package,
  Settings,
  LockKeyhole,
  LayoutDashboard,
  MessageSquare,
  ClipboardList,
} from "lucide-react";
import { useCatalogue } from "../queries/catalogue";
import { savePreview, usePreview } from "../lib/preview";
import "./business-preview.css";
import { useSaveProduct } from "../queries/admin";
import { TestOrderList } from "./test-checkout";
import { CustomerAuth } from "./store-auth";
import { supabase } from "../lib/supabase";
const money = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(n);
const tabs = ["Overview", "Products", "Orders", "Reviews & feedback", "Business settings"];
export default function BusinessPreview() {
  const [path] = useLocation();
  const state = usePreview();
  const { data: products = [], isLoading } = useCatalogue();
  const [tab, setTab] = useState("Overview");
  const [id, setId] = useState(1);
  const [notice, setNotice] = useState("");
  const productSave = useSaveProduct();
  const product = products.find((p) => p.id === id);
  const log = (message: string) => {
    setNotice(message);
  };
  const admin = path === "/admin";
  const saveProduct = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const sizes = String(data.get("sizes"))
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!product || !sizes.length || new Set(sizes).size !== sizes.length)
      return log("Enter unique sizes separated by commas.");
    const price = Number(data.get("price"));
    const stockEntries = String(data.get("stocks"))
      .split(",")
      .map((s) => s.trim());
    const stocks = stockEntries.map(Number);
    if (data.get("confirm") !== "on") return log("Confirm that the price and stock are correct.");
    if (
      !Number.isFinite(price) ||
      price < 1 ||
      stocks.length !== sizes.length ||
      stockEntries.some((n) => !/^\d+$/.test(n)) ||
      stocks.some((n) => !Number.isSafeInteger(n) || n < 0)
    )
      return log("Use a positive price and one non-negative whole stock quantity for each size.");
    productSave.mutate(
      {
        confirm: true,
        id,
        name: String(data.get("name")),
        priceCents: Math.round(price * 100),
        variants: sizes.map((size, i) => ({ size, stock: stocks[i] })),
      },
      {
        onSuccess: () =>
          log(
            "Saved to Supabase. The confirmed price and stock are eligible for staging tests only.",
          ),
        onError: (error) => log(error.message || "Could not save this product."),
      },
    );
  };
  return (
    <main className={`business-preview ${admin ? "admin-interface" : "customer-interface"}`}>
      <header className="bp-header">
        {admin ? (
          <>
            <strong>RE ENTERTAINMENT / BUSINESS ADMIN</strong>
            <Link href="/">
              View customer store <ArrowLeft size={17} />
            </Link>
          </>
        ) : (
          <>
            <Link href="/">
              <ArrowLeft size={17} /> RE ENTERTAINMENT
            </Link>
            <nav aria-label="Customer navigation">
              <Link href="/clothes">Browse the collection</Link>
            </nav>
          </>
        )}
      </header>
      <div className="bp-warning">
        <LockKeyhole size={20} />
        <div>
          <strong>
            {admin ? "Staging admin — no live sales." : "Online ordering isn’t open yet."}
          </strong>
          <p>
            {admin
              ? "Catalogue edits and test orders are stored in Supabase. No live orders or payments are enabled."
              : "You can browse the full collection without signing in."}
          </p>
        </div>
      </div>
      {admin ? (
        <div className="bp-layout">
          <aside>
            <span className="bp-label">YOUR BUSINESS</span>
            {tabs.map((t, i) => {
              const Icon = [LayoutDashboard, Package, ClipboardList, MessageSquare, Settings][i];
              return (
                <button
                  key={t}
                  className={tab === t ? "active" : ""}
                  onClick={() => {
                    setTab(t);
                    setNotice("");
                  }}
                >
                  <Icon size={18} />
                  {t}
                </button>
              );
            })}
            <div className="bp-owner">
              keedcode@gmail.com
              <br />
              <small>Staging store admin</small>
              <br />
              <button onClick={() => void supabase?.auth.signOut()}>Sign out</button>
            </div>
          </aside>
          <section className="bp-content">
            <span className="bp-label">RE ENTERTAINMENT / ADMIN PREVIEW</span>
            <h1>{tab}</h1>
            <p className="bp-muted">Built for the details behind the brand.</p>
            {tab === "Overview" && (
              <>
                <div className="bp-metrics">
                  {[
                    ["Catalogue pieces", products.length],
                    ["Live orders", 0],
                    ["Local test submissions", state.feedback.length],
                    ["Launch status", "Blocked"],
                  ].map(([a, b]) => (
                    <div key={a}>
                      <span>{a}</span>
                      <strong>{b}</strong>
                    </div>
                  ))}
                </div>
                <div className="bp-panel">
                  <h2>Before your first real sale</h2>
                  {[
                    "Verify Google sign-in on the published staging site",
                    "Complete an end-to-end Paystack test, then verify merchant onboarding",
                    "Confirm prices and actual per-size stock",
                    "Approve shipping, business details and policies",
                    "Verify email domain and complete launch tests",
                  ].map((s, i) => (
                    <p className="bp-check" key={s}>
                      <span>0{i + 1}</span>
                      {s}
                      <small>Pending</small>
                    </p>
                  ))}
                </div>
              </>
            )}
            {tab === "Products" && (
              <>
                {isLoading ? (
                  <p>Loading catalogue…</p>
                ) : (
                  <div className="bp-product-layout">
                    <div className="bp-product-list">
                      {products.map((p) => (
                        <button
                          className={id === p.id ? "active" : ""}
                          key={p.id}
                          onClick={() => {
                            setId(p.id);
                            setNotice("");
                          }}
                        >
                          <img src={p.images[0]} alt="" />
                          <span>
                            {p.name}
                            <small>
                              {p.color} · {p.saved ? money(p.price) : "Price not set"}
                            </small>
                          </span>
                        </button>
                      ))}
                    </div>
                    {product && (
                      <div className="bp-panel">
                        <h2>{product.name}</h2>
                        <span className="bp-tag">
                          {product.confirmed
                            ? "Owner price and stock saved"
                            : "Not eligible for checkout"}
                        </span>
                        <div className="bp-gallery">
                          {product.images.map((src, i) => (
                            <img key={src + i} src={src} alt={`${product.name} view ${i + 1}`} />
                          ))}
                        </div>
                        <p className="bp-muted">
                          The sample gallery is bundled with the site. Shared photo uploads are not
                          enabled yet.
                        </p>
                        <form
                          key={`${id}-${product.images[0]}`}
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveProduct(e.currentTarget);
                          }}
                        >
                          <label>
                            Product name
                            <input
                              aria-label="name"
                              name="name"
                              required
                              defaultValue={product.name}
                            />
                          </label>
                          <label>
                            Price in ZAR
                            <input
                              aria-label="price"
                              name="price"
                              type="number"
                              min="1"
                              step="0.01"
                              required
                              defaultValue={product.saved ? product.price : undefined}
                            />
                          </label>
                          <label>
                            Sizes, separated by commas
                            <input
                              aria-label="sizes"
                              name="sizes"
                              required
                              defaultValue={product.sizes.join(", ")}
                            />
                          </label>
                          <label>
                            Stock per size, in the same order
                            <input
                              aria-label="Stock per size"
                              name="stocks"
                              required
                              defaultValue={
                                product.saved
                                  ? product.sizes.map((s) => product.sizeStock[s] || 0).join(", ")
                                  : undefined
                              }
                            />
                          </label>
                          <label>
                            <span>
                              <input
                                type="checkbox"
                                name="confirm"
                                aria-label="Confirm actual selling price and stock"
                                required
                                style={{ width: "auto", marginRight: 8 }}
                              />
                              I confirm this is the actual selling price and stock.
                            </span>
                          </label>
                          <button
                            className="bp-primary"
                            type="submit"
                            disabled={productSave.isPending}
                          >
                            {productSave.isPending ? "Saving…" : "Save to Supabase"}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
            {tab === "Orders" && <TestOrderList />}
            {tab === "Reviews & feedback" && (
              <div className="bp-panel">
                <h2>Local preview submissions</h2>
                <p>These are test entries, never verified purchases.</p>
                {state.feedback.length === 0 ? (
                  <p>No submissions yet. Customer reviews are not open.</p>
                ) : (
                  state.feedback.map((f) => (
                    <article className="bp-feedback" key={f.id}>
                      <span className="bp-tag">
                        {f.kind} · test entry · {f.visible ? "Visible" : "Hidden"}
                      </span>
                      <h3>
                        {f.product} {f.kind === "Review" && `— ${f.rating}/5`}
                      </h3>
                      <p>{f.text}</p>
                      <button
                        onClick={() =>
                          savePreview({
                            ...state,
                            feedback: state.feedback.map((x) =>
                              x.id === f.id ? { ...x, visible: !x.visible } : x,
                            ),
                          })
                        }
                      >
                        {f.visible ? "Hide" : "Show"} test entry
                      </button>
                    </article>
                  ))
                )}
              </div>
            )}
            {tab === "Business settings" && (
              <div className="bp-panel">
                <span className="bp-tag">Owner terms · live checkout off</span>
                <h2>South Africa delivery</h2>
                <p>
                  Owner delivery only, nationwide. R50 in approved Cape Town postcodes; R100
                  elsewhere. Weekdays, 12:00–16:00.
                </p>
                <p>
                  Not VAT registered. Support and returns:{" "}
                  <a href="mailto:reeentertainment@gmail.com">reeentertainment@gmail.com</a>.
                </p>
                <p>
                  Confirm the Cape Town postcode list, delivery lead time and seller details before
                  opening orders. The final returns policy must preserve statutory rights.
                </p>
                <h2 className="bp-spaced">Administrator access</h2>
                <p>
                  Admin access is granted to verified Supabase user IDs. Use separate accounts for
                  each administrator.
                </p>
              </div>
            )}
            {notice && <output className="bp-notice">{notice}</output>}
          </section>
        </div>
      ) : (
        <section className="bp-customer">
          <span className="bp-label">RE ENTERTAINMENT / ACCOUNT</span>
          <div className="bp-panel">
            <LockKeyhole size={30} />
            <h1>Your place in the culture.</h1>
            <p>Sign in or create an account with Google or email.</p>
            <CustomerAuth />
            <Link href="/clothes">Back to the collection →</Link>
          </div>
        </section>
      )}
    </main>
  );
}
