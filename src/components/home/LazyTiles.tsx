"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Map tiles for <StoreMap>. SVG <image> has no native lazy loading, so the
 * tiles mount only when the map nears the viewport — they never compete with
 * the hero on first load. The filter turns the light OpenStreetMap style into
 * a dark navy night map.
 */
export function LazyTiles({ tiles, z, size }: { tiles: { x: number; y: number; px: number; py: number }[]; z: number; size: number }) {
  const ref = useRef<SVGGElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    // watch the whole map (a point inside it can be cropped away by the "slice" fit)
    const el = ref.current?.ownerSVGElement ?? ref.current;
    if (!el || !("IntersectionObserver" in window)) { setShow(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <g ref={ref} style={{ filter: "invert(1) hue-rotate(180deg) saturate(0.55) brightness(0.92) contrast(0.92)" }}>
      {show && tiles.map((t) => (
        <image key={`${t.x}-${t.y}`} href={`https://tile.openstreetmap.org/${z}/${t.x}/${t.y}.png`} x={t.px} y={t.py} width={size + 0.5} height={size + 0.5} className="map-tile" />
      ))}
    </g>
  );
}
