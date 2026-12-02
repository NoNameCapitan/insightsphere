"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LivingImg } from "./living/LivingImg";
import type { FlowParams } from "./living/livingPlate";
import styles from "./Readiness.module.css";

// The fur on the back of the paw streams up and to the right, as engraved.
const PAW_FLOW: FlowParams = { width: 770, height: 305, fur: { amp: 5.2, dir: [1, -0.45] } };

/**
 * Three registered layers cut from one engraving (scripts/atlas-flow-masks.py):
 * the hand with its palm filled in, the paw, and the fingers that close over it.
 * A hand and a paw meeting, slowly: the hand reaches in from the left, the
 * paw comes down to meet it a moment later and settles into the palm. Then
 * they stay together, breathing, and the paw's fur stirs.
 * Server HTML is the "waiting" pose; without scripts or with reduced motion
 * the CSS shows them already together.
 */
export function HandAndPaw() {
  const ref = useRef<HTMLDivElement>(null);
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
    return () => seen.disconnect();
  }, []);

  return (
    <div ref={ref} className={styles.print} data-meet={meet} aria-hidden="true">
      <span className={styles.warmth} />
      <Image src="/atlas/care-hands-hand.webp" width={770} height={305} sizes="(min-width: 780px) 340px, 165px"
        alt="" className={`${styles.half} ${styles.hand}`} unoptimized />
      <span className={`${styles.half} ${styles.paw}`}>
        <LivingImg src="/atlas/care-hands-paw.webp" flow="/atlas/care-hands-flow.webp" params={PAW_FLOW} className={styles.pawImg} />
      </span>
      <span className={`${styles.half} ${styles.hand}`}>
        <Image src="/atlas/care-hands-fingers.webp" width={770} height={305} sizes="(min-width: 780px) 340px, 165px"
          alt="" className={`${styles.pawImg} ${styles.fingers}`} unoptimized />
      </span>
    </div>
  );
}
