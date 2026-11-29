import { Clock, MapPin, Navigation, Phone } from "lucide-react";
import type { StoreLocation } from "@/lib/catalog";
import { LazyTiles } from "./LazyTiles";

/**
 * A cinematic night map (OpenStreetMap tiles, recoloured to the site's navy)
 * drawn as one responsive SVG: a glowing route joins the branches, each pin is
 * the EDS mark, and glass store cards float over the map. Every pin and card
 * opens that branch in Google Maps.
 */
const TILE = 256;
const VIEW_W = 1200;
const VIEW_H = 620;

const lon2x = (lng: number, z: number) => ((lng + 180) / 360) * TILE * 2 ** z;
const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * TILE * 2 ** z;
};

export const mapsHref = (l: Pick<StoreLocation, "maps_url" | "lat" | "lng">) =>
  l.maps_url || `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;

export function StoreMap({ locations, stats = [] }: { locations: StoreLocation[]; stats?: { value: string; label: string }[] }) {
  if (!locations.length) return null;
  const pts = locations.map((l) => ({ ...l, lat: Number(l.lat), lng: Number(l.lng) }));

  // zoom so every branch fits comfortably
  let z = 12;
  for (; z > 5; z--) {
    const xs = pts.map((p) => lon2x(p.lng, z)), ys = pts.map((p) => lat2y(p.lat, z));
    if (Math.max(...xs) - Math.min(...xs) < VIEW_W * 0.55 && Math.max(...ys) - Math.min(...ys) < VIEW_H * 0.5) break;
  }
  const xs = pts.map((p) => lon2x(p.lng, z)), ys = pts.map((p) => lat2y(p.lat, z));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const left = cx - VIEW_W / 2, top = cy - VIEW_H / 2;
  const tiles: { x: number; y: number; px: number; py: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + VIEW_W) / TILE); tx++)
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + VIEW_H) / TILE); ty++)
      tiles.push({ x: tx, y: ty, px: tx * TILE - left, py: ty * TILE - top });

  return (
    <section className="container-x pb-10 pt-12 lg:pt-16" aria-labelledby="visit-title">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow mb-3">Visit us</p>
          <h2 id="visit-title" className="display text-[clamp(1.9rem,3.6vw,3rem)] leading-[0.95]">
            Find us <span className="font-serif font-normal italic text-teal-strong">in person.</span>
          </h2>
        </div>
        <p className="max-w-sm text-muted">{pts.length} branches. Tap a pin or a card to open directions in Google Maps.</p>
      </div>

      <div className="on-dark relative isolate overflow-hidden rounded-xl bg-[#04182f] shadow-[0_50px_100px_-50px_rgb(2_28_56/0.8)]" data-rise>
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid slice" className="block aspect-[60/31] w-full lg:aspect-[21/9]" role="img" aria-label="Map of EDS branches">
          <defs>
            <radialGradient id="map-vignette" cx="50%" cy="50%" r="70%">
              <stop offset="55%" stopColor="#021c38" stopOpacity="0" />
              <stop offset="100%" stopColor="#021c38" stopOpacity="0.75" />
            </radialGradient>
            <filter id="map-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
            <clipPath id="pin-clip"><circle r="17" /></clipPath>
          </defs>
          <LazyTiles tiles={tiles} z={z} size={TILE} />
          <rect width={VIEW_W} height={VIEW_H} fill="#1d5fa3" opacity="0.35" style={{ mixBlendMode: "color" }} />
          <rect width={VIEW_W} height={VIEW_H} fill="url(#map-vignette)" />
          {pts.length > 1 && (() => {
            const pp = pts.map((p) => `${lon2x(p.lng, z) - left},${lat2y(p.lat, z) - top}`).join(" ");
            return (
              <g>
                <polyline points={pp} fill="none" stroke="#65c2c7" strokeWidth="6" opacity="0.35" filter="url(#map-glow)" />
                <polyline points={pp} fill="none" stroke="#65c2c7" strokeWidth="2.5" strokeDasharray="10 12" strokeLinecap="round" className="map-route" />
              </g>
            );
          })()}
          {pts.map((p) => {
            const x = lon2x(p.lng, z) - left, y = lat2y(p.lat, z) - top;
            const label = p.name_en.replace(/^EDS\s+/, "");
            return (
              <a key={p.id} href={mapsHref(p)} target="_blank" rel="noopener noreferrer" aria-label={`${p.name_en} — open in Google Maps`} className="group/pin">
                <circle cx={x} cy={y} r="22" fill="#65c2c7" className="pin-pulse" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
                <circle cx={x} cy={y} r="34" fill="#65c2c7" opacity="0.12" />
                <g transform={`translate(${x}, ${y})`}>
                  <circle r="22" fill="#fff" stroke="#65c2c7" strokeWidth="3" />
                  <image href="/brand/eds-mark.png" x="-17" y="-17" width="34" height="34" clipPath="url(#pin-clip)" />
                </g>
                <g transform={`translate(${x + 32}, ${y - 24})`}>
                  <rect width={label.length * 11.5 + 40} height="48" rx="10" fill="#021c38" fillOpacity="0.85" stroke="#65c2c7" strokeOpacity="0.45" />
                  <text x="18" y="21" fontSize="11" letterSpacing="2" fill="#65c2c7" fontFamily="var(--font-jetbrains), monospace">EDS</text>
                  <text x="18" y="38" fontSize="17" fontWeight="600" fill="#fff" fontFamily="var(--font-instrument), system-ui, sans-serif">{label}</text>
                </g>
              </a>
            );
          })}
        </svg>

        {/* glass store cards over the map */}
        <ul className="grid gap-3 p-3 sm:absolute sm:start-4 sm:top-4 sm:w-[min(24rem,42%)] sm:p-0 lg:start-6 lg:top-6" data-stagger>
          {pts.map((p, i) => (
            <li key={p.id} className="min-w-0">
              <a href={mapsHref(p)} target="_blank" rel="noopener noreferrer"
                className="group flex min-w-0 items-center gap-3 sm:gap-4 rounded-xl border border-white/15 bg-[#021c38]/75 p-4 text-white backdrop-blur-md transition-colors duration-300 hover:border-teal/60 hover:bg-[#021c38]/90">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal/15 font-mono text-xs text-teal sm:size-11">0{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-lg font-semibold leading-tight">{p.name_en}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-white/60">
                    {p.address_en && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{p.address_en}</span>}
                    {p.phone && <span className="flex items-center gap-1" dir="ltr"><Phone className="size-3.5" />{p.phone}</span>}
                    {p.hours_en && <span className="flex items-center gap-1"><Clock className="size-3.5" />{p.hours_en}</span>}
                  </span>
                </span>
                <span className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-teal px-3 text-xs font-semibold text-navy-deep transition-transform duration-300 group-hover:-translate-y-0.5">
                  <Navigation className="size-3.5" /><span className="max-[400px]:sr-only">Directions</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="absolute bottom-2 end-3 rounded bg-black/40 px-1.5 text-[0.62rem] text-white/60">© OpenStreetMap contributors</p>
      </div>

      {stats.length > 0 && (
        <dl className="mt-6 grid grid-cols-2 gap-y-6 sm:grid-cols-4" data-stagger>
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-1 text-center sm:flex-row sm:justify-center sm:gap-3 sm:text-start">
              <dd className="display text-[clamp(2rem,3.6vw,2.8rem)] leading-none" dir="ltr">{s.value}</dd>
              <dt className="max-w-[8rem] text-xs leading-snug text-muted">{s.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
