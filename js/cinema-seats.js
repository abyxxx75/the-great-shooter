/* The front row, seen from behind: a few deep velvet seats on each side of the aisle where the projector stands.
   Stitched channels, a brass number plate, armrests between them, and the light of the screen on their top edge
   (its colour is --light, set by the film). */

const SIDE = 6; // seats on each side; the room cuts off those it has no space for
const CUSHION = 'M24 96V54C24 20 52 8 100 8s76 12 76 46v42Z'; // the velvet top, over the shell
const SHELL = 'M32 84h136l-4 146H36Z'; // the walnut back of the seat

const PARTS = `<svg class="seats__parts" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="seat-velvet" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#5a180a"/><stop offset=".3" stop-color="#3a0d06"/><stop offset="1" stop-color="#160401"/>
  </linearGradient>
  <linearGradient id="seat-glow" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" style="stop-color: rgb(var(--light, 200 120 60)); stop-opacity: .42"/><stop offset=".34" style="stop-color: rgb(var(--light, 200 120 60)); stop-opacity: 0"/>
  </linearGradient>
  <linearGradient id="seat-round" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".66"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".66"/>
  </linearGradient>
  <radialGradient id="seat-puff" cx=".5" cy=".12" r=".9">
    <stop offset="0" stop-color="#ffb37a" stop-opacity=".2"/><stop offset=".5" stop-color="#ffb37a" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".3"/>
  </radialGradient>
  <linearGradient id="seat-rim" x1="0" y1="0" x2="1" y2="0">
    <stop offset=".02" style="stop-color: rgb(var(--light, 200 120 60)); stop-opacity: 0"/>
    <stop offset=".5" style="stop-color: color-mix(in srgb, rgb(var(--light, 200 120 60)) 55%, #ffe2bd); stop-opacity: .95"/>
    <stop offset=".98" style="stop-color: rgb(var(--light, 200 120 60)); stop-opacity: 0"/>
  </linearGradient>
  <linearGradient id="seat-brass" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f6dcae"/><stop offset=".45" stop-color="#b98447"/><stop offset="1" stop-color="#5e3512"/>
  </linearGradient>
  <linearGradient id="seat-wood" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3a1a0a"/><stop offset="1" stop-color="#0c0400"/>
  </linearGradient>
  <clipPath id="seat-shape"><path d="${CUSHION}"/></clipPath>
  <linearGradient id="seat-shell" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#0c0400"/><stop offset=".3" stop-color="#2a1309"/><stop offset=".55" stop-color="#3a1c0c"/><stop offset="1" stop-color="#0c0400"/>
  </linearGradient>
</defs></svg>`;

/** An armrest, centred on the edge of a seat: the next seat draws the other half. */
const arm = (x) => `<rect x="${x - 10}" y="150" width="20" height="80" fill="url(#seat-wood)"/>
  <rect x="${x - 15}" y="142" width="30" height="12" rx="6" fill="url(#seat-brass)" stroke="#2a1204"/>`;

function seat(label) {
  const channels = [24, 62, 100, 138].map((x) => `<rect x="${x}" y="30" width="38" height="70" fill="url(#seat-puff)"/>`).join('');
  const seams = [62, 100, 138].map((x) => `<path d="M${x} 33V96" stroke="#070100" stroke-width="2.4"/><path d="M${x + 1.6} 34V96" stroke="#ff9f6a" stroke-opacity=".12" stroke-width="1"/>`).join('');
  const rim = 'M25 70V54C25 21 53 9 100 9s75 12 75 45v16';
  return `<svg class="seat" viewBox="0 0 200 230" aria-hidden="true" focusable="false">
    ${arm(0)}${arm(200)}
    <path d="${SHELL}" fill="url(#seat-shell)" stroke="#050100" stroke-width="2"/>
    <rect x="50" y="108" width="100" height="106" rx="8" fill="none" stroke="#050100" stroke-width="2"/>
    <rect x="51.5" y="109.5" width="97" height="103" rx="7" fill="none" stroke="#ffc48a" stroke-opacity=".1"/>
    <rect x="84" y="118" width="32" height="14" rx="2.5" fill="url(#seat-brass)" stroke="#2a1204"/>
    <text x="100" y="128.2" text-anchor="middle" font-family="Manrope, sans-serif" font-size="8.5" font-weight="700" fill="#3a1a04" letter-spacing=".5">${label}</text>
    <path d="${CUSHION}" fill="url(#seat-velvet)"/>
    <g clip-path="url(#seat-shape)">
      <rect width="200" height="100" fill="url(#seat-glow)"/>
      ${channels}${seams}
      <rect width="200" height="100" fill="url(#seat-round)"/>
    </g>
    <path d="${CUSHION}" fill="none" stroke="#050100" stroke-width="2"/>
    <path d="M30 98H170" stroke="#000" stroke-opacity=".6" stroke-width="5"/>
    <path d="${rim}" fill="none" stroke="url(#seat-rim)" stroke-width="8" stroke-opacity=".2"/>
    <path d="${rim}" fill="none" stroke="url(#seat-rim)" stroke-width="2"/>
  </svg>`;
}

/** Fills the row: numbered from the aisle outwards, odd on the left and even on the right, as in a real house. */
export function buildSeats(row) {
  const side = (odd) => Array.from({ length: SIDE }, (_, i) => seat(`F ${i * 2 + (odd ? 1 : 2)}`));
  row.innerHTML = `${PARTS}<div class="seats__side seats__side--left">${side(true).reverse().join('')}</div><div class="seats__aisle"></div><div class="seats__side seats__side--right">${side(false).join('')}</div>`;
}
