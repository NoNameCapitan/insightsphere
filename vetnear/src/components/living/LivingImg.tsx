"use client";
/* eslint-disable @next/next/no-img-element -- the plain engraving is the first paint and the fallback under the canvas. */

import { useEffect, useRef, useState } from "react";
import { LivingPlate, type FlowParams } from "./livingPlate";

// One clock for every living plate on the page, so a gust that ruffles the
// dog's fur is the same gust that bends the trees behind it.
const clock = () => performance.now() / 1000;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * An engraving whose lines move where its flow mask allows. Without WebGL,
 * with reduced motion, or until the first frame is drawn, it is the plain
 * <img>; the canvas replaces it in place, same box, same pixels at rest.
 */
export function LivingImg({ src, flow, params, className, alt = "" }: {
  src: string;
  flow: string;
  params: FlowParams;
  className?: string;
  alt?: string;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const paramsRef = useRef(params);

  useEffect(() => {
    const img = imgRef.current, canvas = canvasRef.current;
    if (!img || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let plate: LivingPlate | null = null;
    let frame = 0, visible = false, disposed = false;
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const tick = () => {
      if (!plate) return;
      plate.render(clock());
      frame = requestAnimationFrame(tick);
    };
    const run = () => {
      if (!plate || frame || !visible || document.hidden) return;
      frame = requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(() => { if (plate) { plate.resize(img.clientWidth); if (!frame) plate.render(clock()); } });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) run(); else stop();
    }, { rootMargin: "80px 0px" });
    const onVisibility = () => (document.hidden ? stop() : run());
    const lost = (event: Event) => { event.preventDefault(); stop(); plate = null; setLive(false); };

    Promise.all([loadImage(src), loadImage(flow)]).then(([picture, mask]) => {
      if (disposed) return;
      try {
        plate = new LivingPlate(canvas, picture, mask, paramsRef.current);
      } catch {
        return;
      }
      plate.resize(img.clientWidth);
      plate.render(clock());
      setLive(true);
      resize.observe(img);
      seen.observe(img);
      document.addEventListener("visibilitychange", onVisibility);
      canvas.addEventListener("webglcontextlost", lost);
    }).catch(() => {});

    return () => {
      disposed = true;
      stop();
      resize.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", lost);
      plate?.dispose();
      plate = null;
    };
  }, [src, flow]);

  return (
    <>
      <img ref={imgRef} src={src} alt={alt} className={className} data-living={live ? "under" : undefined} />
      <canvas ref={canvasRef} className={className} aria-hidden="true" data-living={live ? "live" : "idle"} />
    </>
  );
}
