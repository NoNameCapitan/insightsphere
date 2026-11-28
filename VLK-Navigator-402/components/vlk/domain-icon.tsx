/**
 * Clinical Motion Atlas — гліфи для власних понять застосунку.
 *
 * Той самий кістяк, що й у спеціальностей: сітка 24×24, графітовий контур 1.9,
 * вторинні штрихи 1.3–1.5, круглі кінці, зелена функційна деталь під .si-accent
 * і напівпрозора заливка під .si-tint. На відміну від плиток спеціальностей,
 * ці гліфи стоять у кнопках, якими користуються постійно, тож руху не несуть:
 * анімація на кожному наведенні в робочій смузі була б шумом, а не якістю.
 *
 * «Випадок» і «ТДВ» — поняття Наказу №402, яких немає в жодній бібліотеці
 * іконок: аркуш із кількома пунктами, зведеними за графами, і таблиця
 * додаткових вимог з однією обраною графою.
 */

const COMMON = {
  viewBox: "0 0 24 24",
  width: 24,
  height: 24,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

type Props = { className?: string };

/** Випадок: аркуш із пунктами й рядом граф ТДВ під ними. */
export function CaseGlyph({ className = "" }: Props) {
  return (
    <svg {...COMMON} aria-hidden="true" focusable="false" className={`si si-domain si-case ${className}`}>
      <path d="M6.4 5.2H5.9A1.7 1.7 0 0 0 4.2 6.9v12.2a1.7 1.7 0 0 0 1.7 1.7h12.2a1.7 1.7 0 0 0 1.7-1.7V6.9a1.7 1.7 0 0 0-1.7-1.7h-.5" />
      <path d="M9 5.2V4.3a1.3 1.3 0 0 1 1.3-1.3h3.4A1.3 1.3 0 0 1 15 4.3v.9Z" />
      <path strokeWidth="1.3" d="M8.4 10.3h7.2M8.4 13.2h4.4" />
      <path strokeWidth="1.5" d="M8.4 15.9v2.2M15.6 15.9v2.2" />
      <path className="si-accent" strokeWidth="1.5" d="M12 15.9v2.2" />
    </svg>
  );
}

/** ТДВ: таблиця додаткових вимог, одна графа обрана. */
export function TdvGlyph({ className = "" }: Props) {
  return (
    <svg {...COMMON} aria-hidden="true" focusable="false" className={`si si-domain si-tdv ${className}`}>
      <rect x="3.2" y="4.8" width="17.6" height="14.4" rx="2.2" />
      <path d="M3.2 9.4h17.6" />
      <rect className="si-accent si-tint" x="9.2" y="9.4" width="5.6" height="9.8" strokeWidth="1.3" />
      <path strokeWidth="1.3" d="M6.2 12.4h0.01M6.2 16.1h0.01M17.8 12.4h0.01M17.8 16.1h0.01" />
    </svg>
  );
}
