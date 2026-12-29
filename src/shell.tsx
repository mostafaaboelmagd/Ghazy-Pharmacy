import React, { useEffect, useRef, useState } from "react";
import { byId, useStore, type WaDraft } from "./lib/store";
import { money, priceOf, search, settings, STATUS } from "./lib/catalog";
import {
  AddButton,
  Field,
  Icon,
  Link,
  Modal,
  phoneOk,
  Pic,
  Price,
  StatusTag,
  uid,
  useForm,
} from "./ui";
import { reserveText, restockText } from "./lib/messages";

export type NavChild = [string, string, string, string]; // [route, slug/param, ar, en]

export type NavItem =
  | [string, string, string, string]
  | [string, string, string, string, NavChild[]];

export const CARE_ITEMS: NavChild[] = [
  ["category", "skin", "العناية بالبشرة", "Skincare"],
  ["category", "hair-care", "العناية بالشعر", "Hair care"],
  ["category", "body-care", "العناية بالجسم", "Body care"],
];

export const NAV: NavItem[] = [
  ["home", "", "الرئيسية", "Home"],
  ["shop", "", "كل المنتجات", "Shop all"],
  ["category", "care", "العناية", "Care", CARE_ITEMS],
  ["brands", "", "العلامات", "Brands"],
  ["offers", "", "العروض", "Offers"],
  ["finder", "", "مكتشف البشرة", "Skin finder"],
  ["prescription", "", "الروشتة", "Prescription"],
  ["contact", "", "تواصل معنا", "Contact"],
];

/* ---------- Brand & Top Bars ---------- */

const Logo = ({ light }: { light?: boolean }) => {
  const { t } = useStore();
  return (
    <Link
      to="home"
      className={`block w-fit flex-none leading-none ${light ? "text-ivory" : "text-olive"}`}
      aria-label={t("صيدلية غازي", "Ghazy Pharmacy")}
    >
      <span className="block text-[1.45rem] max-[380px]:text-[1.15rem] font-medium leading-tight">
        {t("صيدلية غازي", "Ghazy Pharmacy")}
      </span>
      <span className="mt-0.5 block text-[.8rem] leading-none opacity-80">
        {t("عناية بالبشرة وصحة", "Skin Care & Health")}
      </span>
    </Link>
  );
};

function Announce() {
  const { db, tx, t, lang, setLang } = useStore();
  const list = db.banners
    .filter((b) => b.kind === "announcement" && b.active)
    .sort((a, b) => a.sort - b.sort);
  const [i, set] = useState(0);

  useEffect(() => {
    if (list.length < 2) return;
    const id = setInterval(() => set((n) => n + 1), 5000);
    return () => clearInterval(id);
  }, [list.length]);

  return (
    <div className="bg-olive text-ivory">
      <div className="wrap flex min-h-11 items-center justify-between gap-4 text-sm">
        <p>{list.length ? tx(list[i % list.length].text) : ""}</p>
        <button
          type="button"
          lang={lang === "ar" ? "en" : "ar"}
          className="min-h-11 flex-none px-2 font-medium underline decoration-gold underline-offset-4"
          onClick={() => setLang(lang === "ar" ? "en" : "ar")}
        >
          {t("English", "العربية")}
        </button>
      </div>
    </div>
  );
}

/* ---------- Search ---------- */

export function SearchBox({
  onDone,
  auto,
}: {
  onDone?: () => void;
  auto?: boolean;
}) {
  const { db, t, tx, lang, go, setQuery, openWa } = useStore();
  const [q, set] = useState("");
  const [act, setAct] = useState(-1);
  const found = search(db, q);
  const top = found.slice(0, 5);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (auto) ref.current?.focus();
  }, [auto]);

  const all = () => {
    setQuery(q.trim());
    go("shop");
    onDone?.();
  };

  const open = (id: string) => {
    go("product", id);
    onDone?.();
  };

  return (
    <div className="relative">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          act >= 0 && top[act] ? open(top[act].id) : q.trim() && all();
        }}
        className="flex items-center gap-2 rounded-full border border-[#cfc7b8] bg-white ps-4 pe-1"
      >
        <Icon n="search" s={20} />
        <input
          ref={ref}
          id="site-search"
          type="search"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            setAct(-1);
          }}
          autoComplete="off"
          role="combobox"
          aria-expanded={!!q}
          aria-controls="search-results"
          aria-activedescendant={act >= 0 ? `sr-${act}` : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAct((a) => Math.min(a + 1, top.length - 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setAct((a) => Math.max(a - 1, -1));
            }
            if (e.key === "Escape") onDone?.();
          }}
          className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none"
          placeholder={t(
            "منتج أو علامة أو مكوّن",
            "Product, brand or ingredient",
          )}
          aria-label={t("بحث", "Search")}
        />
        <button className="btn small">{t("بحث", "Search")}</button>
      </form>

      {q.trim() && (
        <div
          id="search-results"
          role="listbox"
          aria-label={t("نتائج البحث", "Search results")}
          className="mt-3"
        >
          {top.map((p, i) => {
            const c = priceOf(db, p);
            return (
              <button
                key={p.id}
                id={`sr-${i}`}
                role="option"
                aria-selected={act === i}
                type="button"
                onClick={() => open(p.id)}
                className={`flex w-full items-center gap-3 rounded-xl p-2 text-start ${
                  act === i ? "bg-beige" : ""
                }`}
              >
                <Pic
                  src={p.images[0]}
                  className="!h-16 !w-14 flex-none rounded-lg"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-snug">
                    {tx(p.name)}
                  </span>
                  <StatusTag s={p.status} />
                </span>
                <strong className="flex-none font-semibold text-olive">
                  <bdi>{money(c.now, lang)}</bdi>
                </strong>
              </button>
            );
          })}

          {top.length ? (
            <button
              type="button"
              className="btn line mt-3 w-full"
              onClick={all}
            >
              {t(
                `عرض كل النتائج (${found.length})`,
                `View all results (${found.length})`,
              )}
            </button>
          ) : (
            <div className="rounded-2xl bg-beige p-5">
              <p className="font-medium">
                {t(`لم نجد "${q}"`, `Nothing matches “${q}”`)}
              </p>
              <p className="mb-4 mt-1 text-soft">
                {t(
                  "جربي اسم المكوّن أو العلامة، أو اسألينا عنه.",
                  "Try an ingredient or brand name, or ask us about it.",
                )}
              </p>
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  onDone?.();
                  openWa({
                    title: { ar: "اسألي عن منتج", en: "Ask about a product" },
                    text: t(
                      `مرحبًا، أبحث عن: ${q}\nهل هو متوفر لديكم؟`,
                      `Hello, I’m looking for: ${q}\nDo you have it?`,
                    ),
                  });
                }}
              >
                <Icon n="chat" s={18} />
                {t("اسألي عبر واتساب", "Ask on WhatsApp")}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Header & Navigation Drawer ---------- */

export function Header() {
  const { t, sum, cart, wish, route, db, go } = useStore();
  const [menu, setMenu] = useState(false);
  const [find, setFind] = useState(false);
  const [careOpen, setCareOpen] = useState(false);
  const careBoxRef = useRef<HTMLDivElement>(null);
  const n = cart.reduce((s, l) => s + l.qty, 0);
  void sum;

  useEffect(() => {
    setMenu(false);
    setFind(false);
    setCareOpen(false);
  }, [route.page, route.slug]);

  useEffect(() => {
    if (!careOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        careBoxRef.current &&
        !careBoxRef.current.contains(e.target as Node)
      ) {
        setCareOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCareOpen(false);
    };
    document.addEventListener("click", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("click", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [careOpen]);

  const cur = (p: string, s: string) => route.page === p && route.slug === s;
  const careActive = CARE_ITEMS.some(([cp, cs]) => cur(cp, cs));
  const isItemActive = (p: string, s: string) => !careOpen && cur(p, s);

  const Badge = ({ v }: { v: number }) =>
    v ? (
      <span className="absolute end-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[.8rem] font-semibold leading-none text-ink">
        {v}
      </span>
    ) : null;

  return (
    <>
      <Announce />
      <header className="sticky top-0 z-30 border-b border-beige bg-ivory">
        <div className="wrap flex min-h-[72px] items-center gap-1 sm:gap-2">
          <button
            type="button"
            className="icon -ms-2 xl:!hidden"
            aria-label={t("القائمة", "Menu")}
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Icon n="menu" />
          </button>
          <Logo />

          <nav
            aria-label={t("التنقل الرئيسي", "Main navigation")}
            className="mx-auto hidden items-center gap-0.5 xl:flex"
          >
            <Link
              to="home"
              slug=""
              aria-current={cur("home", "") ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-2.5 py-2 text-[.95rem] ${
                isItemActive("home", "")
                  ? "bg-beige font-medium text-olive"
                  : ""
              }`}
            >
              {t("الرئيسية", "Home")}
            </Link>

            <Link
              to="shop"
              slug=""
              aria-current={cur("shop", "") ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-2.5 py-2 text-[.95rem] ${
                isItemActive("shop", "")
                  ? "bg-beige font-medium text-olive"
                  : ""
              }`}
            >
              {t("كل المنتجات", "Shop all")}
            </Link>

            <div ref={careBoxRef} className="relative">
              <button
                type="button"
                aria-expanded={careOpen}
                aria-haspopup="menu"
                onClick={(e) => {
                  e.stopPropagation();
                  setCareOpen((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-2 text-[.95rem] ${
                  careOpen || careActive
                    ? "bg-beige font-medium text-olive"
                    : ""
                }`}
              >
                <span>{t("العناية", "Care")}</span>
                <span
                  className={`transition-transform duration-150 ${careOpen ? "rotate-180" : ""}`}
                >
                  <Icon n="down" s={15} />
                </span>
              </button>

              {careOpen && (
                <div
                  role="menu"
                  aria-label={t("أقسام العناية", "Care categories")}
                  className="absolute start-0 top-full z-50 mt-1.5 min-w-56 rounded-2xl border border-sand bg-ivory p-2 shadow-card"
                >
                  {CARE_ITEMS.map(([cp, cs, ca, ce]) => (
                    <button
                      key={cp + cs}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setCareOpen(false);
                        go(cp, cs);
                      }}
                      className={`flex min-h-11 w-full items-center rounded-xl px-3.5 py-2 text-start text-[.95rem] ${
                        cur(cp, cs) ? "bg-beige font-medium text-olive" : ""
                      }`}
                    >
                      {t(ca, ce)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {NAV.slice(3).map(([p, s, a, e]) => (
              <Link
                key={p + s}
                to={p}
                slug={s}
                aria-current={cur(p, s) ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-2.5 py-2 text-[.95rem] ${
                  isItemActive(p, s) ? "bg-beige font-medium text-olive" : ""
                }`}
              >
                {t(a, e)}
              </Link>
            ))}
          </nav>

          <div className="ms-auto flex items-center xl:ms-0">
            <button
              type="button"
              className="icon"
              aria-label={t("بحث", "Search")}
              aria-expanded={find}
              onClick={() => setFind(!find)}
            >
              <Icon n={find ? "close" : "search"} />
            </button>
            <Link
              to="wishlist"
              className="icon"
              aria-label={t(
                `المفضلة (${wish.length})`,
                `Wishlist (${wish.length})`,
              )}
            >
              <Icon n="heart" />
              <Badge v={wish.length} />
            </Link>
            <Link
              to="cart"
              className="icon"
              aria-label={t(`السلة (${n})`, `Cart (${n})`)}
            >
              <Icon n="bag" />
              <Badge v={n} />
            </Link>
          </div>
        </div>

        {find && (
          <div className="absolute inset-x-0 top-full max-h-[75dvh] overflow-y-auto border-t border-beige bg-ivory shadow-card">
            <div className="mx-auto max-w-2xl p-4 pb-6">
              <SearchBox auto onDone={() => setFind(false)} />
            </div>
          </div>
        )}
      </header>

      {menu && <Drawer onClose={() => setMenu(false)} />}
    </>
  );
}

function Drawer({ onClose }: { onClose: () => void }) {
  const { t, lang, setLang, go } = useStore();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current!.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const more: [string, string, string][] = [
    ["routines", "الروتينات", "Routine builder"],
    ["journal", "مجلة الجمال", "Beauty journal"],
    ["ask", "اسألي الصيدلي", "Ask the pharmacist"],
  ];

  return (
    <dialog
      ref={ref}
      aria-label={t("القائمة", "Menu")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="!m-0 !ms-0 !me-auto h-dvh w-[min(88vw,360px)] bg-ivory"
    >
      <div className="flex h-full flex-col overflow-y-auto p-5">
        <div className="mb-3 flex items-center justify-between">
          <Logo />
          <button
            type="button"
            className="icon"
            aria-label={t("إغلاق", "Close")}
            onClick={onClose}
          >
            <Icon n="close" />
          </button>
        </div>

        <nav className="grid">
          {NAV.map((item) => {
            const [p, s, a, e, children] = item;
            if (children?.length) {
              return (
                <div key={p + s} className="border-b border-beige py-2">
                  <div className="display flex min-h-10 items-center text-xl text-olive">
                    {t(a, e)}
                  </div>
                  <div className="grid ps-3">
                    {children.map(([cp, cs, ca, ce]) => (
                      <button
                        key={cp + cs}
                        type="button"
                        onClick={() => {
                          onClose();
                          go(cp, cs);
                        }}
                        className="flex min-h-10 items-center text-start text-soft"
                      >
                        {t(ca, ce)}
                      </button>
                    ))}
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={p + s}
                to={p}
                slug={s}
                onClick={onClose}
                className="display flex min-h-12 items-center border-b border-beige text-xl text-olive"
              >
                {t(a, e)}
              </Link>
            );
          })}
        </nav>

        <nav className="mt-4 grid">
          {more.map(([p, a, e]) => (
            <Link
              key={p}
              to={p}
              onClick={onClose}
              className="flex min-h-11 items-center"
            >
              {t(a, e)}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          className="btn line mt-5"
          onClick={() => setLang(lang === "ar" ? "en" : "ar")}
        >
          {t("Switch to English", "التحويل إلى العربية")}
        </button>
      </div>
    </dialog>
  );
}

/* ---------- Footer Social & Contact Icons ---------- */

type SocialKind = "instagram" | "facebook" | "tiktok";

function WhatsAppIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

function SocialIcon({ kind }: { kind: SocialKind }) {
  if (kind === "instagram") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (kind === "facebook") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 8h3V4h-3a4 4 0 0 0-4 4v3H8v4h3v5h4v-5h3l1-4h-4V8a1 1 0 0 1 1-1Z" />
      </svg>
    );
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 4v10a4 4 0 1 1-4-4" />
      <path d="M15 4c1 2.2 2.8 3.6 5 4" />
    </svg>
  );
}

/* ---------- Footer ---------- */

export function Footer() {
  const { t, tx, db, openWa, setQuick } = useStore();
  const s = settings(db);

  const cols: [string, [string, string, string][]][] = [
    [
      t("المتجر", "Shop"),
      [
        ["shop", "كل المنتجات", "Shop all"],
        ["brands", "العلامات", "Brands"],
        ["offers", "العروض والمجموعات", "Offers and bundles"],
        ["finder", "مكتشف البشرة", "Skin finder"],
        ["routines", "الروتينات", "Routine builder"],
        ["journal", "مجلة الجمال", "Beauty journal"],
      ],
    ],
    [
      t("المساعدة", "Help"),
      [
        ["about", "من نحن", "About us"],
        ["contact", "تواصل معنا", "Contact"],
        ["faq", "أسئلة شائعة", "Frequently asked questions"],
        ["delivery", "معلومات التوصيل", "Delivery information"],
        ["returns", "سياسة الإرجاع", "Returns policy"],
        ["privacy", "سياسة الخصوصية", "Privacy policy"],
        ["terms", "الشروط والأحكام", "Terms and conditions"],
      ],
    ],
  ];

  const socials: { kind: SocialKind; label: string; url: string }[] = [
    { kind: "instagram", label: "Instagram", url: s.instagram },
    { kind: "facebook", label: "Facebook", url: s.facebook },
  ];

  void setQuick;

  return (
    <footer className="bg-olive text-ivory">
      <div className="wrap grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-sm text-mist">
            {t(
              "عناية بالبشرة والجمال مع صيدلي يمكنك سؤاله.",
              "Skincare and beauty, with a pharmacist you can ask.",
            )}
          </p>
          <p className="mt-4 leading-relaxed text-mist">
            {[tx(s.address), s.phone, tx(s.hours)].filter(Boolean).map((x) => (
              <span key={x} className="block">
                <bdi>{x}</bdi>
              </span>
            ))}
          </p>

          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              aria-label={t("واتساب", "WhatsApp")}
              title={t("واتساب", "WhatsApp")}
              onClick={() =>
                openWa({
                  title: {
                    ar: "تواصل عبر واتساب",
                    en: "Message us on WhatsApp",
                  },
                  text: t("مرحبًا، لدي سؤال.", "Hello, I have a question."),
                })
              }
              className="grid h-11 w-11 place-items-center rounded-full border border-white/25 text-ivory transition-colors hover:border-ivory hover:bg-white/10"
            >
              <WhatsAppIcon />
            </button>

            {socials.map(({ kind, label, url }) => {
              const validUrl = /^https:\/\//.test(url);
              return validUrl ? (
                <a
                  key={kind}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="grid h-11 w-11 place-items-center rounded-full border border-white/25 text-ivory transition-colors hover:border-ivory hover:bg-white/10"
                >
                  <SocialIcon kind={kind} />
                </a>
              ) : (
                <span
                  key={kind}
                  aria-label={label}
                  title={label}
                  className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-mist opacity-75"
                >
                  <SocialIcon kind={kind} />
                </span>
              );
            })}
          </div>
        </div>

        {cols.map(([h, links]) => (
          <nav key={h} aria-label={h}>
            <h3 className="mb-3 !text-ivory">{h}</h3>
            {links.map(([p, a, e]) => (
              <Link
                key={p}
                to={p}
                className="flex min-h-10 items-center text-mist transition-colors hover:text-ivory hover:underline"
              >
                {t(a, e)}
              </Link>
            ))}
          </nav>
        ))}
      </div>

      <div className="border-t border-white/15">
        <div className="wrap flex items-center justify-center py-4 text-center text-sm text-mist">
          <p className="text-mist/90">
            {t(
              "© 2026 صيدلية غازي — جميع الحقوق محفوظة",
              "© 2026 Ghazy Pharmacy. All rights reserved.",
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Dialogs ---------- */

/** Shows an editable message preview with quick presets, then hands over to WhatsApp. */
export function WaDialog({ d }: { d: WaDraft }) {
  const { t, tx, db, openWa, say } = useStore();
  const num = settings(db).whatsapp.replace(/\D/g, "");
  const [msg, setMsg] = useState(d.text);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMsg(d.text);
    setCopied(false);
  }, [d.text]);

  const url = `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  const canShare =
    !!d.file &&
    typeof navigator !== "undefined" &&
    !!navigator.canShare?.({ files: [d.file] });

  const presets: { label: string; value: string }[] = [
    {
      label: t("استشارة صيدلي", "Pharmacist advice"),
      value: t(
        "مرحبًا، أحتاج استشارة صيدلي بخصوص روتين مناسب لبشرتي.",
        "Hello, I would like pharmacist advice on a routine suited for my skin.",
      ),
    },
    {
      label: t("سؤال عن توفر منتج", "Product availability"),
      value: t(
        "مرحبًا، هل المنتج متوفر حاليًا وما مدة التوصيل؟",
        "Hello, is this product currently in stock and what is the delivery time?",
      ),
    },
    {
      label: t("استفسار عام", "General inquiry"),
      value: t(
        "مرحبًا، لدي سؤال بخصوص المنتجات والعروض.",
        "Hello, I have a question about products and offers.",
      ),
    },
  ];

  const handleCopy = () => {
    navigator.clipboard.writeText(msg).then(
      () => {
        setCopied(true);
        say(t("نُسخت الرسالة", "Message copied"));
        setTimeout(() => setCopied(false), 1800);
      },
      () =>
        say(
          t(
            "تعذر النسخ. حددي النص وانسخيه.",
            "Couldn’t copy. Select the text instead.",
          ),
        ),
    );
  };

  return (
    <Modal title={tx(d.title)} onClose={() => openWa(null)}>
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-sand/80 bg-ivory px-3.5 py-2.5">
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-olive text-ivory">
          <WhatsAppIcon />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-olive">
            {t("صيدلية غازي", "Ghazy Pharmacy")}
          </p>
          <p className="text-xs text-soft">
            {d.note
              ? tx(d.note)
              : t(
                  "يمكنك تعديل نص الرسالة قبل فتح واتساب.",
                  "You can edit the message before opening WhatsApp.",
                )}
          </p>
        </div>
      </div>

      <div
        className="mb-3 flex flex-wrap gap-1.5"
        role="group"
        aria-label={t("رسائل جاهزة", "Quick templates")}
      >
        {presets.map((item) => {
          const active = msg.trim() === item.value.trim();
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setMsg(item.value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-olive bg-olive text-ivory"
                  : "border-sand bg-white text-olive hover:border-olive hover:bg-beige"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="relative rounded-2xl rounded-ss-sm border border-sand/90 bg-mist/70 p-1">
        <textarea
          rows={4}
          dir="auto"
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          aria-label={t("نص رسالة واتساب", "WhatsApp message text")}
          className="max-h-[42vh] w-full resize-y rounded-xl bg-transparent px-3.5 py-2.5 font-body text-[.97rem] leading-relaxed text-ink focus:bg-white/70 focus:outline-none"
        />
      </div>

      {!num && (
        <p className="mt-3 rounded-xl bg-beige/70 px-3.5 py-2.5 text-xs leading-relaxed text-soft">
          {t(
            "لم يُضف رقم الصيدلية بعد، لذلك سيطلب منك واتساب اختيار جهة الاتصال. أضيفيه من لوحة الإدارة، بيانات المتجر.",
            "No pharmacy number is set yet, so WhatsApp will ask you to choose a contact. Add it in Store admin, Store details.",
          )}
        </p>
      )}

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {canShare && (
          <button
            type="button"
            className="btn sm:col-span-2"
            onClick={() =>
              navigator.share({ files: [d.file!], text: msg }).catch(() => {})
            }
          >
            <Icon n="upload" s={18} />
            {t("مشاركة الصورة والرسالة", "Share image and message")}
          </button>
        )}

        <a
          className={`btn flex items-center justify-center gap-2 ${canShare ? "line" : ""}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsAppIcon />
          <span>{t("فتح واتساب", "Open WhatsApp")}</span>
        </a>

        <button
          type="button"
          className="btn line flex items-center justify-center gap-2"
          onClick={handleCopy}
        >
          <span>
            {copied
              ? t("تم النسخ ✓", "Copied ✓")
              : t("نسخ الرسالة", "Copy message")}
          </span>
        </button>
      </div>
    </Modal>
  );
}

export function QuickView({ id }: { id: string }) {
  const { db, t, tx, setQuick, openWa, link } = useStore();
  const p = byId(db.products, id);
  if (!p) return null;

  return (
    <Modal wide title={tx(p.name)} onClose={() => setQuick("")}>
      <div className="grid gap-6 sm:grid-cols-[2fr_3fr]">
        <Pic
          src={p.images[0]}
          alt={tx(p.name)}
          eager
          className="max-h-72 rounded-2xl sm:max-h-none"
        />
        <div className="grid content-start gap-3">
          <p className="text-soft">
            {byId(db.brands, p.brand)?.name}, <bdi>{p.size}</bdi>
          </p>
          <Price big {...priceOf(db, p)} />
          <StatusTag s={p.status} />
          <p>{tx(p.short)}</p>
          <Lines2 v={tx(p.benefits)} />
          <div className="mt-2 grid gap-2.5">
            <AddButton p={p} />
            <button
              type="button"
              className="btn line"
              onClick={() => {
                setQuick("");
                openWa({
                  title: { ar: "حجز عبر واتساب", en: "Reserve on WhatsApp" },
                  text: reserveText(t, tx(p.name), 1, link("product", p.id)),
                });
              }}
            >
              {t("احجزي عبر واتساب", "Reserve via WhatsApp")}
            </button>
            <Link
              to="product"
              slug={p.id}
              onClick={() => setQuick("")}
              className="txt py-2 text-center"
            >
              {t("كل تفاصيل المنتج", "Full product details")}
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
}

const Lines2 = ({ v }: { v: string }) => (
  <ul className="lines text-soft">
    {v.split("\n").map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

export function NotifyDialog({ id }: { id: string }) {
  const { db, t, tx, setQuick, submit, say, openWa, link } = useStore();
  const p = byId(db.products, id);
  const f = useForm({ name: "", phone: "" });
  if (!p) return null;

  return (
    <Modal
      title={t("أعلميني عند توفره", "Tell me when it’s back")}
      onClose={() => setQuick("")}
    >
      <p className="mb-4 text-soft">
        {tx(p.name)}: {tx(STATUS[p.status])}
      </p>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!phoneOk(f.v.phone)) {
            return f.setErr({
              phone: t(
                "اكتبي رقمًا صحيحًا، مثل 010 1234 5678",
                "Enter a valid number, such as 010 1234 5678",
              ),
            });
          }
          if (
            await submit("messages", {
              id: uid(),
              topic: "restock",
              name: f.v.name.trim(),
              phone: f.v.phone.trim(),
              text: t(
                "أرجو إعلامي عند توفر المنتج",
                "Please tell me when this is back",
              ),
              product: p.id,
              created: new Date().toISOString(),
              done: false,
            })
          ) {
            say(t("سُجل طلبك", "Request saved"));
            setQuick("");
          }
        }}
      >
        <Field label={t("الاسم (اختياري)", "Name (optional)")}>
          <input id="n-name" autoComplete="name" {...f.bind("name")} />
        </Field>
        <Field label={t("رقم الهاتف", "Phone number")} error={f.err.phone}>
          <input
            id="n-phone"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            {...f.bind("phone")}
          />
        </Field>
        <button className="btn">{t("سجلي الطلب", "Save request")}</button>
        <button
          type="button"
          className="btn line"
          onClick={() => {
            setQuick("");
            openWa({
              title: { ar: "اسألي عبر واتساب", en: "Ask on WhatsApp" },
              text: restockText(t, tx(p.name), link("product", p.id)),
            });
          }}
        >
          {t("أو اسألي عبر واتساب", "Or ask on WhatsApp")}
        </button>
      </form>
    </Modal>
  );
}
