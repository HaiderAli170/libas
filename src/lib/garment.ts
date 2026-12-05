import type { ColorOption, Pattern, Product, Silhouette } from "./types";

/**
 * Garments are drawn in a shared "body" coordinate system (viewBox 0 0 200 300):
 *   shoulders  (60,50) – (140,50)
 *   hips       (72,150) – (128,150)
 *   knees      y = 220
 *   ankles     y = 290
 * The virtual try-on maps the user's pose landmarks onto these anchors.
 */
export const BODY = { shoulderL: [60, 50], shoulderR: [140, 50], hipL: [72, 150], hipR: [128, 150], ankleY: 290 } as const;

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function patternDef(id: string, p: Pattern, base: string, accent: string) {
  const dark = shade(base, -40);
  switch (p) {
    case "stripes":
      return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${base}"/><rect width="10" height="3" fill="${accent}" opacity=".85"/></pattern>`;
    case "check":
      return `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="${base}"/><rect width="16" height="5" fill="${accent}" opacity=".35"/><rect width="5" height="16" fill="${accent}" opacity=".35"/><rect width="16" height="1" y="10" fill="${dark}" opacity=".5"/><rect width="1" height="16" x="10" fill="${dark}" opacity=".5"/></pattern>`;
    case "block":
      return `<pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${base}"/><g fill="${accent}" opacity=".8"><path d="M11 3 L14 8 L11 13 L8 8Z"/><circle cx="0" cy="18" r="2"/><circle cx="22" cy="18" r="2"/><circle cx="11" cy="18" r="1.2"/></g></pattern>`;
    case "floral":
      return `<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="${base}"/><g fill="${accent}" opacity=".75"><circle cx="8" cy="8" r="2.2"/><circle cx="4.5" cy="8" r="2"/><circle cx="11.5" cy="8" r="2"/><circle cx="8" cy="4.5" r="2"/><circle cx="8" cy="11.5" r="2"/></g><circle cx="8" cy="8" r="1.3" fill="${base}"/><g fill="${dark}" opacity=".35"><path d="M19 18 q3 -4 6 0 q-3 4 -6 0z"/></g></pattern>`;
    default:
      return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${base}"/></pattern>`;
  }
}

const SHAPES: Record<Exclude<Silhouette, "unstitched">, { body: string; bottom?: string; trims?: (a: string) => string }> = {
  tee: {
    body: "M60 50 Q80 44 88 42 Q100 52 112 42 Q120 44 140 50 L168 82 L152 96 L138 84 L136 152 Q100 158 64 152 L62 84 L48 96 L32 82 Z",
    trims: (a) => `<path d="M88 42 Q100 56 112 42" fill="none" stroke="${a}" stroke-width="2.5" opacity=".6"/>`,
  },
  shirt: {
    body: "M60 50 Q80 42 90 40 L100 52 L110 40 Q120 42 140 50 L158 120 L162 160 L148 162 L140 104 L138 160 Q100 166 62 160 L60 104 L52 162 L38 160 L42 120 Z",
    trims: (a) => `<path d="M90 40 L100 58 L110 40 L106 37 L100 46 L94 37Z" fill="${a}" opacity=".5"/><line x1="100" y1="58" x2="100" y2="162" stroke="#0003" stroke-width="1"/>${[70, 88, 106, 124, 142].map((y) => `<circle cx="102.5" cy="${y}" r="1.4" fill="#fff8"/>`).join("")}`,
  },
  blazer: {
    body: "M58 50 Q80 40 90 40 L100 60 L110 40 Q120 40 142 50 L160 120 L162 166 L148 168 L142 104 L140 168 Q100 172 60 168 L58 104 L52 168 L38 166 L40 120 Z",
    trims: (a) => `<path d="M90 40 L80 70 L100 112 L84 74 Z M110 40 L120 70 L100 112 L116 74 Z" fill="#0004"/><path d="M92 40 L100 60 L108 40" fill="#f4f1ea"/><circle cx="101" cy="126" r="2" fill="${a}"/><circle cx="101" cy="142" r="2" fill="${a}"/><path d="M70 120 h16" stroke="#0004" stroke-width="2"/>`,
  },
  kurta: {
    body: "M60 50 Q80 42 90 41 Q100 46 110 41 Q120 42 140 50 L156 118 L160 158 L147 160 L140 102 L142 212 Q100 220 58 212 L60 102 L53 160 L40 158 L44 118 Z",
    trims: (a) => `<path d="M100 44 L100 96" stroke="${a}" stroke-width="3" opacity=".7"/><path d="M93 42 Q100 50 107 42" fill="none" stroke="${a}" stroke-width="2"/>`,
  },
  kameez: {
    body: "M60 50 Q80 42 90 41 Q100 46 110 41 Q120 42 140 50 L156 118 L160 158 L147 160 L140 102 L144 222 Q100 230 56 222 L60 102 L53 160 L40 158 L44 118 Z",
    bottom: "M64 214 L136 214 L140 282 Q140 292 128 292 L116 292 L102 232 L98 232 L84 292 L72 292 Q60 292 60 282 Z",
    trims: (a) => `<path d="M100 44 L100 98" stroke="${a}" stroke-width="3" opacity=".7"/><path d="M93 42 Q100 50 107 42" fill="none" stroke="${a}" stroke-width="2"/>`,
  },
  dress: {
    body: "M62 50 Q80 42 90 42 Q100 54 110 42 Q120 42 138 50 L156 116 L160 154 L147 156 L138 100 L134 128 Q160 220 172 290 Q100 302 28 290 Q40 220 66 128 L62 100 L53 156 L40 154 L44 116 Z",
    trims: (a) => `<path d="M66 128 Q100 136 134 128" fill="none" stroke="${a}" stroke-width="3" opacity=".8"/><path d="M90 42 Q100 54 110 42" fill="none" stroke="${a}" stroke-width="2"/>`,
  },
  coord: {
    body: "M60 50 Q80 42 90 41 L100 50 L110 41 Q120 42 140 50 L154 96 L142 102 L138 84 L138 150 Q100 156 62 150 L62 84 L58 102 L46 96 Z",
    bottom: "M70 148 L130 148 L142 290 L112 290 L100 186 L88 290 L58 290 Z",
    trims: (a) => `<path d="M90 41 L100 50 L110 41" fill="none" stroke="${a}" stroke-width="2"/>`,
  },
  thobe: {
    // ankle-length, long straight sleeves, Saudi standing collar and placket
    body: "M60 50 Q80 43 90 41 L110 41 Q120 43 140 50 L158 120 L163 164 L148 166 L140 104 L146 288 Q100 295 54 288 L60 104 L52 166 L37 164 L42 120 Z",
    trims: (a) => `<path d="M90 41 L90 34 Q100 31 110 34 L110 41" fill="none" stroke="${a}" stroke-width="2"/><path d="M100 41 L100 112" stroke="#0002" stroke-width="1.2"/>${[52, 66, 80, 94].map((y) => `<circle cx="102.5" cy="${y}" r="1.4" fill="#0003"/>`).join("")}<path d="M37 164 L52 166 M148 166 L163 164" stroke="#0002" stroke-width="5"/>`,
  },
  abaya: {
    // floor-length, wide bell sleeves, open front with embroidered edges
    body: "M60 50 Q80 42 92 40 Q100 44 108 40 Q120 42 140 50 L172 150 L179 178 L150 182 L142 112 L157 292 Q100 300 43 292 L58 112 L50 182 L21 178 L28 150 Z",
    trims: (a) => `<path d="M93 41 Q97 160 95 292 M107 41 Q103 160 105 292" fill="none" stroke="${a}" stroke-width="2.4" opacity=".85"/><path d="M21 178 L50 182 M150 182 L179 178" stroke="${a}" stroke-width="3" opacity=".85"/><path d="M95 292 Q100 296 105 292 L103 160 Q100 150 97 160 Z" fill="#0002"/>`,
  },
  bisht: {
    // wide ceremonial cloak over a white thobe, gold trim along neckline and front edges
    body: "M54 48 Q78 38 92 40 L108 40 Q122 38 146 48 L183 200 L177 292 Q100 300 23 292 L17 200 Z",
    trims: (a) => `<path d="M92 40 L108 40 L113 292 L87 292 Z" fill="#f4f1ea"/><path d="M92 40 L87 292 M108 40 L113 292" stroke="#c9a24a" stroke-width="5"/><path d="M92 40 L87 292 M108 40 L113 292" stroke="#f1d58a" stroke-width="1.4"/><path d="M54 48 Q78 38 92 40 M108 40 Q122 38 146 48" fill="none" stroke="#c9a24a" stroke-width="3"/><path d="M17 200 L23 292 M183 200 L177 292" stroke="${a}" stroke-width="1" opacity=".4"/>`,
  },
  headwear: {
    // shemagh / ghutra draped over the head with an agal
    body: "M100 10 Q142 12 152 46 L172 150 Q144 128 130 76 Q120 54 100 52 Q80 54 70 76 Q56 128 28 150 L48 46 Q58 12 100 10 Z",
    trims: () => `<ellipse cx="100" cy="24" rx="40" ry="10" fill="none" stroke="#151515" stroke-width="5"/><ellipse cx="100" cy="24" rx="40" ry="10" fill="none" stroke="#333" stroke-width="1.5" transform="translate(0 5)"/><path d="M78 60 Q100 92 122 60" fill="#e9d6c2"/>`,
  },
  jeans: {
    body: "M70 146 L130 146 L134 168 L144 290 L110 290 L100 186 L90 290 L56 290 L66 168 Z",
    trims: (a) => `<path d="M70 156 L130 156" stroke="${a}" stroke-width="1" stroke-dasharray="2 2"/><path d="M100 156 L100 184" stroke="${a}" stroke-width="1" stroke-dasharray="2 2"/><path d="M76 160 Q84 172 94 160" fill="none" stroke="${a}" stroke-width="1"/><path d="M106 160 Q116 172 124 160" fill="none" stroke="${a}" stroke-width="1"/><rect x="98" y="148" width="4" height="5" fill="${a}"/>`,
  },
};

const EMB = (a: string) =>
  `<g fill="none" stroke="${a}" stroke-width="1.6" opacity=".95"><path d="M88 46 q12 18 24 0"/><path d="M86 50 q14 24 28 0"/><path d="M60 206 h80" stroke-dasharray="3 2"/>${[0, 1, 2, 3, 4].map((k) => `<circle cx="${100}" cy="${58 + k * 9}" r="2.4"/>`).join("")}<path d="M40 150 h16 M144 150 h16" stroke-width="2.5"/></g>`;

export interface GarmentOpts {
  view?: "front" | "detail" | "flat" | "tryon";
  bg?: string;
}

/** Returns a standalone SVG string for the product in the given colour. */
export function garmentSvg(p: Pick<Product, "silhouette" | "pattern" | "id">, color: ColorOption, opts: GarmentOpts = {}) {
  const view = opts.view ?? "front";
  const base = color.hex;
  const accent = color.accent ?? shade(base, 60);
  const pid = `pt-${p.id}-${base.slice(1)}-${view}`;
  const sil = p.silhouette === "unstitched" && view === "tryon" ? "kameez" : p.silhouette;
  const pat = p.pattern === "embroidered" ? "solid" : p.pattern;
  const defs = `<defs>${patternDef(pid, pat, base, accent)}<linearGradient id="${pid}-sh" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity=".10"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient><filter id="${pid}-ds" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".18"/></filter></defs>`;

  let inner = "";
  if (sil === "unstitched") {
    // folded fabric pieces + dupatta
    const dark = shade(base, -30);
    inner = `<g filter="url(#${pid}-ds)">
      <path d="M30 170 Q100 150 170 170 L170 270 Q100 250 30 270Z" fill="${shade(base, -18)}"/>
      <rect x="44" y="70" width="112" height="140" rx="4" fill="url(#${pid})"/>
      <rect x="44" y="70" width="112" height="140" rx="4" fill="url(#${pid}-sh)"/>
      <rect x="44" y="190" width="112" height="20" fill="${dark}" opacity=".4"/>
      <path d="M44 70 Q20 140 54 240 Q90 250 120 236 Q60 200 70 70Z" fill="${accent}" opacity=".55"/>
      ${p.pattern === "embroidered" ? `<g stroke="${accent}" fill="none" stroke-width="1.8"><path d="M60 90 h80"/><path d="M60 98 q10 -8 20 0 q10 8 20 0 q10 -8 20 0 q10 8 20 0"/></g>` : ""}
      <rect x="80" y="96" width="40" height="22" rx="2" fill="#fff" opacity=".92"/><text x="100" y="111" font-size="8" text-anchor="middle" font-family="Georgia,serif" fill="#222" letter-spacing="1.5">LIBAAS</text>
    </g>`;
  } else {
    const s = SHAPES[sil];
    const bottomColor = sil === "kameez" ? shade(base, p.pattern === "solid" ? 0 : 10) : base;
    inner = `<g filter="url(#${pid}-ds)">
      ${s.bottom ? `<path d="${s.bottom}" fill="${sil === "coord" ? `url(#${pid})` : bottomColor}"/><path d="${s.bottom}" fill="url(#${pid}-sh)"/>` : ""}
      <path d="${s.body}" fill="url(#${pid})"/>
      <path d="${s.body}" fill="url(#${pid}-sh)"/>
      ${s.trims ? s.trims(accent) : ""}
      ${p.pattern === "embroidered" ? EMB(accent) : ""}
    </g>`;
  }

  const vb = view === "detail" ? "55 35 90 90" : view === "tryon" ? "0 0 200 300" : "-20 10 240 300";
  const bg = view === "tryon" ? "" : `<rect x="-50" y="-50" width="400" height="400" fill="${opts.bg ?? (view === "flat" ? "#ece8e1" : "#f3f1ee")}"/>${view === "flat" ? "" : `<ellipse cx="100" cy="298" rx="80" ry="6" fill="#0000000d"/>`}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${defs}${bg}${inner}</svg>`;
}

export const svgDataUri = (svg: string) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
