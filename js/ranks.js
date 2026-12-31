export const TIERS = [
  { name: 'Bronz',     c1: '#e0a06a', c2: '#8a4f24', at: 0 },
  { name: 'Stříbro',   c1: '#eef2f7', c2: '#8794a8', at: 600 },
  { name: 'Zlato',     c1: '#ffe27a', c2: '#c88a04', at: 1800 },
  { name: 'Platina',   c1: '#8ff5e6', c2: '#128c8c', at: 4200 },
  { name: 'Diamant',   c1: '#a8d4ff', c2: '#2f62d9', at: 9000 },
  { name: 'Mistr',     c1: '#d9a8ff', c2: '#6d24c2', at: 18000 },
  { name: 'Velmistr',  c1: '#ff9a9a', c2: '#b3121f', at: 32000 },
  { name: 'Legenda',   c1: '#fff3a0', c2: '#ff3d8b', at: 55000 }
];
const DIVS = ['III', 'II', 'I'];

// Všechny stupně od Bronzu III po Legendu.
export const RANKS = TIERS.flatMap((t, i) => {
  if (i === TIERS.length - 1) return [{ tier: i, label: t.name, at: t.at, stars: 3 }];
  const step = (TIERS[i + 1].at - t.at) / 3;
  return DIVS.map((d, j) => ({ tier: i, label: `${t.name} ${d}`, at: t.at + step * j, stars: j + 1 }));
});

export function rankFor(xp) {
  let index = 0;
  while (index + 1 < RANKS.length && xp >= RANKS[index + 1].at) index++;
  const rank = RANKS[index], next = RANKS[index + 1] || null;
  const progress = next ? (xp - rank.at) / (next.at - rank.at) : 1;
  return { index, rank, next, progress };
}

export function badge(rank) {
  const t = TIERS[rank.tier], id = 'g' + rank.tier;
  const star = x => `<path transform="translate(${x} 86)" d="M0-7 2-2 7-2 3 2 4 7 0 4-4 7-3 2-7-2-2-2Z" fill="#fff"/>`;
  const xs = { 1: [50], 2: [41, 59], 3: [32, 50, 68] }[rank.stars];
  const wings = rank.tier >= 4 ? `<path d="M16 30 2 22l5 30 13 10M84 30l14-8-5 30-13 10" fill="url(#${id})" opacity=".8"/>` : '';
  const crown = rank.tier >= 6 ? `<path d="M32 12 30 0l11 7 9-7 9 7 11-7-2 12Z" fill="url(#${id})"/>` : '';
  return `<svg viewBox="0 0 100 110" role="img" aria-label="${rank.label}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.c1}"/><stop offset="1" stop-color="${t.c2}"/></linearGradient></defs>
    ${wings}${crown}
    <path d="M50 8 86 24v34c0 24-18 38-36 48C32 96 14 82 14 58V24Z" fill="url(#${id})"/>
    <path d="M50 18 77 30v28c0 17-13 28-27 36-14-8-27-19-27-36V30Z" fill="#0f1220" opacity=".55"/>
    <path d="M55 28 34 58h14l-4 22 22-32H52Z" fill="${t.c1}"/>
    ${xs.map(star).join('')}
  </svg>`;
}
