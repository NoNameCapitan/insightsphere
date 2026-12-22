"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./NetworkNotice.module.css";

/** Appears only while the browser reports no network; points to the stored phone book. */
export function NetworkNotice() {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  if (!offline || pathname === "/offline") return null;
  return (
    <div className={styles.notice} role="status">
      <span>Немає мережі.</span>{" "}
      {/* A plain link: client navigation needs the network, a full load reaches the stored page. */}
      <a href="/offline">Телефони ветклінік без інтернету →</a>
    </div>
  );
}
