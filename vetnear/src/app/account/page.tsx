import type { Metadata } from "next";
import { AccountPanel } from "@/components/account/AccountPanel";
import styles from "@/components/account/Account.module.css";

export const metadata: Metadata = { title: "Акаунт", robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <div className={`${styles.wrap} ${styles.wide}`}>
      <AccountPanel />
    </div>
  );
}
