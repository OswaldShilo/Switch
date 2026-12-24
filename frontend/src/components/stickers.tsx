import type { ReactNode } from 'react';

// Original drawings of everyday Indian money things, cut out like stickers. No real bank, app or card brands.
// Each one is decoration, so screen readers skip it. Gradient ids are per drawing: use each sticker once on a page.

const INK = '#12281f';
const spokes = Array.from({ length: 24 }, (_, i) => i * 15);

/** `cut` is the outline of the drawing: a wide white edge around it makes the die-cut border. */
function Sticker({ w, h, cut, className = '', children }: { w: number; h: number; cut: ReactNode; className?: string; children: ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox={`-12 -12 ${w + 24} ${h + 24}`}
      className={`pointer-events-none drop-shadow-[0_5px_5px_rgba(6,26,19,0.38)] select-none ${className}`}
    >
      <g fill="#fff" stroke="#fff" strokeWidth={14} strokeLinejoin="round">{cut}</g>
      {children}
    </svg>
  );
}

function Note({ base, dark, light, value }: { base: string; dark: string; light: string; value: string }) {
  return (
    <>
      <rect width="230" height="104" rx="4" fill={base} />
      <path d="M0 0h72l-34 104H0z" fill={light} opacity=".55" />
      <path d="M176 0h54v104h-82z" fill={dark} opacity=".16" />
      <g fill="none" stroke={dark} strokeWidth=".9" opacity=".55">
        {[46, 40, 34, 28].map((r) => <ellipse key={r} cx="115" cy="52" rx={r * 1.25} ry={r} />)}
      </g>
      <g stroke={dark} strokeWidth="1.6">
        {spokes.map((a) => <path key={a} d="M115 45v-14" transform={`rotate(${a} 115 52)`} />)}
      </g>
      <circle cx="115" cy="52" r="22" fill="none" stroke={dark} strokeWidth="2.6" />
      <circle cx="115" cy="52" r="6" fill={dark} />
      <path d="M170 0v104" stroke="#e9efe9" strokeWidth="4" strokeDasharray="9 5" />
      <path d="M170 0v104" stroke={dark} strokeWidth="1" strokeDasharray="9 5" opacity=".6" />
      <rect x="5" y="5" width="220" height="94" rx="2" fill="none" stroke={dark} strokeWidth="1.2" opacity=".7" />
      <g fill={dark} fontWeight="800">
        <text x="12" y="29" fontSize="21">₹{value}</text>
        <text x="218" y="92" fontSize="25" textAnchor="end">₹{value}</text>
        <text x="12" y="92" fontSize="9" letterSpacing="1">SAMPLE</text>
      </g>
    </>
  );
}

export function Notes({ className }: { className?: string }) {
  const at = ['translate(14 66) rotate(-17)', 'translate(24 44) rotate(-6)', 'translate(42 24) rotate(6)'];
  return (
    <Sticker w={276} h={168} className={className} cut={at.map((t) => <rect key={t} width="230" height="104" rx="4" transform={t} />)}>
      <g transform={at[0]}><Note base="#b3a8dc" dark="#4b3d85" light="#d8d0f2" value="100" /></g>
      <path d="M0 0h230v104H0z" transform="translate(21 48) rotate(-6)" opacity=".25" />
      <g transform={at[1]}><Note base="#f4b04a" dark="#8a4a06" light="#ffd894" value="200" /></g>
      <path d="M0 0h230v104H0z" transform="translate(39 29) rotate(6)" opacity=".25" />
      <g transform={at[2]}><Note base="#b4bfae" dark="#3a4a3c" light="#dce4d6" value="500" /></g>
    </Sticker>
  );
}

export function Coins({ className }: { className?: string }) {
  const stack = [96, 80, 64, 48];
  return (
    <Sticker
      w={176}
      h={134}
      className={className}
      cut={<><path d="M4 50a46 17 0 0 1 92 0v64a46 17 0 0 1-92 0z" /><circle cx="126" cy="86" r="46" /></>}
    >
      <defs>
        <linearGradient id="coin-edge"><stop offset="0" stopColor="#a86f14" /><stop offset=".35" stopColor="#f7d675" /><stop offset="1" stopColor="#8f5a0c" /></linearGradient>
        <linearGradient id="coin-brass" x2="1" y2="1"><stop offset="0" stopColor="#ffe59a" /><stop offset="1" stopColor="#c98a1e" /></linearGradient>
        <linearGradient id="coin-steel" x2="1" y2="1"><stop offset="0" stopColor="#fbfcfc" /><stop offset="1" stopColor="#a3adb0" /></linearGradient>
      </defs>
      {stack.map((y) => (
        <g key={y}>
          <path d={`M4 ${y}v16a46 17 0 0 0 92 0v-16z`} fill="url(#coin-edge)" />
          <path d={`M4 ${y + 16}a46 17 0 0 0 92 0`} fill="none" stroke="#6d430a" strokeWidth="1.5" />
          <ellipse cx="50" cy={y} rx="46" ry="17" fill="url(#coin-brass)" stroke="#a86f14" />
        </g>
      ))}
      <ellipse cx="50" cy="48" rx="36" ry="12" fill="none" stroke="#a86f14" strokeWidth="1.5" />
      <text x="50" y="55" fontSize="20" fontWeight="800" textAnchor="middle" fill="#8f5a0c" transform="matrix(1.3 0 0 .8 -15 11)">₹</text>
      <circle cx="122" cy="89" r="46" opacity=".28" />
      <circle cx="126" cy="86" r="46" fill="url(#coin-brass)" stroke="#a86f14" strokeWidth="1.5" />
      <circle cx="126" cy="86" r="31" fill="url(#coin-steel)" stroke="#87650f" strokeWidth="1.5" />
      <g stroke="#a86f14" strokeWidth="2.4" strokeLinecap="round">
        {spokes.map((a) => <path key={a} d="M126 49v-3.5" transform={`rotate(${a} 126 86)`} />)}
      </g>
      <text x="126" y="98" fontSize="34" fontWeight="800" textAnchor="middle" fill="#59666a">10</text>
      <path d="M92 66a40 40 0 0 1 28-20" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </Sticker>
  );
}

export function DebitCard({ className }: { className?: string }) {
  return (
    <Sticker w={214} h={135} className={className} cut={<rect width="214" height="135" rx="11" />}>
      <defs>
        <linearGradient id="card-face" x2="1" y2="1"><stop offset="0" stopColor="#ff9d7c" /><stop offset="1" stopColor="#e85f3a" /></linearGradient>
        <linearGradient id="card-chip" x2="1" y2="1"><stop offset="0" stopColor="#fff0bd" /><stop offset="1" stopColor="#d09a2c" /></linearGradient>
        <clipPath id="card-shape"><rect width="214" height="135" rx="11" /></clipPath>
      </defs>
      <g clipPath="url(#card-shape)">
        <rect width="214" height="135" fill="url(#card-face)" />
        <circle cx="196" cy="128" r="84" fill="#b93d1e" opacity=".35" />
        <circle cx="222" cy="142" r="66" fill="#7d2410" opacity=".28" />
        <path d="M0 0h96L30 135H0z" fill="#fff" opacity=".12" />
      </g>
      <text x="16" y="29" fontSize="15" fontWeight="700" fill="#fff">Debit card</text>
      <rect x="17" y="46" width="35" height="27" rx="5" fill="url(#card-chip)" stroke="#94681a" strokeWidth="1.2" />
      <path d="M17 55h11v9H17M52 55H41v9h11M28 46v27M41 46v27" fill="none" stroke="#94681a" strokeWidth="1.2" />
      <g fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round">
        <path d="M63 54q5 6 0 12M70 50q8 10 0 20M77 46q11 14 0 28" />
      </g>
      <text x="17" y="98" fontSize="17" fontWeight="600" fill="#fff" textLength="180">•••• •••• •••• 2024</text>
      <text x="17" y="120" fontSize="11" fontWeight="600" fill="#fff">YOUR NAME</text>
      <text x="198" y="120" fontSize="11" fontWeight="600" fill="#fff" textAnchor="end">12/30</text>
      <rect x=".7" y=".7" width="212.6" height="133.6" rx="10.5" fill="none" stroke="#fff" strokeWidth="1.4" opacity=".45" />
    </Sticker>
  );
}

const TORN = 'l-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7';

export function RentReceipt({ className }: { className?: string }) {
  const paper = `M0 0h126v164${TORN}z`;
  return (
    <Sticker w={126} h={171} className={className} cut={<path d={paper} />}>
      <path d={paper} fill="#fffdf6" />
      <path d="M96 0h30v164l-9 7-9-7-9 7-9-7z" fill="#d9cfb2" opacity=".35" />
      <path d="M0 0h126v30H0z" fill="#3f7d62" />
      <text x="12" y="21" fontSize="15" fontWeight="800" fill="#fff">Rent receipt</text>
      <g stroke="#b9b29c" strokeWidth="1.4" strokeDasharray="2.5 2.5"><path d="M42 53h72M42 71h72" /></g>
      <g fontSize="10.5" fill={INK}><text x="12" y="52">From</text><text x="12" y="70">Flat</text></g>
      <g fill="none" stroke="#2f55b8" strokeWidth="1.7" strokeLinecap="round">
        <path d="M46 49q4-9 7-1t6-2 6 1 6-2 6 2 9-3M46 67q3-8 6-1t7-2 5 2" />
      </g>
      <text x="12" y="102" fontSize="24" fontWeight="800" fill={INK}>₹14,000</text>
      <path d="M12 111h102" stroke={INK} strokeWidth="1.6" />
      <rect x="78" y="118" width="32" height="36" fill="#e7a3a0" stroke="#fffdf6" strokeWidth="2" strokeDasharray="3 2" />
      <text x="94" y="141" fontSize="17" fontWeight="800" textAnchor="middle" fill="#8b2c2a">₹1</text>
      <path d="M58 146q9-22 13-6t9-6 8 4 9-7 8 4 11-6" fill="none" stroke="#2f55b8" strokeWidth="2" strokeLinecap="round" />
      <text x="12" y="146" fontSize="10.5" fill={INK}>Signed</text>
    </Sticker>
  );
}

export function PowerBill({ className }: { className?: string }) {
  return (
    <Sticker
      w={190}
      h={176}
      className={className}
      cut={<><rect width="128" height="172" rx="3" /><path d="M146 68a34 34 0 0 1 20 61v26a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14v-26a34 34 0 0 1 20-61z" /></>}
    >
      <defs>
        <radialGradient id="bulb-glass" cx=".38" cy=".34" r=".8"><stop offset="0" stopColor="#fffbe0" /><stop offset=".55" stopColor="#ffdc5e" /><stop offset="1" stopColor="#eda01c" /></radialGradient>
        <linearGradient id="bulb-cap"><stop offset="0" stopColor="#8b979b" /><stop offset=".4" stopColor="#eef2f3" /><stop offset="1" stopColor="#76848a" /></linearGradient>
      </defs>
      <rect width="128" height="172" rx="3" fill="#f8fbff" />
      <path d="M0 0h128v36H0z" fill="#2f5fb3" />
      <path d="M19 6 9 20h8l-3 11 12-15h-8l3-10z" fill="#ffcb47" />
      <text x="34" y="23" fontSize="14" fontWeight="800" fill="#fff">Electricity</text>
      <text x="12" y="56" fontSize="10.5" fill={INK}>Units used</text>
      <g fill="#8fb0e3">
        {[16, 22, 19, 30, 36, 27].map((h, i) => <rect key={i} x={12 + i * 17} y={98 - h} width="12" height={h} fill={i === 5 ? '#2f5fb3' : undefined} />)}
      </g>
      <path d="M10 98.500h108" stroke={INK} strokeWidth="1.2" />
      <text x="12" y="118" fontSize="10.5" fill={INK}>Amount due</text>
      <text x="12" y="140" fontSize="21" fontWeight="800" fill={INK}>₹1,562</text>
      <g fill={INK}>
        {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2].map((w, i) => <rect key={i} x={12 + i * 6} y="149" width={w} height="14" />)}
      </g>
      <path d="M142 70a34 34 0 0 0-20 61v24a14 14 0 0 0 6 11V72z" opacity=".12" />
      <path d="M146 68a34 34 0 0 1 20 61v6h-40v-6a34 34 0 0 1 20-61z" fill="url(#bulb-glass)" stroke="#c77f12" strokeWidth="1.4" />
      <path d="M138 134v-22l-6-9 7 4 7-5 7 5 7-4-6 9v22" fill="none" stroke="#b0620a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M121 92q5-13 17-16" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M126 135h40v20a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="url(#bulb-cap)" />
      <path d="M126 143l40-3M126 151l40-3M128 159l37-3" stroke="#5c696e" strokeWidth="1.8" />
    </Sticker>
  );
}

const QR = 21;
const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
/** Looks like a payment code but holds no data, so scanning it does nothing. */
const qrDots = Array.from({ length: QR * QR }, (_, i) => [i % QR, Math.floor(i / QR)]).filter(
  ([x, y]) => !inFinder(x, y) && (x * 7 + y * 13 + x * y * 5 + ((x * x) ^ (y * 3))) % 5 < 2,
);

export function ShopQr({ className }: { className?: string }) {
  return (
    <Sticker w={132} h={178} className={className} cut={<path d="M8 0h116v156h8v22H0v-22h8z" />}>
      <path d="M0 156h132v22H0z" fill="#8b5a33" />
      <path d="M0 156h132v6H0z" fill="#c08a58" />
      <rect x="8" width="116" height="158" rx="6" fill="#1f5a45" />
      <text x="66" y="23" fontSize="15" fontWeight="800" fill="#fff6dc" textAnchor="middle">Scan to pay</text>
      <rect x="17" y="33" width="98" height="98" rx="4" fill="#fff" />
      <g transform="translate(24 40) scale(4)" fill={INK}>
        {qrDots.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1.03" height="1.03" />)}
        {[[0, 0], [14, 0], [0, 14]].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
            <path fillRule="evenodd" d="M0 0h7v7H0zM1 1v5h5V1z" />
            <path d="M2 2h3v3H2z" />
          </g>
        ))}
      </g>
      <text x="66" y="149" fontSize="11.5" fontWeight="600" fill="#ffcb47" textAnchor="middle">Kirana store</text>
      <path d="M92 0h26a6 6 0 0 1 6 6v40L62 158H26z" fill="#fff" opacity=".1" />
    </Sticker>
  );
}

export function Calendar({ className }: { className?: string }) {
  return (
    <Sticker w={150} h={160} className={className} cut={<path d="M6 12h138a6 6 0 0 1 6 6v136a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6zM30 0h12v14H30zM108 0h12v14h-12z" />}>
      <rect y="12" width="150" height="148" rx="6" fill="#d8d2be" />
      <rect y="12" width="150" height="142" rx="6" fill="#fffdf6" />
      <path d="M0 52V18a6 6 0 0 1 6-6h138a6 6 0 0 1 6 6v34z" fill="#d8432b" />
      <path d="M0 47h150v5H0z" fill="#9f2a17" />
      <text x="75" y="40" fontSize="21" fontWeight="800" fill="#fff" textAnchor="middle">Payday</text>
      {[36, 114].map((x) => (
        <g key={x}>
          <circle cx={x} cy="19" r="5" fill="#6d1a0d" />
          <rect x={x - 3} y="0" width="6" height="21" rx="3" fill="#c5ced1" stroke="#7f8b90" />
        </g>
      ))}
      <g fontSize="13" fontWeight="600" fill="#5d6a62" textAnchor="middle">
        {Array.from({ length: 20 }, (_, i) => (i === 9 ? null : <text key={i} x={19 + (i % 5) * 28} y={74 + Math.floor(i / 5) * 23}>{i + 1}</text>))}
      </g>
      <circle cx="131" cy="92.5" r="13" fill="#ffcb47" />
      <text x="131" y="97.5" fontSize="14" fontWeight="800" fill={INK} textAnchor="middle">₹</text>
      <path d="M118 86q8-14 23-5 9 14-3 22-17 7-22-7 0-8 7-14" fill="none" stroke="#d8432b" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M150 128v20a6 6 0 0 1-6 6h-22z" fill="#d8d2be" />
      <path d="M122 154l6-20 22-6z" fill="#fff" stroke="#cfc8b2" />
    </Sticker>
  );
}

export function Chai({ className }: { className?: string }) {
  return (
    <Sticker w={92} h={124} className={className} cut={<path d="M4 6h84L76 118a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z" />}>
      <defs>
        <linearGradient id="chai-tea"><stop offset="0" stopColor="#8f4f1d" /><stop offset=".4" stopColor="#d58b45" /><stop offset="1" stopColor="#9a5722" /></linearGradient>
        <clipPath id="chai-glass"><path d="M4 6h84L76 118a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z" /></clipPath>
      </defs>
      <g clipPath="url(#chai-glass)">
        <path d="M0 0h92v124H0z" fill="#dcebe6" />
        <path d="M0 32h92v80H0z" fill="url(#chai-tea)" />
        <ellipse cx="46" cy="32" rx="41" ry="7" fill="#e9b27a" />
        <g fill="#fbe3c4"><circle cx="24" cy="32" r="2.5" /><circle cx="31" cy="34.5" r="1.8" /><circle cx="64" cy="33" r="2.5" /></g>
        <g stroke="#fff" strokeWidth="2.5" opacity=".4"><path d="M23 44l5 80M36 44l3 80M56 44l-3 80M69 44l-5 80" /></g>
        <path d="M10 10l10 106h8L18 10z" fill="#fff" opacity=".55" />
        <path d="M0 112h92v12H0z" fill="#fff" opacity=".55" />
      </g>
      <ellipse cx="46" cy="7" rx="42" ry="6" fill="#eef6f3" stroke="#9fb8af" strokeWidth="1.5" />
    </Sticker>
  );
}

function Jacket({ className }: { className?: string }) {
  const body = 'M50 8 28 18Q14 24 10 46L0 112l24 6 6-34v52h84V84l6 34 24-6-10-66q-4-22-18-28L94 8q-22 12-44 0z';
  return (
    <Sticker w={144} h={138} className={className} cut={<path d={body} />}>
      <path d={body} fill="#4d79b8" />
      <path d="M72 14v122h42V84l6 34 24-6-10-66q-4-22-18-28L94 8q-11 6-22 6z" fill="#2f5790" opacity=".6" />
      <path d="M50 8q22 12 44 0l8 14-20 14-10-12-10 12-20-14z" fill="#2c4f85" />
      <path d="M72 24v112" stroke="#1d365e" strokeWidth="2.5" />
      <g fill="none" stroke="#ffcf7a" strokeWidth="1.5" strokeDasharray="4 2.5"><path d="M30 84V44M114 84V44M34 129h34M77 129h33M38 54h24v20l-12 5-12-5zM82 54h24v20l-12 5-12-5zM3 105l22 5M141 105l-22 5M68 28v98" /></g>
      <g fill="#ffcf7a" stroke="#a26a14"><circle cx="77" cy="46" r="3" /><circle cx="77" cy="68" r="3" /><circle cx="77" cy="90" r="3" /><circle cx="77" cy="112" r="3" /><circle cx="50" cy="62" r="2.5" /><circle cx="94" cy="62" r="2.5" /></g>
    </Sticker>
  );
}

function Suitcase({ className }: { className?: string }) {
  return (
    <Sticker w={112} h={150} className={className} cut={<><path d="M36 0h40v34H36z" /><rect y="30" width="112" height="110" rx="14" /><path d="M14 136h18v14H14zM80 136h18v14H80z" /></>}>
      <path d="M40 34V4h32v30" fill="none" stroke="#87949a" strokeWidth="6" strokeLinejoin="round" />
      <path d="M37 3h38" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <rect x="14" y="134" width="18" height="16" rx="5" fill={INK} />
      <rect x="80" y="134" width="18" height="16" rx="5" fill={INK} />
      <rect y="30" width="112" height="110" rx="14" fill="#f0a72e" />
      <path d="M78 30h20a14 14 0 0 1 14 14v82a14 14 0 0 1-14 14H78z" fill="#b96c0c" opacity=".45" />
      <g stroke="#b96c0c" strokeWidth="3.5" strokeLinecap="round"><path d="M22 44v82M39 44v82M56 44v82M73 44v82M90 44v82" /></g>
      <path d="M12 48v60" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".6" />
      <g transform="rotate(-9 56 84)"><rect x="24" y="68" width="62" height="28" rx="4" fill="#d8432b" stroke="#fff" strokeWidth="2.5" /><text x="55" y="88" fontSize="17" fontWeight="800" fill="#fff" textAnchor="middle">GOA</text></g>
    </Sticker>
  );
}

function Phone({ className }: { className?: string }) {
  return (
    <Sticker w={128} h={150} className={className} cut={<><rect width="72" height="146" rx="13" /><rect x="50" y="8" width="72" height="142" rx="13" /></>}>
      <defs><linearGradient id="phone-screen" x2="1" y2="1"><stop offset="0" stopColor="#ffcb47" /><stop offset=".5" stopColor="#ff8a66" /><stop offset="1" stopColor="#7b4fb5" /></linearGradient></defs>
      <rect width="72" height="146" rx="13" fill="#8f9fd0" />
      <rect x="1.5" y="1.5" width="69" height="143" rx="12" fill="none" stroke="#c9d3f2" strokeWidth="2" />
      <rect x="8" y="9" width="34" height="50" rx="10" fill="#6b7bb0" />
      <g fill="#182033" stroke="#c9d3f2" strokeWidth="2"><circle cx="20" cy="22" r="7.5" /><circle cx="20" cy="45" r="7.5" /></g>
      <circle cx="35" cy="21" r="3" fill="#fff6c9" />
      <rect x="46" y="10" width="72" height="140" rx="13" opacity=".25" />
      <rect x="50" y="8" width="72" height="142" rx="13" fill="#182033" />
      <rect x="54" y="12" width="64" height="134" rx="9" fill="url(#phone-screen)" />
      <circle cx="86" cy="20" r="3" fill="#182033" />
      <text x="86" y="58" fontSize="23" fontWeight="800" fill="#fff" textAnchor="middle">9:41</text>
      <path d="M54 108 90 12h26q2 2 2 9L72 146h-9q-9 0-9-9z" fill="#fff" opacity=".16" />
      <path d="M74 140h24" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </Sticker>
  );
}

export const PURCHASE_STICKERS = { Jacket, 'Weekend trip': Suitcase, 'New phone': Phone };
