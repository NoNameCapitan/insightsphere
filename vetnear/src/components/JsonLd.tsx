import { safeJsonLd } from "@/lib/security/jsonLd";

/** Renders a JSON-LD <script> block with XSS-safe escaping. Server-safe. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}

/** Compact, always-visible disclaimer. Required on result/detail surfaces. */
export function Disclaimer({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <p role="note" className={`atlas-note ${className}`}>
      <span aria-hidden className="atlas-note__mark">!</span>
      <span>{text}</span>
    </p>
  );
}
