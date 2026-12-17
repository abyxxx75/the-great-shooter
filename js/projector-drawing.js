/* A small film projector, drawn: two reels on top, like ears. From the front you look into its lens, from behind at
   its cooling slots. */
const WINDOWS = [0, 1, 2, 3, 4].map((i) => {
  const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
  return `M${(Math.cos(angle) * 21 - 9).toFixed(1)} ${(Math.sin(angle) * 21).toFixed(1)}a9 9 0 1 0 18 0 9 9 0 1 0-18 0Z`;
}).join('');
const reel = (x) => `
  <g transform="translate(${x} 40)"><g class="projector__reel">
    <circle r="36" fill="#150700"/><circle r="28" fill="url(#projectorFilm)"/>
    <path fill="url(#projectorMetal)" fill-rule="evenodd" d="M0-36a36 36 0 1 1 0 72 36 36 0 0 1 0-72Z${WINDOWS}"/>
    <circle r="6" fill="#ed8000"/><circle r="2" fill="#1e0b00"/>
  </g></g>`;
const LENS = '<circle cx="88" cy="107" r="27" fill="#150700"/><circle cx="88" cy="107" r="25" fill="none" stroke="url(#projectorMetal)" stroke-width="5"/><circle class="projector__lens" cx="88" cy="107" r="19" fill="url(#projectorLight)"/>';
const BACK = `<g fill="#0e0500">${[0, 1, 2, 3, 4].map((i) => `<rect x="60" y="${88 + i * 8}" width="56" height="4" rx="2"/>`).join('')}</g><circle cx="126" cy="126" r="3" fill="#ed8000"/>`;

export const drawProjector = (side) => `
<svg class="projector" viewBox="0 0 176 156" aria-hidden="true">
  <defs>
    <linearGradient id="projectorMetal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe6c8"/><stop offset=".5" stop-color="#b98a62"/><stop offset="1" stop-color="#5c3414"/></linearGradient>
    <radialGradient id="projectorFilm"><stop offset=".3" stop-color="#3a1600"/><stop offset="1" stop-color="#a8560c"/></radialGradient>
    <linearGradient id="projectorBody" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a87448"/><stop offset=".1" stop-color="#7c4c28"/><stop offset="1" stop-color="#3a1c0a"/></linearGradient>
    <radialGradient id="projectorLight"><stop stop-color="#fffaf0"/><stop offset=".4" stop-color="#ffe2b0"/><stop offset=".8" stop-color="#ffa646"/><stop offset="1" stop-color="#b45a00"/></radialGradient>
  </defs>
  <path d="M48 150l10-18h60l10 18Z" fill="#4a2810"/><path d="M60 62h12v20H60zM104 62h12v20h-12z" fill="#3a1c0a"/>
  ${reel(44)}${reel(132)}
  <rect x="36" y="74" width="104" height="66" rx="14" fill="url(#projectorBody)"/><rect x="36.500" y="74.500" width="103" height="65" rx="13.500" fill="none" stroke="#ffd6a8" stroke-opacity=".28"/>
  ${side === 'front' ? LENS : BACK}
</svg>`;
