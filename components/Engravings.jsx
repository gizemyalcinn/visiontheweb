// Gravür tarzı çizgi çizimler: tek renk, tarama dokulu. Pulların içinde kullanılır.
const INK = '#2A1659';

function Hatch({ id, angle = 45, gap = 3.2, w = 0.9 }) {
  return (
    <pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <line x1="0" y1="0" x2="0" y2={gap} stroke={INK} strokeWidth={w} />
    </pattern>
  );
}

/* Büyük pul: tepelerin ardından doğan güneş, önde bir pencere pervazı ve bir fincan */
export function DawnEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 320 220" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <Hatch id="dh1" angle={0} gap={3.4} w={0.8} />
        <Hatch id="dh2" angle={-35} gap={3} w={0.9} />
        <Hatch id="dh3" angle={35} gap={2.4} w={1} />
        <clipPath id="dclip"><rect x="0" y="0" width="320" height="220" /></clipPath>
      </defs>
      <g clipPath="url(#dclip)">
        {/* güneş ışınları */}
        {Array.from({ length: 19 }).map((_, i) => {
          const a = Math.PI + (i / 18) * Math.PI;
          const L = i % 2 ? 92 : 118, r = (v) => Math.round(v * 100) / 100;
          return <line key={i} x1={r(160 + Math.cos(a) * 52)} y1={r(128 + Math.sin(a) * 52)} x2={r(160 + Math.cos(a) * L)} y2={r(128 + Math.sin(a) * L)} strokeWidth="1.1" />;
        })}
        <circle cx="160" cy="128" r="40" strokeWidth="1.6" />
        <path d="M120 128a40 40 0 0 1 80 0" fill="#FFE27A" stroke="none" />
        <circle cx="160" cy="128" r="40" strokeWidth="1.6" />
        {/* güneşin yüzü */}
        <path d="M148 104 v5 M172 104 v5" strokeWidth="2.6" />
        <path d="M146 115 C152 122 168 122 174 115" strokeWidth="1.8" />
        {/* uzak tepe */}
        <path d="M-5 150 C40 118 80 122 120 136 S210 112 250 124 S300 132 330 120 L330 230 L-5 230Z" fill="#FFF6E4" strokeWidth="1.5" />
        <path d="M-5 150 C40 118 80 122 120 136 S210 112 250 124 S300 132 330 120 L330 230 L-5 230Z" fill="url(#dh2)" stroke="none" opacity=".7" />
        {/* yakın tepe */}
        <path d="M-5 186 C50 160 110 168 160 178 S260 156 330 170 L330 230 L-5 230Z" fill="#FFF6E4" strokeWidth="1.6" />
        <path d="M-5 186 C50 160 110 168 160 178 S260 156 330 170 L330 230 L-5 230Z" fill="url(#dh3)" stroke="none" opacity=".85" />
        {/* yol */}
        <path d="M150 230 C156 206 170 192 196 180" strokeWidth="1.4" fill="none" />
        <path d="M176 230 C178 210 188 196 204 182" strokeWidth="1.4" fill="none" />
        {/* kuşlar */}
        <path d="M70 70 q6 -6 12 0 q6 -6 12 0" strokeWidth="1.3" />
        <path d="M232 58 q5 -5 10 0 q5 -5 10 0" strokeWidth="1.3" />
      </g>
    </svg>
  );
}

/* deniz: dalgalar ve yelken */
export function SeaEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="sh1" angle={-40} gap={2.6} w={0.8} /></defs>
      <circle cx="84" cy="34" r="13" strokeWidth="1.3" />
      <path d="M71 34a13 13 0 0 0 26 0" fill="url(#sh1)" stroke="none" />
      <path d="M44 74 L44 30 L66 72 Z" fill="url(#sh1)" strokeWidth="1.3" />
      <path d="M40 74 L28 44 L40 34" strokeWidth="1.3" />
      <path d="M26 76 h44 l-6 8 h-32 z" strokeWidth="1.3" fill="#FFF6E4" />
      {[90, 98, 106, 114].map((y, i) => (
        <path key={y} d={`M${-4 + i * 3} ${y} q7 -5 14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0`} strokeWidth="1.1" />
      ))}
    </svg>
  );
}

/* ilk maraton: kurdeleli madalya */
export function ShoeEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="rh1" angle={45} gap={2.6} w={0.8} /><Hatch id="rh2" angle={-45} gap={2.6} w={0.8} /></defs>
      <path d="M36 10 L56 58 L66 52 L48 10 Z" fill="url(#rh1)" strokeWidth="1.3" />
      <path d="M84 10 L64 58 L54 52 L72 10 Z" fill="#FFF6E4" strokeWidth="1.3" />
      <path d="M84 10 L64 58 L54 52 L72 10 Z" fill="url(#rh2)" stroke="none" opacity=".5" />
      <circle cx="60" cy="80" r="26" fill="#FFF6E4" strokeWidth="1.5" />
      <circle cx="60" cy="80" r="19" strokeWidth="1.1" />
      <path d="M60 66 l4 9 h9.5 l-7.7 5.6 3 9.2 -8.8 -5.6 -8.8 5.6 3 -9.2 -7.7 -5.6 h9.5 z" fill="url(#rh1)" strokeWidth="1.1" />
    </svg>
  );
}

/* kendi atölyem: tezgâhta seramik vazo ve kupa */
export function StudioEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="ph1" angle={-50} gap={2.6} w={0.8} /><Hatch id="ph2" angle={0} gap={3} w={0.7} /></defs>
      <path d="M46 28 h20 M48 28 C48 40 36 48 36 66 C36 82 44 92 56 92 C68 92 76 82 76 66 C76 48 64 40 64 28" fill="#FFF6E4" strokeWidth="1.4" />
      <path d="M62 34 C66 44 74 52 74 66 C74 80 68 88 60 90" fill="none" stroke="none" />
      <path d="M60 40 C66 48 74 54 74 68 C74 82 68 90 58 91 C66 84 68 74 66 64 C64 54 60 48 60 40 Z" fill="url(#ph1)" stroke="none" />
      <path d="M38 62 h36" strokeWidth="1" />
      <path d="M82 72 h18 v20 h-18 z" fill="#FFF6E4" strokeWidth="1.3" />
      <path d="M100 76 c8 0 8 12 0 12" strokeWidth="1.3" />
      <path d="M86 66 c-2 -4 2 -6 0 -10 M94 66 c-2 -4 2 -6 0 -10" strokeWidth="1" />
      <path d="M10 92 h100" strokeWidth="1.4" />
      <rect x="10" y="92" width="100" height="12" fill="url(#ph2)" stroke="none" />
    </svg>
  );
}

/* adım pulları için küçük çizimler */
export function SheetEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="eh1" angle={45} gap={2.6} w={0.8} /></defs>
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={22 + c * 27} y={22 + r * 27} width="22" height="22" fill={(r + c) % 3 === 0 ? 'url(#eh1)' : '#FFF6E4'} strokeWidth="1.2" strokeDasharray={(r + c) % 2 ? '0' : '2 2'} />
      )))}
    </svg>
  );
}
export function ScissorsEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="ch1" angle={-45} gap={2.4} w={0.8} /></defs>
      <path d="M14 94 L104 94" strokeWidth="1.1" strokeDasharray="4 4" />
      <circle cx="34" cy="76" r="11" fill="url(#ch1)" strokeWidth="1.4" />
      <circle cx="34" cy="44" r="11" fill="url(#ch1)" strokeWidth="1.4" />
      <path d="M43 70 L98 40 M43 50 L98 80" strokeWidth="1.6" />
      <circle cx="56" cy="60" r="2" fill={INK} />
    </svg>
  );
}
export function EnvelopeEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="nh1" angle={30} gap={2.6} w={0.8} /></defs>
      <rect x="16" y="34" width="88" height="58" fill="#FFF6E4" strokeWidth="1.4" />
      <path d="M16 34 L60 68 L104 34" strokeWidth="1.3" />
      <path d="M16 92 L50 62 M104 92 L70 62" strokeWidth="1" />
      <rect x="80" y="40" width="18" height="20" fill="url(#nh1)" strokeWidth="1.1" />
      <path d="M26 46 h28 M26 52 h20" strokeWidth="1" />
    </svg>
  );
}
