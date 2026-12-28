import { useId } from 'react';
import { CLASSES, hex, type ClassId } from '@heist/shared';

const INK = '#07060d';
const around = (n: number, f: (deg: number, i: number) => JSX.Element) => Array.from({ length: n }, (_, i) => f((i * 360) / n, i));

/** Heroic bust: wide shoulders filling the frame, seen from slightly below. */
const Torso = ({ suit, trim, wide = 0 }: { suit: string; trim: string; wide?: number }) => (
  <>
    <path d={`M${6 - wide} 104 Q${4 - wide} 70 30 63 L50 70 L70 63 Q${96 + wide} 70 ${94 + wide} 104Z`} fill={suit} />
    <ellipse cx={16 - wide / 2} cy="74" rx="13" ry="10" fill={trim} transform={`rotate(-24 ${16 - wide / 2} 74)`} />
    <ellipse cx={84 + wide / 2} cy="74" rx="13" ry="10" fill={trim} transform={`rotate(24 ${84 + wide / 2} 74)`} />
  </>
);

const PORTRAITS: Record<ClassId, (c: string) => JSX.Element> = {
  kilnheart: (c) => (
    <>
      <path d="M40 14q-9-9 2-15 0 7 8 4 9-3 6-8 12 9 4 19z" fill="#ffd34d" />
      <Torso suit="#9c4a2c" trim="#2b6f8f" wide={4} />
      <path d="M28 98l8-16-6-8M74 100l-9-15 6-9" stroke="#ffc247" strokeWidth="3" fill="none" />
      <circle cx="50" cy="87" r="10" fill="#4a2016" />
      <path d="M50 78q8 8 4 14-4 5-9 1-5-6 5-15z" fill={c} />
      <path d="M31 20q19-9 38 0l5 32q-3 17-24 17T26 52z" fill="#b65a36" />
      <path d="M34 13h32l3 10q-19-8-38 0z" fill="#2b6f8f" />
      <path d="M33 38l14 5v5H34zM67 38l-14 5v5h13z" fill="#ffe27a" />
      <path d="M36 57q14-8 28 0l-3 7H39z" fill="#4a2016" />
      <path d="M39 62l4-6 4 6 4-7 4 7 4-6 2 6z" fill={c} />
      <path d="M61 22l-4 8 5 5" stroke="#ffc247" strokeWidth="2.5" fill="none" />
    </>
  ),
  monsoon: (c) => (
    <>
      <path d="M2 60q14-22 30-8T12 86q-10 6-14 0M98 60q-14-22-30-8t20 34q10 6 14 0" stroke="#5eead4" strokeWidth="6" fill="none" />
      <Torso suit="#4c38b0" trim="#3b2a8c" />
      <path d="M30 63L50 84 70 63 64 104H36z" fill="#6d5bd0" />
      <path d="M50 78q9 11 0 16-9-5 0-16z" fill={c} />
      <path d="M32 34h36v18q-4 17-18 17T32 52z" fill="#7a4b32" />
      <path d="M32 52q18 7 36 0-2 17-18 18-16-1-18-18z" fill="#3b2a8c" />
      <path d="M36 43l10 3M64 43l-10 3" stroke="#e8ffd0" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 40Q22 32 30 18 50 2 70 18q8 14 22 22-42-10-84 0z" fill={c} />
      <path d="M30 27q20-8 40 0" stroke="#3f6212" strokeWidth="4" fill="none" />
    </>
  ),
  tiltstrike: (c) => (
    <>
      <Torso suit="#aebccd" trim="#ff3ea5" />
      <path d="M30 63l20 14 20-14 5 41H25z" fill="#3b1d63" />
      <path d="M50 80l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z" fill="#ffd34d" />
      <circle cx="16" cy="73" r="5" fill="#fff" />
      <circle cx="84" cy="73" r="5" fill="#fff" />
      <circle cx="50" cy="37" r="28" fill="#3b1d63" />
      <path d="M34 36q16-12 32 0v12q-4 14-16 14T34 48z" fill="#c98d5e" />
      <path d="M28 32h44l-4 13H54l-4-4-4 4H32z" fill={c} />
      <path d="M33 35h11M56 35h7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M42 54q9 5 16-2" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M26 24Q30 4 50 4t24 20Q50 12 26 24z" fill="#ff3ea5" />
      <circle cx="50" cy="13" r="6" fill="#f4f8ff" />
      <circle cx="48" cy="11" r="2" fill="#fff" />
    </>
  ),
  quiltguard: (c) => (
    <>
      <Torso suit="#8f6fd1" trim="#ffd37a" wide={5} />
      <path d="M28 66h22v19H26z" fill="#7fd8be" />
      <path d="M50 66h22l2 19H50z" fill="#ff9eb5" />
      <path d="M26 85h24v19H24z" fill="#ffd37a" />
      <path d="M50 85h24l2 19H50z" fill={c} />
      <path d="M50 66v38M26 85h48" stroke="#fff8e8" strokeWidth="2.5" strokeDasharray="4 3" />
      <path d="M24 38q0-30 26-30t26 30q0 32-26 32T24 38z" fill="#f3e3c8" />
      <path d="M24 38Q24 8 50 8v26H24z" fill={c} />
      <path d="M50 8q26 0 26 30l-14-4H50z" fill="#7fd8be" />
      <path d="M50 8v26M25 34h50" stroke="#fff8e8" strokeWidth="2.5" strokeDasharray="4 3" />
      <circle cx="39" cy="44" r="5.5" fill="#2b2140" />
      <circle cx="61" cy="44" r="5.5" fill="#2b2140" />
      <path d="M37 42l4 4M41 42l-4 4M59 42l4 4M63 42l-4 4" stroke="#f3e3c8" strokeWidth="1.5" />
      <path d="M32 35l12 3M68 35l-12 3" stroke="#2b2140" strokeWidth="3" strokeLinecap="round" />
      <path d="M41 58h18M44 55v6M50 55v6M56 55v6" stroke="#2b2140" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  clockburst: (c) => (
    <>
      <path d="M82 30h12M88 18v24" stroke="#8a5522" strokeWidth="6" strokeLinecap="round" />
      <Torso suit="#1f6b66" trim={c} />
      <path d="M30 63l20 12 20-12-6 41H36z" fill="#154c49" />
      <path d="M53 76l-11 14h8l-4 13 13-17h-8z" fill={c} />
      {around(12, (d) => (
        <rect key={d} x="46" y="2" width="8" height="9" rx="1.5" fill="#8a5522" transform={`rotate(${d} 50 36)`} />
      ))}
      <circle cx="50" cy="36" r="29" fill={c} />
      <circle cx="50" cy="36" r="23" fill="#fff6df" />
      {around(12, (d) => (
        <path key={d} d="M50 15.5v4" stroke="#3a2418" strokeWidth="2.5" transform={`rotate(${d} 50 36)`} />
      ))}
      <path d="M33 28l13 5M67 28l-13 5" stroke="#3a2418" strokeWidth="4" strokeLinecap="round" />
      <circle cx="41" cy="38" r="3.5" fill="#1f6b66" />
      <circle cx="59" cy="38" r="3.5" fill="#1f6b66" />
      <path d="M41 48q9 5 18-1" stroke="#3a2418" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  rosebriar: (c) => (
    <>
      <path d="M2 104Q2 52 30 50h40q28 2 28 54z" fill="#1f5c38" />
      <path d="M8 62l-6-8 11 2zM92 62l6-8-11 2zM5 80l-8-5 10-2zM95 80l8-5-10-2z" fill="#57b36b" />
      <Torso suit="#2f7d4a" trim="#57b36b" />
      <path d="M50 74q14 2 12 16-10 2-12 12-2-10-12-12-2-14 12-16z" fill={c} />
      {around(9, (d, i) => (
        <ellipse key={d} cx="50" cy="15" rx="12" ry="15" fill={i % 2 ? c : '#d94f8a'} transform={`rotate(${d} 50 38)`} />
      ))}
      <path d="M33 34q17-14 34 0v12q-4 17-17 17T33 46z" fill="#6b4a35" />
      <path d="M31 34q19-12 38 0l-5 12-14-4-14 4z" fill="#7d1f4c" />
      <path d="M38 38l8 2M62 38l-8 2" stroke="#fff3b0" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M44 54q7 4 12-1" stroke="#ffb3cf" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  paperwing: (c) => (
    <>
      <path d="M46 80L4 20l0 22-12 0 10 18-10 4 20 40z" fill="#fff8ea" />
      <path d="M54 80l42-60v22h12L98 60l10 4-20 40z" fill="#e6d8bf" />
      <path d="M4 42l38 34M2 60l40 22M96 42L58 76M98 60L58 82" stroke="#bfae90" strokeWidth="1.5" />
      <path d="M50 62L22 74l8 30h40l8-30z" fill="#8f2a22" />
      <path d="M50 66L34 82l16 22 16-22z" fill="#ffd37a" />
      <path d="M50 2L26 30l8 26 16 14z" fill={c} />
      <path d="M50 2l24 28-8 26-16 14z" fill="#d6402f" />
      <path d="M50 2L38 20l12 8 12-8z" fill="#ffb3a6" />
      <path d="M50 74l-9-24 9-5 9 5z" fill="#ffd37a" />
      <path d="M50 74V45l9 5z" fill="#e0a83e" />
      <path d="M29 34l15 6-9 5zM71 34l-15 6 9 5z" fill="#fff" />
      <circle cx="38" cy="40" r="2" fill={INK} />
      <circle cx="62" cy="40" r="2" fill={INK} />
    </>
  ),
  gravitide: (c) => (
    <>
      <path d="M4 104Q8 54 32 52h36q24 2 28 52z" fill="#17173f" />
      <Torso suit="#2f3180" trim="#ffc27a" />
      <circle cx="50" cy="87" r="11" fill="#17173f" />
      <path d="M56 79a9 9 0 1 0 0 16 11 11 0 0 1 0-16z" fill="#fff4d6" />
      <path d="M12 46Q6 30 50 30" stroke="#b97f45" strokeWidth="6" fill="none" transform="rotate(-14 50 38)" />
      <path d="M50 30q44 0 38 16" stroke="#b97f45" strokeWidth="6" fill="none" transform="rotate(-14 50 38)" />
      <circle cx="50" cy="37" r="26" fill={c} />
      <path d="M26 27q24 8 47-3M25 51q25 7 50 0" stroke="#b9c2ff" strokeWidth="4" fill="none" />
      <path d="M34 33l12 5-3 5-9-3zM66 33l-12 5 3 5 9-3z" fill="#fff" />
      <path d="M12 46q8 14 38 14t38-14" stroke="#ffc27a" strokeWidth="6" fill="none" transform="rotate(-14 50 38)" />
      <circle cx="86" cy="13" r="8" fill="#fff4d6" />
      <circle cx="84" cy="11" r="2" fill="#d8c79c" />
      <circle cx="89" cy="15" r="1.5" fill="#d8c79c" />
    </>
  ),
  fogbreaker: (c) => (
    <>
      <ellipse cx="14" cy="50" rx="18" ry="9" fill="#dff5f2" opacity=".5" />
      <ellipse cx="88" cy="42" rx="16" ry="8" fill="#dff5f2" opacity=".5" />
      <Torso suit="#1d5f66" trim="#b5673a" wide={5} />
      <path d="M22 66q28 18 56 0l2 12q-30 18-60 0z" fill="#e09a63" />
      <path d="M50 84v14M41 90q0 9 9 9t9-9M44 86h12" stroke={c} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M72 50q16 4 12 24" stroke="#24343a" strokeWidth="6" fill="none" />
      <circle cx="50" cy="37" r="31" fill="#b5673a" />
      <circle cx="48" cy="35" r="27" fill="#e09a63" />
      <circle cx="50" cy="39" r="20" fill="#7c4322" />
      {around(8, (d) => (
        <circle key={d} cx="50" cy="21" r="1.8" fill="#ffd9a8" transform={`rotate(${d + 22} 50 39)`} />
      ))}
      <circle cx="50" cy="39" r="15" fill="#0d2b30" />
      <path d="M39 35l9 4M61 35l-9 4" stroke={c} strokeWidth="4" strokeLinecap="round" />
      <path d="M41 29q4-4 9-4" stroke="#bdfff5" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M44 48h12" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
};

/** Illustrated hero portrait (SVG) on a comic burst. */
export function ClassPortrait({ classId, size = 64 }: { classId: ClassId; size?: number }) {
  const { color, name } = CLASSES[classId];
  const c = hex(color);
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={name} className="shrink-0">
      <defs>
        <clipPath id={`${uid}c`}>
          <rect x="2" y="2" width="96" height="96" rx="16" />
        </clipPath>
        <pattern id={`${uid}d`} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.5" fill={INK} opacity=".35" />
        </pattern>
      </defs>
      <g clipPath={`url(#${uid}c)`}>
        <rect width="100" height="100" fill="#141a2c" />
        {around(12, (d) => (
          <path key={d} d="M50 45L43-50h14z" fill={c} opacity=".42" transform={`rotate(${d} 50 45)`} />
        ))}
        <rect width="100" height="100" fill={`url(#${uid}d)`} />
        {/* Ink pass behind the figure gives it one continuous outline. */}
        <g transform="translate(9 14) scale(.82 .86)">
          <g stroke={INK} strokeWidth="2" strokeLinejoin="round">{PORTRAITS[classId](c)}</g>
        </g>
      </g>
      <rect x="2" y="2" width="96" height="96" rx="16" fill="none" stroke={c} strokeWidth="3" />
    </svg>
  );
}
