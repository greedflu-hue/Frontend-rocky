import { memo, type ReactNode } from 'react';
import type { Identity } from './identity';

/* Each brand's backdrop, 1600 x 900 and held to the bottom edge. The 3D shelf hides about y 625-710, so things stand behind it or lie below it.
   Parts marked sc-l, sc-r and sc-b slide in from that side when their brand is chosen. */

const rock = (x: number, scale: number, flip = 1) => <g transform={`translate(${x} 520) scale(${scale * flip} ${scale})`}>
  <path fill="#2f5277" d="M-150 0 L-138 -34 L-112 -52 L-96 -98 L-70 -122 L-52 -170 L-30 -186 L-8 -150 L14 -138 L30 -92 L62 -74 L84 -34 L118 -20 L134 0Z" />
  <path fill="#47719b" d="M-30 -186 L-8 -150 L14 -138 L30 -92 L62 -74 L84 -34 L118 -20 L134 0 L20 0 L-6 -52 L-18 -104Z" />
  <path fill="#6d96bb" d="M14 -138 L30 -92 L62 -74 L84 -34 L60 -44 L34 -60 L18 -96Z" />
  <path fill="#1f3c5b" d="M-150 0 L-138 -34 L-112 -52 L-104 -20 L-84 0Z" />
  <path fill="#2f5277" opacity=".2" d="M-150 6 L134 6 L88 26 L40 32 L8 62 L-34 74 L-64 40 L-110 28Z" />
</g>;
const wave = (y: number, height: number, fill: string, step: number) => <path className="sc-sway" fill={fill}
  d={`M-200 ${y} ${Array.from({ length: Math.ceil(2000 / step) }, (_, i) => `q${step / 4} ${-height} ${step / 2} 0 t${step / 2} 0`).join(' ')} V900 H-200Z`} />;

const sea = <>
  <defs><linearGradient id="sea-sky" x2="0" y2="1"><stop stopColor="#ffffff" /><stop offset="1" stopColor="#deeef7" /></linearGradient></defs>
  <rect y="-900" width="1600" height="1420" fill="url(#sea-sky)" />
  <g className="sc-l sc-m">{rock(300, 1.05)}{rock(505, .56, -1)}</g><g className="sc-r">{rock(1330, .8, -1)}</g>
  <g className="sc-b"><rect y="520" width="1600" height="400" fill="#cfe5f1" />{wave(566, 9, '#c0dcec', 340)}{wave(742, 12, '#b0d2e6', 420)}{wave(838, 12, '#9fc7df', 380)}</g>
  <g fill="#2f5277" fontFamily='"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif' fontSize="24" textAnchor="middle" opacity=".75">
    {[...'독도토너'].map((letter, i) => <text key={i} x="1502" y={306 + i * 36}>{letter}</text>)}{[...'1025'].map((letter, i) => <text key={i} x="1542" y={306 + i * 36}>{letter}</text>)}</g>
</>;

const files: [string, number, number, number][] = [['Noni', 40, 372, -2], ['Cica', 300, 446, 1.5], ['Dual Barrier', 560, 436, -1], ['Vita-A', 830, 462, 1], ['Pore', 1080, 432, -1.5], ['Oil Control', 1320, 376, 2]];
const leaf = (x: number, y: number, turn: number, size: number) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
  <path fill="#a9c94a" d="M0 0C34 -52 118 -66 190 -8C122 44 40 46 0 0Z" /><path fill="#8fb233" d="M0 0C60 -6 120 -10 190 -8C122 44 40 46 0 0Z" />
  <path fill="none" stroke="#e8f1c4" strokeWidth="2.5" d="M4 0C60 -6 120 -10 180 -8M48 -4L74 -34M88 -7L116 -36M52 -3L84 24M96 -7L126 18" /></g>;
const lab = <>
  <defs><pattern id="lab-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#dfe5cd" /></pattern></defs>
  <rect y="-900" width="1600" height="1800" fill="url(#lab-grid)" />
  {files.map(([name, x, y, turn], i) => <g key={name} className={i < 3 ? 'sc-l sc-m' : 'sc-r'}><g transform={`rotate(${turn} ${x + 120} 640)`}>
    <path fill="#fff" stroke="#d3dabc" strokeWidth="2" d={`M${x} 700V${y + 34}H${x + 18}V${y + 12}q0 -12 12 -12H${x + 158}q12 0 12 12V${y + 34}H${x + 250}V700Z`} />
    <rect x={x + 1} y={y + 35} width="248" height="22" fill={i % 2 ? '#e4ec9f' : '#d3e24f'} /><text x={x + 94} y={y + 25} textAnchor="middle" fontSize="20" fontWeight="600" fill="#33420f">{name}</text></g></g>)}
  <g className="sc-l sc-low">{leaf(-50, 868, -14, 1.1)}{leaf(-40, 896, 4, 1)}</g><g className="sc-r sc-low"><g transform="matrix(-1 0 0 1 1600 0)">{leaf(-50, 866, -14, 1.1)}{leaf(-40, 898, 4, 1)}</g></g>
</>;

const metal = <>
  <defs>
    <linearGradient id="metal-rib"><stop stopColor="#c9c5d3" /><stop offset=".3" stopColor="#f3f1f7" /><stop offset=".62" stopColor="#dedae6" /><stop offset="1" stopColor="#c3bfce" /></linearGradient>
    <pattern id="metal-wall" width="64" height="10" patternUnits="userSpaceOnUse"><rect width="64" height="10" fill="url(#metal-rib)" /></pattern>
    <linearGradient id="metal-band"><stop stopColor="#8c79ad" /><stop offset=".3" stopColor="#efeaf8" /><stop offset=".55" stopColor="#7a5aa6" /><stop offset="1" stopColor="#c9bbe0" /></linearGradient>
    <linearGradient id="metal-fade" x2="0" y2="1"><stop stopColor="#e6e3ec" stopOpacity=".72" /><stop offset=".55" stopColor="#e6e3ec" stopOpacity=".25" /><stop offset=".8" stopColor="#dcd6e8" stopOpacity=".82" /></linearGradient>
    <radialGradient id="metal-pearl" cx=".35" cy=".3"><stop stopColor="#e9dcff" /><stop offset=".45" stopColor="#8a5cc4" /><stop offset="1" stopColor="#431d72" /></radialGradient>
  </defs>
  <rect y="-900" width="1600" height="1800" fill="url(#metal-wall)" /><rect y="-900" width="1600" height="1800" fill="url(#metal-fade)" />
  <path className="sc-l" fill="url(#metal-band)" opacity=".85" d="M-60 640C260 610 420 470 760 452C1120 434 1330 330 1660 60V112C1350 372 1140 480 770 500C450 516 280 660 -60 700Z" />
  <g className="sc-r sc-bob sc-low" fill="url(#metal-pearl)"><circle cx="1510" cy="836" r="40" /><circle cx="1576" cy="862" r="20" /><circle cx="1440" cy="866" r="14" /></g>
  <g className="sc-l sc-bob sc-low" fill="url(#metal-pearl)"><circle cx="104" cy="838" r="36" /><circle cx="36" cy="856" r="18" /><circle cx="172" cy="868" r="13" /></g>
</>;

const smear = (d: string, color: string, shine: string, width: number) => <g fill="none" strokeLinecap="round">
  <path d={d} stroke={color} strokeWidth={width} />
  {[-.34, -.12, .1, .33].map((shift, i) => <path key={shift} d={d} stroke={i % 2 ? shine : '#00000055'} strokeWidth={width * (i % 2 ? .05 : .035)} transform={`translate(0 ${shift * width})`} strokeDasharray={`${420 - i * 60} ${26 + i * 16} 200 40`} />)}</g>;
const lipstick = <>
  <defs><filter id="lip-edge" x="-10%" y="-40%" width="120%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".012 .09" numOctaves="3" seed="4" /><feDisplacementMap in="SourceGraphic" scale="34" /></filter>
    <radialGradient id="lip-light" cx=".5" cy=".42" r=".6"><stop stopColor="#5a3d40" stopOpacity=".75" /><stop offset="1" stopColor="#191516" stopOpacity="0" /></radialGradient></defs>
  <rect width="1600" height="900" fill="url(#lip-light)" />
  <g className="sc-l sc-m"><g filter="url(#lip-edge)">{smear('M-60 470C110 410 260 440 470 372', '#8e1f30', '#d8606c', 104)}</g></g><g className="sc-l sc-low"><g filter="url(#lip-edge)">{smear('M-60 856C10 838 60 862 140 836', '#b4574f', '#eba59a', 62)}</g></g>
  <g className="sc-r"><g filter="url(#lip-edge)">{smear('M1130 420C1290 462 1420 392 1660 428', '#a64a58', '#e59aa3', 98)}</g></g><g className="sc-r sc-low"><g filter="url(#lip-edge)">{smear('M1450 862C1520 836 1580 858 1660 832', '#7a1626', '#c4505f', 62)}</g></g>
</>;

const book = (x: number, y: number, width: number, height: number, color: string, title = '', dark = '#f0dfc0') => <g key={`${x}-${y}`}>
  <rect x={x} y={y} width={width} height={height} rx="4" fill={color} /><path fill="#00000022" d={`M${x} ${y + height - 7}h${width}v3a4 4 0 0 1 -4 4H${x + 4}a4 4 0 0 1 -4 -4Z`} />
  <path stroke={dark} strokeWidth="2" opacity=".65" d={`M${x + 14} ${y + 4}v${height - 8}M${x + 20} ${y + 4}v${height - 8}M${x + width - 14} ${y + 4}v${height - 8}M${x + width - 20} ${y + 4}v${height - 8}`} />
  {title && <text x={x + width / 2} y={y + height / 2 + 7} textAnchor="middle" fontSize="20" fill={dark}>{title}</text>}</g>;
const library = <>
  <defs><linearGradient id="book-wall" x2="0" y2="1"><stop stopColor="#f3eadf" /><stop offset="1" stopColor="#dcc9b3" /></linearGradient></defs>
  <rect y="-900" width="1600" height="1800" fill="url(#book-wall)" />
  <g className="sc-r"><g transform="translate(440 232) scale(.76)"><g fill="none"><rect x="1236" y="120" width="250" height="300" fill="#f8f2e8" stroke="#8a5a3a" strokeWidth="18" /><rect x="1262" y="146" width="198" height="248" stroke="#c9a883" strokeWidth="2" />
    <path stroke="#7a8a66" strokeWidth="4" d="M1362 372C1358 322 1366 280 1360 236M1361 320C1338 306 1326 292 1322 270M1361 300C1384 290 1396 274 1400 254" /></g>
    <path fill="#c98a86" d="M1360 244C1324 236 1318 200 1334 176C1344 186 1350 192 1354 200C1354 186 1358 174 1364 166C1372 176 1374 188 1374 200C1380 190 1386 184 1396 178C1408 206 1396 238 1360 244Z" /></g></g>
  <g fontFamily='"Playfair Display", Georgia, serif' fontStyle="italic">
    <g className="sc-l sc-m">{book(236, 338, 226, 40, '#4b5a48', 'Alice')}{book(206, 378, 270, 46, '#7d3a34', 'Peter & Wendy')}{book(226, 424, 240, 38, '#c9a06b', 'Le Chat Botte', '#3b2418')}{book(196, 462, 288, 50, '#3d2a22', 'Snow White')}{book(214, 512, 262, 42, '#8c6a4a', 'Gumiho')}{book(190, 554, 300, 52, '#5b2f2b', 'Madame Butterfly')}{book(204, 606, 276, 100, '#a47c55')}</g>
    <g className="sc-r">{book(1096, 446, 210, 38, '#7d3a34', 'Thumbelina')}{book(1076, 484, 246, 46, '#33403a', 'Wooncho')}{book(1090, 530, 224, 40, '#c9a06b')}{book(1066, 570, 268, 130, '#3d2a22')}</g></g>
  <g className="sc-b" stroke="#8a6a4e" opacity=".55"><path d="M0 728H1600M0 734H1600" /></g>
  <g className="sc-b sc-low" fill="#fbf5ea" stroke="#b79a7a" strokeWidth="2"><g transform="translate(120 842) rotate(-6)"><path d="M0 0C-34 -26 -78 -28 -122 -14V34C-78 22 -34 24 0 46C34 24 78 22 122 34V-14C78 -28 34 -26 0 0V46" /><path fill="none" d="M-104 0C-70 -8 -40 -4 -16 10M-104 14C-70 6 -40 10 -16 24M104 0C70 -8 40 -4 16 10M104 14C70 6 40 10 16 24" /></g>
    <g transform="translate(1496 846) rotate(5)"><path d="M0 0C-34 -26 -78 -28 -122 -14V34C-78 22 -34 24 0 46C34 24 78 22 122 34V-14C78 -28 34 -26 0 0V46" /></g></g>
</>;

const cherry = (x: number, y: number, r: number) => <g transform={`translate(${x} ${y}) scale(${r / 50})`}>
  <path fill="none" stroke="#5d8a2f" strokeWidth="6" strokeLinecap="round" d="M0 -40C6 -86 26 -112 58 -130" /><path fill="#78a83c" d="M58 -130C84 -160 128 -158 146 -132C120 -112 84 -110 58 -130Z" />
  <circle r="50" fill="#d3202c" /><path fill="#a9101c" d="M46 -20A50 50 0 0 1 -34 37C10 44 44 20 46 -20Z" /><ellipse cx="-18" cy="-20" rx="13" ry="8" fill="#fff" opacity=".75" transform="rotate(-35 -18 -20)" /><path fill="none" stroke="#8c0a15" strokeWidth="5" strokeLinecap="round" d="M-12 -41Q0 -33 12 -42" /></g>;
const beads = [[0, 0], [-24, -8], [24, -8], [-12, -26], [12, -26], [-36, -32], [36, -32], [0, -46], [-24, -50], [24, -50], [-12, 16], [12, 16], [0, 34]];
const raspberry = (x: number, y: number, size: number, turn: number) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
  <path fill="#78a83c" d="M0 -58L-34 -78L-20 -58L-46 -54L0 -44L46 -54L20 -58L34 -78Z" />{beads.map(([cx, cy], i) => <g key={i}><circle cx={cx} cy={cy} r="17" fill={i % 3 ? '#c81f4b' : '#dd3a62'} /><circle cx={cx - 5} cy={cy - 6} r="4" fill="#ffd3de" /></g>)}</g>;
/* "eqqualberry" in braille, each cell as its raised dots (1-3 left column, 4-6 right). */
const braille = ['15', '12345', '12345', '136', '1', '123', '12', '15', '1235', '1235', '13456'];
const fruit = <>
  <defs><radialGradient id="fruit-sun" cx=".5" cy=".4" r=".7"><stop stopColor="#fff6cf" /><stop offset="1" stopColor="#ffd94f" /></radialGradient></defs>
  <rect y="-900" width="1600" height="900" fill="#ffd94f" /><rect width="1600" height="900" fill="url(#fruit-sun)" />
  <g className="sc-l"><path fill="#f7a934" opacity=".55" d="M-20 640C60 560 90 470 210 452C330 436 352 520 452 520C540 520 640 700 760 900H-20Z" /></g><g className="sc-l sc-m">{cherry(292, 470, 62)}{cherry(392, 540, 52)}</g>
  <g className="sc-r"><path fill="#f58ba2" opacity=".5" d="M880 900C1010 590 1130 600 1190 530C1260 452 1370 440 1450 500C1530 556 1570 560 1620 540V900Z" />{raspberry(1150, 520, 1.25, -14)}{raspberry(1345, 470, 1, 12)}</g>
  <g className="sc-l sc-bob sc-low">{raspberry(84, 846, .62, -18)}{raspberry(166, 868, .42, 20)}</g><g className="sc-r sc-bob sc-low">{raspberry(1520, 846, .62, 16)}{raspberry(1438, 868, .42, -14)}</g>
  <g className="sc-b sc-dots" fill="#c97700">{braille.map((dots, cell) => [1, 2, 3, 4, 5, 6].map((dot) => <circle key={`${cell}${dot}`} cx={602 + cell * 38 + (dot > 3 ? 14 : 0)} cy={244 + ((dot - 1) % 3) * 12} r={dots.includes(String(dot)) ? 4.2 : 1.4} />))}</g>
</>;

const cube = (x: number, y: number, size: number, turn = 0, red = false) => <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size / 100})`} strokeLinejoin="round" strokeWidth="10">
  <path fill={red ? '#e2505a' : '#fffdfb'} stroke={red ? '#e2505a' : '#fffdfb'} d="M0 -50L84 -8L0 34L-84 -8Z" /><path fill={red ? '#c41e26' : '#f7e3df'} stroke={red ? '#c41e26' : '#f7e3df'} d="M-84 2L0 44V132L-84 90Z" /><path fill={red ? '#9c141b' : '#ecc7c3'} stroke={red ? '#9c141b' : '#ecc7c3'} d="M84 2L0 44V132L84 90Z" />
  <g fill={red ? '#8e1219' : '#dba9a4'} opacity=".5"><circle cx="-52" cy="44" r="3" /><circle cx="-28" cy="78" r="3" /><circle cx="-60" cy="76" r="2.4" /><circle cx="36" cy="70" r="3" /><circle cx="58" cy="42" r="2.4" /><circle cx="-12" cy="-10" r="2.4" /><circle cx="22" cy="6" r="2.4" /></g></g>;
const cubes = <>
  <defs><radialGradient id="cube-light" cx=".5" cy=".38" r=".7"><stop stopColor="#fdebe9" /><stop offset="1" stopColor="#f3bfbd" /></radialGradient></defs>
  <rect y="-900" width="1600" height="900" fill="#f3bfbd" /><rect width="1600" height="900" fill="url(#cube-light)" />
  <g className="sc-l sc-m">{cube(300, 560, 82)}{cube(442, 566, 82)}{cube(371, 456, 82, 0, true)}</g><g className="sc-r">{cube(1150, 566, 82, 0, true)}{cube(1292, 560, 82)}{cube(1221, 456, 82)}</g>
  <g className="sc-l sc-bob">{cube(104, 262, 44, -18)}{cube(196, 372, 28, 24, true)}</g><g className="sc-r sc-bob">{cube(1486, 268, 48, 16)}{cube(1396, 372, 26, -20)}</g>
  <g className="sc-l sc-low">{cube(66, 826, 60)}{cube(172, 842, 48, 0, true)}</g><g className="sc-r sc-low">{cube(1536, 824, 62, 0, true)}{cube(1428, 842, 48)}</g>
</>;

const scenes: Record<string, ReactNode> = { roundlab: sea, celimax: lab, bioheal: metal, laka: lipstick, dinto: library, eqqualberry: fruit, shugar: cubes };

/** Every brand's backdrop, stacked; only the chosen one shows, so changing brand is a fade rather than a swap. */
export const BrandScenes = memo(function BrandScenes({ keys, chosen }: { keys: string; chosen?: string }) {
  return <div className="brand-scenes" aria-hidden="true">{keys.split(' ').filter((key) => scenes[key]).map((key) =>
    <svg key={key} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" data-on={key === chosen}>{scenes[key]}</svg>)}</div>;
});

/** What makes this brand look like itself, for whoever plans its content. */
export function BrandIdentity({ name, look }: { name: string; look: Identity }) {
  return <section className="brand-look" data-brand={look.key} data-dark={look.dark}>
    <div className="brand-look__art" style={{ backgroundColor: look.background }} aria-hidden="true"><svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">{scenes[look.key]}</svg><span className="brand-word">{name}</span></div>
    <div><h2>ตัวตนของ {name}</h2><p>{look.motto}</p>
      <dl>{look.look.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
        <div><dt>สี</dt><dd className="brand-look__colors">{look.colors.map(([color, value]) => <span key={color}><i style={{ backgroundColor: value }} />{color}</span>)}</dd></div></dl>
      <p className="brand-look__note">สังเกตจาก<a href={look.source} target="_blank" rel="noreferrer noopener">เว็บและช่องทางของแบรนด์</a> ภาพวาดขึ้นใหม่ ไม่ใช่ภาพหรือโลโก้ของแบรนด์</p></div>
  </section>;
}
