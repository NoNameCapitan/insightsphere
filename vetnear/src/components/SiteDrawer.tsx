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
import { BrandMark, Wordmark } from "@/components/brand/Brand";
import styles from "./SiteDrawer.module.css";

type Item = { href: string; label: string; note?: string };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    // The chosen city's search, one service at a time.
    title: "Знайти поруч",
    items: [
      { href: "/nearby?category=veterinary_clinic", label: "Ветклініки" },
      { href: "/nearby?category=vet_pharmacy", label: "Ветаптеки" },
      { href: "/nearby?category=grooming", label: "Грумінг" },
      { href: "/nearby?category=pet_store", label: "Зоомагазини" },
      { href: "/saved", label: "Збережені місця" },
    ],
  },
  {
    title: "Коли біда",
    items: [
      { href: "/help", label: "Підбір допомоги", note: "кілька питань — і зрозуміло, куди" },
      { href: "/offline", label: "Телефони без мережі" },
      { href: "/lost-found", label: "Загублені й знайдені" },
      { href: "/kyiv-updates", label: "Актуальне в Києві" },
    ],
  },
  {
    title: "Мої тварини",
    items: [
      { href: "/my-pets", label: "Картки тварин", note: "медкартка, щеплення, контакти" },
      { href: "/care", label: "Догляд і вибір тварини" },
      { href: "/care/adoption", label: "Взяти з притулку" },
    ],
  },
  {
    title: "Про «Ветнір»",
    items: [
      { href: "/#how-we-check", label: "Як ми перевіряємо заклади" },
      { href: "/add-place", label: "Додати заклад" },
      { href: "/for-partners", label: "Партнерам" },
      { href: "/privacy", label: "Конфіденційність" },
    ],
  },
];

const CLOSE_MS = 260;

export function SiteDrawer() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; t: number; horizontal: boolean | null } | null>(null);
  const closing = useRef(0);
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
    };
    // Esc: slide out like every other way of closing.
    const onCancel = (e: Event) => { e.preventDefault(); close(); };
    dialog.addEventListener("close", onClose);
    dialog.addEventListener("cancel", onCancel);
    return () => { dialog.removeEventListener("close", onClose); dialog.removeEventListener("cancel", onCancel); };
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

  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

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
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className={styles.top}>
            <Link href="/" aria-label="Ветнір — головна" className={styles.brand} translate="no" onClick={close}>
              <BrandMark size={30} />
              <Wordmark title="Ветнір" />
            </Link>
            <button type="button" className={styles.close} onClick={close} aria-label="Закрити меню">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <div className={styles.scroll}>
            <Link href={URGENT_RESULTS_HREF} className={styles.urgent} transitionTypes={URGENT_TRANSITION} onClick={close}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></svg>
              <span><strong>Терміново</strong><small>Ветклініки, що відповіли вночі</small></span>
            </Link>

            <div className={styles.primary}>
              <Link href="/map" className={styles.primaryLink} aria-current={isCurrent("/map") ? "page" : undefined} onClick={close}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5 9 4l6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5Z" /><path d="M9 4v13.5M15 6.5V20" /></svg>
                <span><strong>Мапа закладів</strong><small>3D-мапа: місто, клініки, аптеки, грумінг</small></span>
              </Link>
              <Link href="/nearby" className={styles.primaryLink} aria-current={isCurrent("/nearby") ? "page" : undefined} onClick={close}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-5.6 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.4 6.5 11 6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></svg>
                <span><strong>Знайти поруч</strong><small>Список із відстанню й фільтрами</small></span>
              </Link>
            </div>

            <Link href="/cities?next=/map" className={styles.city} onClick={close}>
              <span className={styles.cityLabel}>Ваше місто</span>
              <span className={styles.cityName}>{(city ?? KYIV).name}</span>
              <span className={styles.cityChange}>Змінити</span>
            </Link>

            {GROUPS.map((group) => (
              <section key={group.title} className={styles.group} aria-label={group.title}>
                <h2 className={styles.groupTitle}>{group.title}</h2>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined} onClick={close}>
                        {item.label}
                        {item.note && <small>{item.note}</small>}
                      </Link>
                    </li>
                  ))}
                  {group.title === "Мої тварини" && session?.configured && (
                    <li>
                      <Link href={session.user ? "/account" : "/auth"} aria-current={isCurrent("/account") || isCurrent("/auth") ? "page" : undefined} onClick={close}>
                        {session.user ? "Акаунт" : "Увійти"}
                        <small>{session.user ? "доступ, синхронізація, план" : "щоб картки були на всіх пристроях"}</small>
                      </Link>
                    </li>
                  )}
                </ul>
              </section>
            ))}
          </div>

          <p className={styles.bottom}>Ветнір — довідник ветеринарної допомоги. Перевірені заклади позначено; решту телефонуйте перед виїздом.</p>
        </div>
      </dialog>
    </>
  );
}
