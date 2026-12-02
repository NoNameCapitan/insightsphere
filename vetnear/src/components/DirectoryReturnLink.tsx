"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { directoryBookmark } from "@/lib/geo/directoryReturn";

export function DirectoryReturnLink({ placeId, className }: { placeId: string; className: string }) {
  const [href, setHref] = useState("/nearby");
  useEffect(() => { setHref(directoryBookmark(placeId)?.href ?? "/nearby"); }, [placeId]);
  return <Link href={href} className={className}>← Пошук поруч</Link>;
}
