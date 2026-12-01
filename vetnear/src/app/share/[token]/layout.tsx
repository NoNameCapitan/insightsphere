import type { Metadata } from "next";

// An invitation link is a secret: never index it, never leak it in Referer.
export const metadata: Metadata = {
  title: "Запрошення до медкартки",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
