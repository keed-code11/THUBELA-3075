import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  Menu,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Package,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { checkoutConfig } from "../queries/orders";
import { useCatalogue } from "../queries/catalogue";
import type { AppRouterClient } from "../../api";
type Product = Awaited<ReturnType<AppRouterClient["catalogue"]["list"]>>[number];
const priceFormatter = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" });
const categories = ["All pieces", "Hoodies", "T-shirts", "Polos", "Bottoms", "Accessories"];
const colorHex: Record<string, string> = {
  Onyx: "#151515",
  Ivory: "#ded6be",
  Charcoal: "#595959",
  Midnight: "#18213c",
  White: "#f0f0e8",
};
export default function Store() {
  const [path, navigate] = useLocation();
  const { data: checkout } = useQuery(checkoutConfig);
  const { data: products = [], isLoading, isError, refetch } = useCatalogue();
  const [menu, setMenu] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [category, setCategory] = useState("All pieces");
  const [color, setColor] = useState("All colours");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    setMenu(false);
  }, [path]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected(null);
        setMenu(false);
      }
    };
    window.addEventListener("keydown", listener);
    document.body.style.overflow = selected || menu ? "hidden" : "";
    return () => {
      window.removeEventListener("keydown", listener);
      document.body.style.overflow = "";
    };
  }, [selected, menu]);
  const shop = (filter = "All pieces") => {
    setCategory(filter);
    navigate("/clothes");
  };
  let filtered = products.filter(
    (p) =>
      (category === "All pieces" || p.category === category) &&
      (color === "All colours" || p.color === color) &&
      `${p.name} ${p.color} ${p.category}`.toLowerCase().includes(search.toLowerCase()),
  );
  const featured = [3, 9, 6, 1]
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as Product[];
  const reveal = {
    initial: { opacity: 0, y: reduce ? 0 : 26 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.65 },
  };
  const nav = [
    ["Home", "/"],
    ["Clothes", "/clothes"],
    ["Collection", "/collection"],
    ["About", "/about"],
    ["Sign in", "/sign-in"],
  ];
  return (
    <div className={reduce ? "store reduced-motion" : "store"}>
      <div className="announcement">
        <span>THE SIGNATURE COLLECTION</span>
        <span className="announce-center">Quiet luxury. Loud identity.</span>
        <span>
          24 DESIGNS · ONE VISION <ArrowUpRight size={12} />
        </span>
      </div>
      <header className="header">
        <Link href="/" className="brand">
          <span className="brand-monogram">
            RE<span>®</span>
          </span>
          <span>
            RE ENTERTAINMENT<small>CRAFTED FOR CULTURE</small>
          </span>
        </Link>
        <nav>
          {nav.map(([name, url]) => (
            <Link key={url} href={url} className={path === url ? "active" : ""}>
              {name}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <button
            aria-label="Search products"
            onClick={() => {
              setSearchOpen(!searchOpen);
              navigate("/clothes");
            }}
          >
            <Search size={19} />
          </button>
          <button className="mobile-menu" aria-label="Open menu" onClick={() => setMenu(true)}>
            <Menu size={22} />
          </button>
        </div>
      </header>
      <AnimatePresence mode="wait">
        <motion.main
          key={path}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.22 }}
        >
          {path === "/" ? (
            <>
              <section className="hero">
                <div className="hero-monogram" aria-hidden="true">
                  RE
                </div>
                <div className="hero-orbit orbit-one" />
                <div className="hero-orbit orbit-two" />
                <div className="hero-text">
                  <motion.div {...reveal} className="eyebrow">
                    <span /> THE SIGNATURE DROP / 01
                  </motion.div>
                  <motion.h1 {...reveal} transition={{ delay: 0.1, duration: 0.8 }}>
                    Quiet luxury.
                    <br />
                    <span>Loud identity.</span>
                  </motion.h1>
                  <motion.p {...reveal} transition={{ delay: 0.2, duration: 0.8 }}>
                    Not just what you wear. What you stand for.
                    <br />
                    Signature essentials. An unmistakable presence.
                  </motion.p>
                  <motion.div
                    {...reveal}
                    transition={{ delay: 0.3, duration: 0.8 }}
                    className="hero-ctas"
                  >
                    <button className="button gold" onClick={() => shop()}>
                      EXPLORE THE DROP <ArrowUpRight size={19} />
                    </button>
                    <Link className="text-link" href="/collection">
                      Explore the collection <ArrowRight size={17} />
                    </Link>
                  </motion.div>
                  <div className="hero-caption">
                    <span className="line" /> MADE TO BE WORN. DESIGNED TO BE REMEMBERED.
                  </div>
                </div>
                <div className="hero-garments">
                  <span className="garment-label">THE SIGNATURE HOODIE</span>
                  <motion.img
                    className="hero-back"
                    src={
                      products.find((p) => p.id === 3)?.images[1] ||
                      products.find((p) => p.id === 3)?.images[0]
                    }
                    alt="Black signature hoodie with gold RE graphic on the back"
                    initial={{ opacity: 0, y: 60, rotate: 8 }}
                    animate={{ opacity: 1, y: reduce ? 0 : [0, -12, 0], rotate: 8 }}
                    transition={{
                      opacity: { duration: 1 },
                      y: { duration: reduce ? 0 : 7, repeat: Infinity, ease: "easeInOut" },
                    }}
                  />
                  <motion.img
                    className="hero-front"
                    src={products.find((p) => p.id === 3)?.images[0]}
                    alt="Black RE signature hoodie front"
                    initial={{ opacity: 0, y: -60, rotate: -8 }}
                    animate={{ opacity: 1, y: reduce ? 0 : [0, 10, 0], rotate: -8 }}
                    transition={{
                      opacity: { duration: 1, delay: 0.3 },
                      y: { duration: reduce ? 0 : 6, repeat: Infinity, ease: "easeInOut" },
                    }}
                  />
                  <button
                    className="hero-product-link"
                    onClick={() => setSelected(products.find((p) => p.id === 3) || null)}
                  >
                    <span>ONYX / SIGNATURE SERIES</span>
                    <ArrowUpRight size={20} />
                  </button>
                </div>
                <div className="hero-bottom">
                  <span>01 — THE CULTURE COLLECTION</span>
                  <span>
                    SCROLL TO DISCOVER <span className="down-arrow">↓</span>
                  </span>
                </div>
              </section>
              <div className="values-strip">
                <span>
                  <span className="mini-star">✦</span> SIGNATURE DETAILS
                </span>
                <span>
                  <span className="mini-star">✦</span> CULTURE IN EVERY THREAD
                </span>
                <span>
                  <span className="mini-star">✦</span> AN IDENTITY. NOT A TREND.
                </span>
                <span>
                  <span className="mini-star">✦</span> THE RE STANDARD
                </span>
              </div>
              <section className="section featured">
                <motion.div {...reveal} className="section-heading">
                  <div>
                    <span className="eyebrow">THE PIECES THAT DEFINE US</span>
                    <h2>
                      The signature edit<span>.</span>
                    </h2>
                  </div>
                  <Link href="/clothes" className="text-link">
                    View all pieces <ArrowUpRight size={18} />
                  </Link>
                </motion.div>
                <div className="product-grid">
                  {featured.map((p, i) => (
                    <ProductCard
                      key={p.id}
                      p={p}
                      index={i}
                      onOpen={setSelected}
                      reduce={!!reduce}
                    />
                  ))}
                </div>
              </section>
              <section className="editorial section">
                <motion.div {...reveal} className="editorial-image">
                  <span className="eyebrow">02 / THE IVORY EDIT</span>
                  <img
                    src={
                      products.find((p) => p.id === 9)?.images[1] ||
                      products.find((p) => p.id === 9)?.images[0]
                    }
                    alt="Ivory signature hoodie gold back detail"
                  />
                  <span className="editorial-big">
                    A softer
                    <br />
                    statement.
                  </span>
                </motion.div>
                <motion.div {...reveal} className="editorial-copy">
                  <span className="eyebrow">BEYOND THE EVERYDAY</span>
                  <h2>
                    Presence is
                    <br />
                    in the details.
                  </h2>
                  <p>
                    From our signature monogram to a palette that speaks without shouting. Discover
                    pieces that bring your identity into focus.
                  </p>
                  <button
                    className="button outline"
                    onClick={() => {
                      setColor("Ivory");
                      shop();
                    }}
                  >
                    DISCOVER THE IVORY EDIT <ArrowUpRight size={18} />
                  </button>
                </motion.div>
              </section>
              <section className="brand-statement section">
                <span className="eyebrow">THIS IS RE ENTERTAINMENT</span>
                <h2>
                  For the ones who don’t
                  <br />
                  need to <em>say too much.</em>
                </h2>
                <Link href="/about" className="text-link">
                  The story behind the identity <ArrowUpRight size={18} />
                </Link>
              </section>
            </>
          ) : path === "/clothes" ? (
            <section className="section catalogue">
              <div className="page-heading">
                <span className="eyebrow">RE ENTERTAINMENT / THE WARDROBE</span>
                <h1>
                  Every piece. <span>A statement.</span>
                </h1>
                <p>Discover the full collection. Find your signature.</p>
              </div>
              <div className="filter-row">
                <div className="category-tabs">
                  {categories.map((c) => (
                    <button
                      className={category === c ? "chosen" : ""}
                      onClick={() => setCategory(c)}
                      key={c}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button aria-label="Show product search" onClick={() => setSearchOpen(!searchOpen)}>
                  <Search size={19} />
                </button>
              </div>
              <div className="filter-tools">
                <span>{filtered.length} designs</span>
                <div>
                  <SlidersHorizontal size={15} />
                  <select
                    aria-label="Filter by colour"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                  >
                    {["All colours", ...Object.keys(colorHex)].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              {searchOpen && (
                <input
                  className="search-input"
                  placeholder="Search hoodies, colours, accessories…"
                  aria-label="Search collection"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              )}
              {isLoading ? (
                <div className="loading">Loading the collection…</div>
              ) : isError ? (
                <div className="empty">
                  <h2>Couldn’t load the collection.</h2>
                  <button className="button outline" onClick={() => refetch()}>
                    Try again
                  </button>
                </div>
              ) : filtered.length ? (
                <div className="product-grid">
                  {filtered.map((p, i) => (
                    <ProductCard
                      key={p.id}
                      p={p}
                      index={i}
                      onOpen={setSelected}
                      reduce={!!reduce}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <h2>No pieces found.</h2>
                  <button
                    className="button outline"
                    onClick={() => {
                      setSearch("");
                      setColor("All colours");
                      setCategory("All pieces");
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </section>
          ) : path === "/collection" ? (
            <section className="section collection">
              <div className="page-heading">
                <span className="eyebrow">THE CULTURE COLLECTION / 01</span>
                <h1>
                  One vision.
                  <br />
                  <span>Different expressions.</span>
                </h1>
                <p>Five colour stories. Twenty-four designs. Find the one that feels like you.</p>
              </div>
              <div className="collection-grid">
                {[
                  ["Onyx", 3, "The original statement."],
                  ["Ivory", 9, "Understated. Unforgettable."],
                  ["Charcoal", 14, "A different kind of depth."],
                  ["Midnight", 19, "Made for after hours."],
                ].map(([c, id, description], i) => (
                  <motion.button
                    {...reveal}
                    key={c}
                    className={`collection-panel collection-${c}`}
                    onClick={() => {
                      setColor(String(c));
                      shop();
                    }}
                  >
                    <span className="eyebrow">
                      0{i + 1} / THE {String(c).toUpperCase()} EDIT
                    </span>
                    <img
                      src={
                        products.find((p) => p.id === id)?.images[1] ||
                        products.find((p) => p.id === id)?.images[0]
                      }
                      alt={`${c} hoodie`}
                    />
                    <div>
                      <h2>
                        {c}
                        <ArrowUpRight size={28} />
                      </h2>
                      <p>{description}</p>
                    </div>
                  </motion.button>
                ))}
              </div>
              <div className="note">
                White graphic tees complete the collection.{" "}
                <button
                  className="text-link"
                  onClick={() => {
                    setColor("White");
                    shop();
                  }}
                >
                  Explore white <ArrowRight size={16} />
                </button>
              </div>
            </section>
          ) : path === "/about" ? (
            <section className="section about">
              <div className="page-heading">
                <span className="eyebrow">THE IDENTITY BEHIND THE NAME</span>
                <h1>
                  More than clothing.
                  <br />
                  <span>A way to show up.</span>
                </h1>
              </div>
              <div className="about-layout">
                <div className="about-art">
                  <span>RE</span>
                  <img
                    src={
                      products.find((p) => p.id === 3)?.images[1] ||
                      products.find((p) => p.id === 3)?.images[0]
                    }
                    alt="RE Entertainment signature gold monogram hoodie"
                  />
                </div>
                <div className="about-copy">
                  <span className="eyebrow">RE ENTERTAINMENT</span>
                  <h2>
                    Quiet luxury.
                    <br />
                    Crafted for culture.
                  </h2>
                  <p>
                    RE Entertainment brings a distinct identity to everyday dressing. The collection
                    pairs clean silhouettes with signature RE details and a considered palette of
                    onyx, ivory, charcoal and midnight.
                  </p>
                  <p>
                    From hoodies and graphic tees to joggers, polos and headwear, every piece
                    belongs to one visual world. Wear a single statement. Or make the collection
                    your own.
                  </p>
                  <button className="button gold" onClick={() => shop()}>
                    FIND YOUR SIGNATURE <ArrowUpRight size={18} />
                  </button>
                </div>
              </div>
              <div className="about-values">
                {[
                  ["01", "Identity first", "An unmistakable monogram. A personal statement."],
                  [
                    "02",
                    "A considered palette",
                    "Colours that work together, season after season.",
                  ],
                  ["03", "Culture, worn", "Everyday essentials with a presence of their own."],
                ].map(([n, t, d]) => (
                  <div key={n}>
                    <span className="eyebrow">{n} / THE RE STANDARD</span>
                    <h3>{t}</h3>
                    <p>{d}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <section className="section empty">
              <h1>That page isn’t in this collection.</h1>
              <Link className="button gold" href="/">
                BACK TO HOME
              </Link>
            </section>
          )}
        </motion.main>
      </AnimatePresence>
      <div className="service-strip">
        <span>
          <Package size={20} /> 24 signature designs
        </span>
        <span>
          <Truck size={20} /> South African storefront
        </span>
        <span>
          <ShieldCheck size={20} />{" "}
          {checkout?.liveCheckout ? "Secure checkout via Paystack" : "Online ordering not yet open"}
        </span>
      </div>
      <footer>
        <div className="footer-top">
          <Link href="/" className="footer-logo">
            RE<span>ENTERTAINMENT</span>
          </Link>
          <div className="footer-tagline">
            Quiet luxury.
            <br />
            Crafted for culture.
          </div>
          <div>
            <span className="eyebrow">EXPLORE</span>
            <Link href="/clothes">All clothes</Link>
            <Link href="/collection">The collection</Link>
            <Link href="/about">Our story</Link>
          </div>
          <div>
            <span className="eyebrow">ACCOUNTS</span>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/checkout">Your orders</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} RE ENTERTAINMENT</span>
          <span>
            {checkout?.liveCheckout
              ? "Owner delivery across South Africa"
              : "Catalogue only · Online orders not yet open"}
          </span>
          <span>AN IDENTITY. NOT A TREND.</span>
        </div>
      </footer>
      <AnimatePresence>
        {selected && (
          <ProductModal
            p={products.find((p) => p.id === selected.id) ?? selected}
            onClose={() => setSelected(null)}
            reduce={!!reduce}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {menu && (
          <motion.dialog
            open
            aria-modal="true"
            aria-label="Navigation"
            className="mobile-navigation"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <button aria-label="Close menu" onClick={() => setMenu(false)}>
              <X />
            </button>
            <span className="eyebrow">RE ENTERTAINMENT</span>
            {nav.map(([name, url]) => (
              <Link href={url} key={url} onClick={() => setMenu(false)}>
                {name}
                <ArrowUpRight />
              </Link>
            ))}
          </motion.dialog>
        )}
      </AnimatePresence>
    </div>
  );
}
function ProductCard({
  p,
  index,
  onOpen,
  reduce,
}: {
  p: Product;
  index: number;
  onOpen: (p: Product) => void;
  reduce: boolean;
}) {
  const [back, setBack] = useState(false);
  return (
    <motion.article
      className="product-card"
      initial={{ opacity: 0, y: reduce ? 0 : 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: (index % 4) * 0.08, duration: 0.6 }}
    >
      <button
        className="product-visual"
        onClick={() => onOpen(p)}
        onMouseEnter={() => setBack(true)}
        onMouseLeave={() => setBack(false)}
        aria-label={`View ${p.color} ${p.name}`}
      >
        <span className="product-badge">
          {[3, 9, 19].includes(p.id) ? "SIGNATURE" : "THE ESSENTIALS"}
        </span>
        <img
          className={back ? "hidden-view" : ""}
          src={p.images[0]}
          alt={`${p.color} ${p.name} front`}
          loading="lazy"
        />
        <img
          className={!back ? "hidden-view" : ""}
          src={p.images[1] || p.images[0]}
          alt={`${p.color} ${p.name} alternate view`}
          loading="lazy"
        />
        <span className="quick-add">
          <Plus size={19} />
        </span>
        <span className="visual-colour">
          {p.color.toUpperCase()} / 0{p.id}
        </span>
      </button>
      <div className="product-info">
        <button onClick={() => onOpen(p)}>{p.name}</button>
        {p.saved && <span>{priceFormatter.format(p.price)}</span>}
      </div>
      <div className="product-meta">
        <span>
          <i style={{ background: colorHex[p.color] }} />
          {p.color} <span className="meta-divider">/</span> {p.category}
        </span>
      </div>
    </motion.article>
  );
}
function ProductModal({
  p,
  onClose,
  reduce,
}: {
  p: Product;
  onClose: () => void;
  reduce: boolean;
}) {
  const { data: config } = useQuery(checkoutConfig);
  const canBuy = config?.mode && p.confirmed && p.stock > 0;
  const [view, setView] = useState(0);
  const start = useRef(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    buttonRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const focusables = Array.from(
        document.querySelectorAll<HTMLElement>(".product-modal button, .product-modal a"),
      );
      const first = focusables[0],
        last = focusables.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <motion.div
        className="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.dialog
        open
        aria-modal="true"
        aria-labelledby="product-title"
        className="product-modal"
        initial={{ opacity: 0, y: reduce ? 0 : 40, scale: reduce ? 1 : 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20 }}
      >
        <button
          ref={buttonRef}
          className="modal-close"
          aria-label="Close product"
          onClick={onClose}
        >
          <X size={22} />
        </button>
        <div
          className="product-gallery"
          onTouchStart={(e) => {
            start.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (Math.abs(start.current - e.changedTouches[0].clientX) > 40)
              setView((v) => (v + 1) % p.images.length);
          }}
        >
          <span className="eyebrow">THE SIGNATURE COLLECTION</span>
          <AnimatePresence mode="wait">
            <motion.img
              key={view}
              src={p.images[view]}
              alt={`${p.color} ${p.name}, ${view === 0 ? "front" : "alternate"} view`}
              initial={{ opacity: 0, x: reduce ? 0 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduce ? 0 : -20 }}
              transition={{ duration: 0.25 }}
            />
          </AnimatePresence>
          <div className="gallery-controls">
            <button
              aria-label="Previous product image"
              onClick={() => setView((v) => (v - 1 + p.images.length) % p.images.length)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              {view === 0 ? "FRONT VIEW" : "ALTERNATE VIEW"}{" "}
              <span className="gallery-dots">
                {p.images.map((_, n) => (
                  <button
                    aria-label={`Show ${n === 0 ? "front" : "alternate"} view`}
                    className={n === view ? "current" : ""}
                    key={n}
                    onClick={() => setView(n)}
                  />
                ))}
              </span>
            </span>
            <button
              aria-label="Next product image"
              onClick={() => setView((v) => (v + 1) % p.images.length)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="product-details">
          <span className="eyebrow">
            {p.category.toUpperCase()} / {p.color.toUpperCase()}
          </span>
          <h2 id="product-title">{p.name}</h2>
          {p.saved && <div className="detail-price">{priceFormatter.format(p.price)}</div>}
          <p>
            A signature RE piece in {p.color.toLowerCase()}. An everyday silhouette, finished with
            an identity that’s unmistakably yours.
          </p>
          <div className="colour-detail">
            <span className="eyebrow">COLOUR</span>
            <i style={{ background: colorHex[p.color] }} />
            {p.color}
          </div>
          <div className="product-disclosure">
            <ShieldCheck size={16} />
            {canBuy ? (
              <Link href={`/checkout?item=${p.id}`}>
                {config?.liveCheckout ? "Buy now" : "Try test checkout"}
              </Link>
            ) : (
              <span>
                {!config?.mode
                  ? "Online ordering is not yet open."
                  : !p.confirmed
                    ? "This item is not available for checkout."
                    : "Out of stock."}
              </span>
            )}
          </div>
          <a
            href={p.catalogue}
            target="_blank"
            rel="noreferrer"
            className="text-link catalogue-link"
          >
            View original catalogue image <ArrowUpRight size={15} />
          </a>
        </div>
      </motion.dialog>
    </>
  );
}
