"use client";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { AtlasCompass } from "../AtlasCompass";
import { DEFAULT_TILT, MAX_TILT } from "./atlasCamera";
import s from "./CameraControls.module.css";

interface Props {
  tilt: number;
  onTilt: (angle: number) => void;
  onRotate: (degrees: number) => void;
  onNorth: () => void;
  dial: RefObject<HTMLButtonElement>;
}

export function CameraControls({ tilt, onTilt, onRotate, onNorth, dial }: Props) {
  const [open, setOpen] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!shell.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  return (
    <div className={s.shell} ref={shell} data-map-overlay onKeyDown={e => {
      if (open && e.key === "Escape") { e.stopPropagation(); setOpen(false); dial.current?.focus(); }
    }}>
      <div className={s.switcher} role="group" aria-label="Вигляд мапи">
        <button type="button" aria-pressed={tilt === 0} onClick={() => onTilt(0)}>2D</button>
        <button type="button" aria-pressed={tilt > 0} onClick={() => onTilt(DEFAULT_TILT)}>3D</button>
      </div>
      <button ref={dial} type="button" className={s.dial} aria-expanded={open} aria-controls={open ? id : undefined}
        aria-label="Компас, поворот і нахил мапи" title="Поворот і нахил мапи" onClick={() => setOpen(!open)}>
        <AtlasCompass />
      </button>
      {open && (
        <div className={s.panel} role="group" aria-label="Керування мапою" id={id} data-map-overlay>
          <label>
            <span>Нахил <b>{tilt}°</b></span>
            <input type="range" min="0" max={MAX_TILT} value={tilt} aria-label="Нахил мапи" aria-valuetext={`${tilt}°`}
              onChange={e => onTilt(Number(e.target.value))} />
          </label>
          <div className={s.turns}>
            <button type="button" aria-label="Повернути ліворуч на 15 градусів" onClick={() => onRotate(-15)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v6h6M4 11a8 8 0 1 1 2 6" /></svg>
            </button>
            <button type="button" aria-label="Повернути північ угору" onClick={onNorth}>Північ угорі</button>
            <button type="button" aria-label="Повернути праворуч на 15 градусів" onClick={() => onRotate(15)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5v6h-6m6 0a8 8 0 1 0-2 6" /></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
