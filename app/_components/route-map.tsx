// Decorative city map with a highlighted route, drawn in SVG so the hero needs no photo.

const COLS = [20, 130, 240, 350, 460, 570];
const ROWS = [20, 120, 220, 320, 420];
const PARKS = new Set(["1-3", "3-0", "4-3"]);

const ROUTE =
  "M120 262 V226 Q120 210 136 210 H324 Q340 210 340 194 V126 Q340 110 356 110 H544 Q560 110 560 94 V64";

export function RouteMap() {
  return (
    <svg
      viewBox="0 0 660 520"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="map-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9f1ff" />
          <stop offset="1" stopColor="#d7e6ff" />
        </linearGradient>
      </defs>

      <rect width="660" height="520" fill="url(#map-bg)" />

      {COLS.map((x, i) =>
        ROWS.map((y, j) => (
          <rect
            key={`${i}-${j}`}
            x={x}
            y={y}
            width="90"
            height="80"
            rx="10"
            fill={PARKS.has(`${i}-${j}`) ? "#d6f0e0" : "#ffffff"}
            fillOpacity={PARKS.has(`${i}-${j}`) ? 1 : 0.72}
          />
        )),
      )}

      {/* Freeway */}
      <path
        d="M-20 470 C 180 420, 300 300, 420 260 S 620 150, 700 40"
        fill="none"
        stroke="#c3d8fb"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Another driver's route, faded */}
      <path
        d="M10 410 H214 Q230 410 230 394 V20"
        fill="none"
        stroke="#8fb9fb"
        strokeWidth="4"
        strokeDasharray="2 10"
        strokeLinecap="round"
      />

      {/* Highlighted route */}
      <path d={ROUTE} fill="none" stroke="#ffffff" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      <path d={ROUTE} fill="none" stroke="#0b5fd3" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={ROUTE}
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeDasharray="4 8"
        strokeLinecap="round"
        className="motion-safe:animate-route"
      />

      {/* Origin */}
      <circle cx="120" cy="262" r="11" fill="#ffffff" stroke="#0b5fd3" strokeWidth="5" />

      {/* Destination pin */}
      <g transform="translate(560 64)">
        <path d="M0 0 C -14 -16 -16 -22 -16 -28 A16 16 0 0 1 16 -28 C 16 -22 14 -16 0 0 Z" fill="#094cb0" />
        <circle cx="0" cy="-28" r="6" fill="#ffffff" />
      </g>

      {/* Car on route */}
      <g transform="translate(340 160)">
        <circle r="17" fill="#0b5fd3" stroke="#ffffff" strokeWidth="4" />
        <path
          d="M-8 2l1.3-4a1.5 1.5 0 0 1 1.4-1h10.6a1.5 1.5 0 0 1 1.4 1L8 2v4H-8z"
          fill="#ffffff"
        />
      </g>

      {/* Labels */}
      <g fontFamily="inherit" fontSize="15" fontWeight="600">
        <rect x="138" y="250" width="124" height="30" rx="15" fill="#ffffff" />
        <text x="200" y="270" textAnchor="middle" fill="#0f172a">
          Braamfontein
        </text>
        <rect x="454" y="74" width="92" height="30" rx="15" fill="#ffffff" />
        <text x="500" y="94" textAnchor="middle" fill="#0f172a">
          Sandton
        </text>
      </g>
    </svg>
  );
}
