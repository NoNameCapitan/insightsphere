"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LivingImg } from "./living/LivingImg";
import type { FlowParams } from "./living/livingPlate";
import styles from "./Readiness.module.css";

// The fur on the back of the paw streams up and to the right, as engraved.
const PAW_FLOW: FlowParams = { width: 770, height: 305, fur: { amp: 4.6, dir: [1, -0.45] } };
const SIZES = "(min-width: 780px) 340px, 165px";

/**
 * A hand and a paw meeting, slowly. Four layers cut along the engraving's own
 * ink (scripts/atlas-flow-masks.py): the hand, its palm drawn in where the paw
 * hid it; the paw's shadow on that palm; the paw, its fur alive; and the two
 * fingers that close round it. The hand reaches in with an open palm, the paw
 * comes down a beat later and settles into it, and its shadow gathers as it
 * lands. Then the pair breathes, and with a mouse the scene turns a little in
 * depth, the paw riding above the palm.
 * Server HTML is the waiting pose; without scripts or with reduced motion the
 * CSS shows them together.
 */
export function HandAndPaw() {
  const ref = useRef<HTMLDivElement>(null);
  const pawRef = useRef<HTMLSpanElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const [meet, setMeet] = useState<"waiting" | "met">("waiting");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      setMeet("met");
      return;
    }
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setMeet("met"); seen.disconnect(); }
    }, { threshold: 0.6, rootMargin: "0px 0px -18% 0px" });
    seen.observe(el);

    // Depth on a spring: the whole print turns towards the pointer; the paw
    // rides above the palm, its shadow a little less.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => seen.disconnect();
    const area = (el.closest("section") ?? el) as HTMLElement;
    const tilt = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    let frame = 0, last = 0;
    const apply = () => {
      el.style.transform = `perspective(720px) rotateX(${(-tilt.y * 5).toFixed(2)}deg) rotateY(${(tilt.x * 6).toFixed(2)}deg)`;
      if (pawRef.current) pawRef.current.style.translate = `${(tilt.x * 7).toFixed(2)}px ${(tilt.y * 5).toFixed(2)}px`;
      if (shadowRef.current) shadowRef.current.style.translate = `${(tilt.x * -1.5).toFixed(2)}px ${(tilt.y * -1).toFixed(2)}px`;
    };
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      tilt.vx += (60 * (tilt.tx - tilt.x) - 13 * tilt.vx) * dt; tilt.x += tilt.vx * dt;
      tilt.vy += (60 * (tilt.ty - tilt.y) - 13 * tilt.vy) * dt; tilt.y += tilt.vy * dt;
      apply();
      const moving = Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) + Math.abs(tilt.vx) + Math.abs(tilt.vy) > 0.002;
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const kick = () => { if (!frame) { last = 0; frame = requestAnimationFrame(step); } };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      tilt.tx = Math.max(-1, Math.min(1, (event.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
      tilt.ty = Math.max(-1, Math.min(1, (event.clientY - (r.top + r.height / 2)) / (r.height * 1.6)));
      kick();
    };
    const onLeave = () => { tilt.tx = 0; tilt.ty = 0; kick(); };
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerleave", onLeave);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={ref} className={styles.print} data-meet={meet} aria-hidden="true">
      <span className={styles.warmth} />
      <span className={styles.held}>
        <span className={`${styles.layer} ${styles.hand}`}>
          <Image src="/atlas/care-hands-hand.webp" width={770} height={305} sizes={SIZES} alt="" className={styles.art} unoptimized />
        </span>
        <span className={`${styles.layer} ${styles.hand}`}>
          <span ref={shadowRef} className={styles.layer}>
            <Image src="/atlas/care-hands-shadow.webp" width={770} height={305} sizes={SIZES} alt="" className={`${styles.art} ${styles.shadow}`} unoptimized />
          </span>
        </span>
        <span ref={pawRef} className={styles.layer}>
          <span className={`${styles.layer} ${styles.paw}`}>
            <LivingImg src="/atlas/care-hands-paw.webp" flow="/atlas/care-hands-flow.webp" params={PAW_FLOW} className={styles.art} />
          </span>
        </span>
        <span className={`${styles.layer} ${styles.hand}`}>
          <Image src="/atlas/care-hands-fingers.webp" width={770} height={305} sizes={SIZES} alt="" className={`${styles.art} ${styles.fingers}`} unoptimized />
        </span>
      </span>
    </div>
  );
}
