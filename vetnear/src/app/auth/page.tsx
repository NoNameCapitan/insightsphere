import type { Metadata } from "next";
import { AuthForm } from "@/components/account/AuthForm";
import { safeNextPath } from "@/lib/auth/shared";
import styles from "@/components/account/Account.module.css";

export const metadata: Metadata = {
  title: "Вхід",
  robots: { index: false, follow: false },
};

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <AuthForm next={safeNextPath(params.next)} initialError={params.error} />
      </div>
    </div>
  );
}
