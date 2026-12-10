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

/* hayal et: hilal, kayan yıldız ve küçük yıldızlar */
export function DreamEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="mh1" angle={-40} gap={2.6} w={0.8} /></defs>
      <path d="M40 18 a26 26 0 1 0 22 40 a22 22 0 1 1 -22 -40 Z" fill="url(#mh1)" strokeWidth="1.4" />
      <path d="M84 74 l4.6 9.4 10.4 1.5 -7.5 7.3 1.8 10.3 -9.3 -4.9 -9.3 4.9 1.8 -10.3 -7.5 -7.3 10.4 -1.5 z" fill="#FFE27A" strokeWidth="1.4" />
      <path d="M74 70 L46 88 M78 64 L56 74 M70 78 L52 96" strokeWidth="1.1" />
      <path d="M92 22 v10 M87 27 h10" strokeWidth="1.2" />
      <path d="M100 50 v6 M97 53 h6" strokeWidth="1.1" />
      <circle cx="70" cy="30" r="1.6" fill={INK} stroke="none" />
      <circle cx="22" cy="78" r="1.6" fill={INK} stroke="none" />
      <circle cx="30" cy="102" r="1.3" fill={INK} stroke="none" />
    </svg>
  );
}

/* biriktir: bantla tutturulmuş bir polaroid */
export function PolaroidEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="ph3" angle={35} gap={2.6} w={0.8} /><Hatch id="ph4" angle={-35} gap={2.2} w={0.8} /></defs>
      <g transform="rotate(-6 60 62)">
        <rect x="24" y="22" width="72" height="84" rx="2" fill="#FFF6E4" strokeWidth="1.4" />
        <rect x="31" y="29" width="58" height="54" fill="#BFE6FF" strokeWidth="1.1" />
        <circle cx="74" cy="43" r="7" fill="#FFE27A" strokeWidth="1.1" />
        <path d="M31 83 L48 58 L60 72 L70 62 L89 83 Z" fill="url(#ph3)" strokeWidth="1.1" />
        <path d="M38 94 q6 -4 12 0 t12 0" strokeWidth="1.1" />
      </g>
      <path d="M44 12 L76 18 L73 30 L41 24 Z" fill="#FFA8D2" strokeWidth="1.2" />
      <path d="M44 12 L76 18 L73 30 L41 24 Z" fill="url(#ph4)" stroke="none" opacity=".45" />
    </svg>
  );
}

/* gerçekleştir: iki maddesi işaretlenmiş liste ve kalem */
export function ChecklistEngraving({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <defs><Hatch id="ch1" angle={45} gap={2.6} w={0.8} /></defs>
      <path d="M20 14 h64 v92 h-64 z" fill="#FFF6E4" strokeWidth="1.4" />
      {[32, 56, 80].map((y, i) => (
        <g key={y}>
          <rect x="28" y={y - 7} width="12" height="12" rx="2" strokeWidth="1.2" />
          <path d={`M46 ${y} h${i === 2 ? 22 : 30}`} strokeWidth="1.1" />
          {i < 2 && <path d={`M29 ${y - 2} l5 6 l10 -14`} stroke="#FF5A36" strokeWidth="2.2" />}
        </g>
      ))}
      <g transform="rotate(35 94 70)">
        <rect x="88" y="30" width="12" height="62" fill="url(#ch1)" strokeWidth="1.3" />
        <path d="M88 92 l6 12 l6 -12" fill="#FFF6E4" strokeWidth="1.3" />
        <path d="M88 30 h12 v-6 h-12 z" fill="#FFA8D2" strokeWidth="1.2" />
      </g>
    </svg>
  );
}
