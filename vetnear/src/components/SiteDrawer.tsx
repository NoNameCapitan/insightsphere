"use client";

// The site menu (1.61): a panel that slides in from the left. It is a native
// modal <dialog>, so the page behind it is inert for keyboards and screen
// readers, Esc closes it, and focus returns to the menu button. It also closes
// on the backdrop, on a swipe to the left, and when a link inside is followed.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useSession } from "@/lib/auth/client";
import { KYIV } from "@/lib/cities";
import { useSelectedCity } from "@/lib/cities/selection";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { URGENT_TRANSITION } from "@/lib/motion";
import { AtlasGlyph, type GlyphName } from "@/components/icons/AtlasGlyphs";
import { BrandMark, Wordmark } from "@/components/brand/Brand";
import styles from "./SiteDrawer.module.css";

// 1.68: everything in one look. The services are tiles with the same icons as the map's pins,
// the rest two short columns, the papers a small row at the bottom.
const SERVICES: { href: string; label: string; glyph: GlyphName }[] = [
  { href: "/nearby?category=veterinary_clinic", label: "Клініки", glyph: "clinic" },
  { href: "/nearby?category=vet_pharmacy", label: "Аптеки", glyph: "pharmacy" },
  { href: "/nearby?category=pet_store", label: "Зоомагазини", glyph: "store" },
  { href: "/nearby?category=grooming", label: "Грумінг", glyph: "grooming" },
  { href: "/nearby?category=pet_boarding", label: "Перетримка", glyph: "boarding" },
  { href: "/nearby?category=shelter", label: "Притулки", glyph: "shelter" },
];
const LINKS: { href: string; label: string }[] = [
  { href: "/map", label: "Мапа" },
  { href: "/nearby", label: "Усі заклади" },
  { href: "/saved", label: "Збережені" },
  { href: "/my-pets", label: "Мої тварини" },
  { href: "/help", label: "Підбір допомоги" },
  { href: "/offline", label: "Без мережі" },
  { href: "/lost-found", label: "Загублені" },
  { href: "/care", label: "Догляд" },
  { href: "/care/adoption", label: "З притулку" },
  { href: "/kyiv-updates", label: "Новини Києва" },
];
const ABOUT: { href: string; label: string }[] = [
  { href: "/#how-we-check", label: "Як перевіряємо" },
  { href: "/add-place", label: "Додати заклад" },
  { href: "/for-partners", label: "Партнерам" },
  { href: "/privacy", label: "Конфіденційність" },
];

const CLOSE_MS = 260;

export function SiteDrawer() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; t: number; horizontal: boolean | null } | null>(null);
  const closing = useRef(0);
  /** «Назад» on a phone closes the menu, not the page (1.72): the open menu holds one history entry. */
  const entry = useRef(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "/";
  const [city] = useSelectedCity();
  const session = useSession();

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open || closing.current) return;
    // Let the panel slide out before the dialog leaves the top layer.
    dialog.dataset.state = "closing";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    closing.current = window.setTimeout(() => {
      closing.current = 0;
      dialog.close();
    }, reduced ? 0 : CLOSE_MS);
  }, []);

  const show = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    window.clearTimeout(closing.current);
    closing.current = 0;
    dialog.dataset.state = "opening";
    dialog.showModal();
    setOpen(true);
    window.history.pushState({ vetnirMenu: true }, "");
    entry.current = true;
    // Next frame: the panel starts off-screen, then slides in.
    requestAnimationFrame(() => requestAnimationFrame(() => { dialog.dataset.state = "open"; }));
  }, []);

  // A link inside was followed: the new page is there, the menu goes.
  useEffect(() => { close(); }, [pathname, close]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      setOpen(false);
      delete dialog.dataset.state;
      if (panelRef.current) panelRef.current.style.transform = "";
      dialog.style.removeProperty("--drawer-shade");
      buttonRef.current?.focus({ preventScroll: true });
      // Closed by hand: take our entry back out, so the next «Назад» leaves the page as usual.
      if (entry.current) { entry.current = false; window.history.back(); }
    };
    // «Назад» already took the entry out.
    const onPop = () => { if (dialog.open) { entry.current = false; close(); } };
    // Esc: slide out like every other way of closing.
    const onCancel = (e: Event) => { e.preventDefault(); close(); };
    dialog.addEventListener("close", onClose);
    dialog.addEventListener("cancel", onCancel);
    window.addEventListener("popstate", onPop);
    return () => { window.removeEventListener("popstate", onPop); dialog.removeEventListener("close", onClose); dialog.removeEventListener("cancel", onCancel); };
  }, [close]);

  // Swipe left to close: the panel follows the finger, then slides out or back.
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, t: performance.now(), horizontal: null };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current, panel = panelRef.current;
    if (!d || d.id !== e.pointerId || !panel) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.horizontal === null && Math.hypot(dx, dy) > 8) d.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
    if (!d.horizontal) return;
    d.dx = Math.min(0, dx);
    panel.style.transition = "none";
    panel.style.transform = `translateX(${d.dx}px)`;
    dialogRef.current?.style.setProperty("--drawer-shade", (Math.max(0, 1 + d.dx / panel.offsetWidth)).toFixed(3));
  };
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current, panel = panelRef.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || !panel || !d.horizontal) return;
    const speed = d.dx / Math.max(1, performance.now() - d.t);
    panel.style.transition = "";
    panel.style.transform = "";
    dialogRef.current?.style.removeProperty("--drawer-shade");
    if (d.dx < -panel.offsetWidth * 0.3 || speed < -0.5) close();
  };

  // The deepest section that holds this page: /care/adoption lights its own row, not «Догляд» as well.
  const current = LINKS.map((l) => l.href).filter((href) => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0];

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="site-drawer"
        onClick={show}
      >
        <span className={styles.burger} aria-hidden="true"><i /><i /><i /></span>
        <span className={styles.triggerLabel}>Меню</span>
      </button>

      <dialog ref={dialogRef} id="site-drawer" className={styles.drawer} aria-label="Меню">
        {/* The shade is ours, not ::backdrop: it fades with the swipe in every browser. */}
        <div className={styles.shade} onClick={close} aria-hidden="true" />
        <div
          ref={panelRef}
          className={styles.panel}
          onClickCapture={(e) => {
            // A followed link takes the menu's entry over (`replace`), so there is nothing to take back.
            if ((e.target as Element).closest("a") && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) entry.current = false;
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className={styles.top}>
            <Link replace href="/" aria-label="Ветнір — головна" className={styles.brand} translate="no" onClick={close}>
              <BrandMark size={30} />
              <Wordmark title="Ветнір" />
            </Link>
            <button type="button" className={styles.close} onClick={close} aria-label="Закрити меню">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <div className={styles.scroll}>
            <Link replace href={URGENT_RESULTS_HREF} className={styles.urgent} transitionTypes={URGENT_TRANSITION} onClick={close}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></svg>
              <span><strong>Терміново</strong><small>Кому дзвонити зараз</small></span>
            </Link>

            <nav aria-label="Послуги">
              <ul className={styles.services}>
                {SERVICES.map((item) => (
                  <li key={item.href}>
                    <Link replace href={item.href} onClick={close}><AtlasGlyph name={item.glyph} />{item.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>

            <Link replace href="/cities?next=/map" className={styles.city} onClick={close}>
              <span>Місто: <strong>{(city ?? KYIV).name}</strong></span>
              <span className={styles.cityChange}>Змінити</span>
            </Link>

            <nav aria-label="Розділи">
              <ul className={styles.links}>
                {LINKS.map((item) => (
                  <li key={item.href}>
                    <Link replace href={item.href} aria-current={current === item.href ? "page" : undefined} onClick={close}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <ul className={styles.bottom} aria-label="Про «Ветнір»">
            {session?.configured && (
              <li><Link replace href={session.user ? "/account" : "/auth"} onClick={close}>{session.user ? "Акаунт" : "Увійти"}</Link></li>
            )}
            {ABOUT.map((item) => <li key={item.href}><Link replace href={item.href} onClick={close}>{item.label}</Link></li>)}
          </ul>
        </div>
      </dialog>
    </>
  );
}
