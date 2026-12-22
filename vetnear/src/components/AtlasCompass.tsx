import { useId } from "react";

/** A gimballed needle. On the map its rotation follows the camera, not device orientation. */
export function AtlasCompass({ className }: { className?: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const gold = `url(#${id}metal)`, face = `url(#${id}face)`;
  return (
    <svg className={className} viewBox="0 0 120 120" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id={id+"metal"} x1=".1" x2=".9" y1="0" y2="1">
          <stop stopColor="#956527" /><stop offset=".15" stopColor="#ffe4a4" /><stop offset=".29" stopColor="#c99038" />
          <stop offset=".53" stopColor="#825622" /><stop offset=".68" stopColor="#f3c978" /><stop offset=".9" stopColor="#ffe5a7" /><stop offset="1" stopColor="#976326" />
        </linearGradient>
        <radialGradient id={id+"face"} cx=".47" cy=".48" r=".54">
          <stop stopColor="#fff6d5" /><stop offset=".78" stopColor="#f6e4b8" /><stop offset="1" stopColor="#b79355" />
        </radialGradient>
      </defs>
      <g stroke="#4c3619">
        <circle cx="60" cy="62" r="57" fill="#684922" strokeWidth="2" />
        <circle cx="60" cy="59" r="57" fill={gold} strokeWidth="1.6" />
        <circle cx="60" cy="59" r="53" fill="none" strokeDasharray="1 2.469" strokeWidth="3" />
        <circle cx="60" cy="59" r="49" fill={face} strokeWidth="2.5" />
        <circle cx="60" cy="59" r="44" fill="none" strokeDasharray="1 2.84" strokeWidth="3" />
      </g>
      <g transform="translate(60 59)" fill="#193b32">
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`rotate(${i*45})`}>
            <path d="M0 -47v7" stroke="#173f32" strokeWidth="2" />
            <path d="M0 -8L-4 -4L0 -31L4 -4Z" opacity=".32" />
            <path d="M0 -8L-4 -4L0 -31Z" opacity=".65" />
          </g>
        ))}
        <circle r="22" stroke="#173f32" fill="none" strokeWidth=".8" />
        <g style={{transform: "rotate(var(--bearing, 0deg))"}}>
          <path d="M-8 0L0 -38L8 0L0 38Z" transform="translate(2 3)" fill="#3d260f" opacity=".28" />
          <path d="M-8 0L0 -38L8 0Z" fill="#852f21" />
          <path d="M-8 0L0 -38V0Z" fill="#cd5334" />
          <path d="M-8 0H8L0 38Z" /><path d="M-8 0H0V38Z" fill="#4e7563" />
        </g>
        <circle r="8" stroke="#41301b" strokeWidth="2" fill={gold} />
        <circle r="3" fill="#69451e" />
      </g>
    </svg>
  );
}
