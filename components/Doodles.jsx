// Elle çizilmiş küçük süsler: yıldız, pırıltı, dalga, kalp, kıvrım. Tek çizgi kalınlığı.
const common = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export function Star({ className, color = 'currentColor', fill }) {
  return (
    <svg className={className} viewBox="0 0 60 60" {...common} stroke={color} strokeWidth="3">
      <path d="M30 5 L36.5 21.5 L54 23 L40.5 34.5 L45 52 L30 42.5 L15 52 L19.5 34.5 L6 23 L23.5 21.5 Z" fill={fill || 'none'} />
    </svg>
  );
}
export function Sparkle({ className, color = 'currentColor' }) {
  return (
    <svg className={className} viewBox="0 0 60 60" {...common} fill={color} stroke="none">
      <path d="M30 2 C32 22 38 28 58 30 C38 32 32 38 30 58 C28 38 22 32 2 30 C22 28 28 22 30 2 Z" />
    </svg>
  );
}
export function Squiggle({ className, color = 'currentColor' }) {
  return (
    <svg className={className} viewBox="0 0 160 40" {...common} stroke={color} strokeWidth="5">
      <path d="M6 22 C18 4 30 4 40 20 S62 36 74 20 S96 4 108 20 S130 36 142 20 S152 10 156 14" />
    </svg>
  );
}
export function Heart({ className, color = 'currentColor', fill }) {
  return (
    <svg className={className} viewBox="0 0 60 56" {...common} stroke={color} strokeWidth="3">
      <path d="M30 50 C12 38 4 28 6 17 C8 7 20 3 30 15 C40 3 52 7 54 17 C56 28 48 38 30 50 Z" fill={fill || 'none'} />
    </svg>
  );
}
export function Swirl({ className, color = 'currentColor' }) {
  return (
    <svg className={className} viewBox="0 0 80 80" {...common} stroke={color} strokeWidth="3.5">
      <path d="M40 40 C44 36 48 42 44 46 C38 52 30 44 34 36 C40 26 54 30 56 42 C58 56 42 64 30 58 C14 50 16 26 32 20 C50 13 68 26 70 44" />
    </svg>
  );
}
export function Smiley({ className, color = 'currentColor', fill }) {
  return (
    <svg className={className} viewBox="0 0 60 60" {...common} stroke={color} strokeWidth="3">
      <circle cx="30" cy="30" r="24" fill={fill || 'none'} />
      <path d="M21 25 v3 M39 25 v3" strokeWidth="4" />
      <path d="M19 36 C24 44 36 44 41 36" />
    </svg>
  );
}
