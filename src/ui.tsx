import React, { useEffect, useRef, useState } from "react";
import type { Product, Status, T } from "./types";
import { asset, byId, href, useStore } from "./lib/store";
import { settings,  money, priceOf, STATUS } from "./lib/catalog";

const PATHS: Record<string, string> = {
  search: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm5 12 4.5 4.5",
  user: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5",
  heart:
    "M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20Z",
  bag: "M5 8h14l1 12H4L5 8Zm4 0V7a3 3 0 0 1 6 0v1",
  menu: "M4 7h16M4 12h16M4 17h10",
  close: "M6 6l12 12M18 6 6 18",
  eye: "M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Zm9.5-2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
  chevron: "m9 5 7 7-7 7",
  down: "m5 9 7 7 7-7",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M5 7h14M10 7V4.5h4V7m-7.5 0 1 13h9l1-13",
  check: "m5 12.5 4.5 4.5L19 7.5",
  filter: "M4 7h16M7 12h10M10 17h4",
  edit: "M4 20l1-4L16 5l3 3L8 19l-4 1Z",
  upload: "M12 16V5m-4 4 4-4 4 4M5 19h14",
  pin: "M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11Zm0-13.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
  star: "m12 4 2.5 5.2 5.7.7-4.2 3.9 1.1 5.7L12 16.7 6.9 19.5 8 13.8 3.8 9.9l5.7-.7L12 4Z",
  store: "M4 10V20h16V10M3 10l2-6h14l2 6H3Zm7 10v-6h4v6",
  chat: "M4 20l1.3-4A8 8 0 1 1 8.5 19L4 20Zm5-9h6m-6 3h4",
};

const DOT: Record<Status, string> = {
  available: "bg-[#4f7a4a]",
  request: "bg-gold",
  unavailable: "bg-[#a9a59b]",
};

/* ---------- Primitives ---------- */

export const Icon = ({
  n,
  s = 22,
  fill,
}: {
  n: string;
  s?: number;
  fill?: boolean;
}) => (
  <svg
    width={s}
    height={s}
    viewBox="0 0 24 24"
    fill={fill ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`transition-transform duration-200 ${n === "chevron" ? "flip" : ""}`}
  >
    <path d={PATHS[n]} />
  </svg>
);

export function Link({
  to,
  slug = "",
  children,
  onClick,
  ...rest
}: {
  to: string;
  slug?: string;
  children: React.ReactNode;
  onClick?: () => void;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "onClick">) {
  const { go } = useStore();
  return (
    <a
      href={href(to, slug)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onClick?.();
        go(to, slug);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

export const Pic = ({
  src,
  alt = "",
  className = "",
  eager,
}: {
  src: string;
  alt?: string;
  className?: string;
  eager?: boolean;
}) =>
  src ? (
    <img
      src={asset(src)}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={`pic ${className}`}
    />
  ) : (
    <span className={`pic grid place-items-center text-sage ${className}`}>
      <Icon n="bag" s={34} />
    </span>
  );

export function StatusTag({ s }: { s: Status }) {
  const { tx } = useStore();
  return (
    <span className="inline-flex items-center gap-2 text-sm text-soft">
      <i
        className={`h-2 w-2 flex-none rounded-full transition-transform duration-300 ${DOT[s]}`}
      />
      {tx(STATUS[s])}
    </span>
  );
}

export function Price({
  now,
  was,
  pct,
  big,
}: {
  now: number;
  was: number;
  pct: number;
  big?: boolean;
}) {
  const { lang } = useStore();
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 text-olive">
      <strong className={`font-semibold ${big ? "text-2xl" : ""}`}>
        <bdi>{money(now, lang)}</bdi>
      </strong>
      {pct > 0 && (
        <>
          <s className="text-sm text-soft">
            <bdi>{money(was, lang)}</bdi>
          </s>
          <span className="text-sm font-medium text-bronze">
            <bdi>-{pct}%</bdi>
          </span>
        </>
      )}
    </span>
  );
}

export function Stars({ v }: { v: number }) {
  const { t } = useStore();
  return (
    <span
      role="img"
      className="inline-flex items-center gap-1 text-gold"
      aria-label={t(`${v} من 5`, `${v} out of 5`)}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="inline-flex transition-transform duration-200 hover:scale-125"
        >
          <Icon n="star" s={16} fill={v >= i - 0.4} />
        </span>
      ))}
    </span>
  );
}

export const Head = ({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
    <div>
      <h2>{title}</h2>
      {sub && <p className="mt-2 max-w-[60ch] text-soft">{sub}</p>}
    </div>
    {action}
  </div>
);

export const Lines = ({ v }: { v: string }) => (
  <ul className="lines">
    {v
      .split("\n")
      .filter(Boolean)
      .map((x) => (
        <li key={x}>{x}</li>
      ))}
  </ul>
);

/* ---------- Products ---------- */

export function AddButton({
  p,
  className = "",
  small,
}: {
  p: Product;
  className?: string;
  small?: boolean;
}) {
  const { t, add, setQuick } = useStore();
  return p.status === "unavailable" ? (
    <button
      type="button"
      className={`btn line ${small ? "small" : ""} ${className}`}
      onClick={() => setQuick(`notify:${p.id}`)}
    >
      {t("أعلميني عند توفره", "Notify me")}
    </button>
  ) : (
    <button
      type="button"
      className={`btn ${small ? "small" : ""} ${className}`}
      onClick={() => add(p.id)}
    >
      {t("أضيفي إلى السلة", "Add to cart")}
    </button>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const { db, t, tx, wish, toggleWish, setQuick } = useStore();
  const on = wish.includes(p.id);
  const c = priceOf(db, p);

  return (
    <article className="product-card group relative flex h-full min-w-0 flex-col rounded-2xl border border-sand/80 bg-[#ffffff]/85 p-2 transition-all duration-300 ease-out hover:-translate-y-1 hover:border-sand hover:bg-[#EBE3D5] hover:shadow-card">
      <div className="relative overflow-hidden rounded-2xl">
        <Link to="product" slug={p.id} tabIndex={-1} aria-hidden="true">
          <Pic
            src={p.images[0]}
            className="aspect-[5/6] transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>
        {p.is_new && (
          <span className="anim-fade-in absolute start-3 top-3 rounded-full bg-olive px-3 py-1 text-sm leading-tight text-white shadow-sm">
            {t("جديد", "New")}
          </span>
        )}
        <button
          type="button"
          className={`icon absolute end-2 top-2 !bg-ivory/90 transition-transform duration-200 active:scale-75 ${
            on ? "scale-105 text-bronze" : ""
          }`}
          aria-pressed={on}
          aria-label={
            on
              ? t("إزالة من المفضلة", "Remove from wishlist")
              : t("إضافة إلى المفضلة", "Add to wishlist")
          }
          onClick={() => toggleWish(p.id)}
        >
          <Icon n="heart" fill={on} />
        </button>
        <button
          type="button"
          className="icon absolute bottom-2 end-2 !bg-ivory/90 opacity-90 transition-all duration-200 group-hover:opacity-100"
          aria-label={t(
            `نظرة سريعة على ${p.name.ar}`,
            `Quick view: ${p.name.en}`,
          )}
          onClick={() => setQuick(p.id)}
        >
          <Icon n="eye" />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-2 pt-3 pb-1.5">
        <Link
          to="brand"
          slug={p.brand}
          className="text-sm text-soft transition-colors hover:text-olive hover:underline"
        >
          {byId(db.brands, p.brand)?.name}
        </Link>
        <h3 className="mt-0.5 !font-body !text-base !font-medium !leading-snug !text-ink">
          <Link
            to="product"
            slug={p.id}
            className="transition-colors hover:text-olive hover:underline"
          >
            {tx(p.name)}
          </Link>
        </h3>
        <p className="mb-2 mt-1 line-clamp-2 text-sm text-soft">
          {tx(p.short)}
        </p>
        <div className="mt-auto grid gap-2">
          <Price {...c} />
          <StatusTag s={p.status} />
          {p.review && (
            <span className="text-sm text-bronze">
              {t("يخضع لمراجعة الصيدلي", "Needs pharmacist review")}
            </span>
          )}
          <AddButton p={p} small className="mt-1 w-full" />
        </div>
      </div>
    </article>
  );
}

export const Grid = ({ items }: { items: Product[] }) => (
  <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
    {items.map((p) => (
      <ProductCard key={p.id} p={p} />
    ))}
  </div>
);

/* ---------- Layout & Overlays ---------- */

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { t } = useStore();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`anim-fade-up w-[calc(100%-24px)] rounded-3xl bg-ivory shadow-2xl ${
        wide ? "sm:w-[820px]" : "sm:w-[540px]"
      }`}
    >
      <div className="max-h-[calc(100dvh-32px)] overflow-y-auto p-5 sm:p-7">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="!text-2xl">{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label={t("إغلاق", "Close")}
            onClick={onClose}
          >
            <Icon n="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactElement<any>;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-medium">{label}</span>
      {React.cloneElement(children, {
        className: `field ${children.props.className ?? ""}`,
        "aria-invalid": error ? true : undefined,
      })}
      {hint && !error && (
        <span className="mt-1 block text-sm text-soft">{hint}</span>
      )}
      {error && (
        <span
          role="alert"
          className="anim-fade-in mt-1 block text-sm text-alert"
        >
          {error}
        </span>
      )}
    </label>
  );
}

export const Empty = ({
  title,
  text,
  top,
  children,
}: {
  title: string;
  text?: string;
  top?: boolean;
  children?: React.ReactNode;
}) => (
  <div className="anim-fade-up mx-auto max-w-lg rounded-3xl bg-beige px-6 py-14 text-center">
    {top ? (
      <h1 className="!text-2xl">{title}</h1>
    ) : (
      <h2 className="!text-2xl">{title}</h2>
    )}
    {text && <p className="mt-2 text-soft">{text}</p>}
    {children && (
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    )}
  </div>
);

export function Crumbs({ items }: { items: [string, string?, string?][] }) {
  const { t } = useStore();
  return (
    <nav
      aria-label={t("مسار الصفحة", "Breadcrumb")}
      className="mb-5 flex flex-wrap items-center gap-x-2 text-sm text-soft"
    >
      <Link
        to="home"
        className="py-2 transition-colors hover:text-olive hover:underline"
      >
        {t("الرئيسية", "Home")}
      </Link>
      {items.map(([label, to, slug]) => (
        <React.Fragment key={label}>
          <Icon n="chevron" s={12} />
          {to ? (
            <Link
              to={to}
              slug={slug}
              className="py-2 transition-colors hover:text-olive hover:underline"
            >
              {label}
            </Link>
          ) : (
            <span className="py-2 text-ink">{label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function Qty({
  v,
  max = 10,
  on,
}: {
  v: number;
  max?: number;
  on: (n: number) => void;
}) {
  const { t } = useStore();
  return (
    <div className="inline-flex items-center rounded-full border border-[#cfc7b8] bg-white transition-colors focus-within:border-olive">
      <button
        type="button"
        className="icon transition-transform active:scale-75"
        aria-label={t("إنقاص الكمية", "Decrease quantity")}
        onClick={() => on(v - 1)}
      >
        <Icon n="minus" s={16} />
      </button>
      <output className="min-w-6 text-center font-medium transition-transform duration-150">
        {v}
      </output>
      <button
        type="button"
        className="icon transition-transform active:scale-75 disabled:opacity-35"
        disabled={v >= max}
        aria-label={t("زيادة الكمية", "Increase quantity")}
        onClick={() => on(v + 1)}
      >
        <Icon n="plus" s={16} />
      </button>
    </div>
  );
}

export const DemoNote = () => {
  const { t, db } = useStore();
  return settings(db).demo ? (
    <p className="mt-8 text-sm text-soft">
      {t(
        "الأسعار والعروض والتوفر بيانات توضيحية، وليست أسعارًا مؤكدة أو قوائم رسمية من العلامات. الصور عبوات تخيلية.",
        "Prices, offers and availability are illustrative sample data, not verified prices or official brand listings. Images show made-up packaging.",
      )}
    </p>
  ) : null;
};

/* ---------- Forms & Helpers ---------- */

export const useForm = <X extends Record<string, string>>(init: X) => {
  const [v, set] = useState(init);
  const [err, setErr] = useState<Partial<Record<keyof X, string>>>({});

  return {
    v,
    set,
    err,
    setErr,
    bind: (k: keyof X) => ({
      value: v[k],
      onChange: (e: React.ChangeEvent<any>) => {
        set((o) => ({ ...o, [k]: e.target.value }));
        setErr((o) => ({ ...o, [k]: undefined }));
      },
    }),
  };
};

/** Egyptian mobile or landline, with or without the country code. */
export const phoneOk = (s: string) =>
  /^(\+?20|0)?1[0125]\d{8}$/.test(s.replace(/[\s()-]/g, "")) ||
  /^0\d{8,9}$/.test(s.replace(/[\s()-]/g, ""));

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

export type { T };
