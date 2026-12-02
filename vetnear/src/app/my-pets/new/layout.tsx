import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Нова медична картка",
  description: "Додайте тварину: щеплення, обробки, візити й нагадування зберігаються на вашому пристрої.",
};

export default function NewPetLayout({ children }: { children: React.ReactNode }) {
  return children;
}
