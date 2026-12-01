import { CLASSES, hex, type ClassId } from '@heist/shared';

/** Illustrated class emblem (SVG). */
export function ClassPortrait({ classId, size = 64 }: { classId: ClassId; size?: number }) {
  const c = hex(CLASSES[classId].color);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label={CLASSES[classId].name}>
      <defs>
        <radialGradient id={`bg-${classId}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={c} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0b0f19" stopOpacity="1" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#bg-${classId})`} stroke={c} strokeOpacity="0.6" strokeWidth="1.5" />
      {/* shoulders */}
      <path d={classId === 'muscle' ? 'M6 62c2-14 12-20 26-20s24 6 26 20z' : 'M12 62c2-12 10-17 20-17s18 5 20 17z'} fill="#1a1f2c" />
      <path d={classId === 'muscle' ? 'M14 62c2-10 9-14 18-14s16 4 18 14z' : 'M18 62c2-8 7-11 14-11s12 3 14 11z'} fill={classId === 'ghost' ? '#2a2140' : '#232a3b'} />
      {classId === 'hacker' && (
        <>
          <path d="M18 34c0-11 6-18 14-18s14 7 14 18v6H18z" fill="#0d0f15" />
          <circle cx="32" cy="32" r="9" fill="#f1c27d" />
          <rect x="23" y="28" width="18" height="6" rx="3" fill={c} />
          <rect x="16" y="28" width="4" height="10" rx="2" fill="#0d0f15" />
          <rect x="44" y="28" width="4" height="10" rx="2" fill="#0d0f15" />
          <path d="M44 38q-2 6-8 6" stroke="#0d0f15" strokeWidth="2" fill="none" />
        </>
      )}
      {classId === 'ghost' && (
        <>
          <path d="M18 40c0-14 6-23 14-23s14 9 14 23z" fill="#1b1430" />
          <ellipse cx="32" cy="32" rx="9" ry="10" fill="#0d0a18" />
          <path d="M25 31l5 2M39 31l-5 2" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <circle cx="28" cy="32" r="1.2" fill="#fff" />
          <circle cx="36" cy="32" r="1.2" fill="#fff" />
        </>
      )}
      {classId === 'muscle' && (
        <>
          <circle cx="32" cy="31" r="11" fill="#8d5524" />
          <path d="M21 28c0-8 5-12 11-12s11 4 11 12z" fill={c} />
          <rect x="21" y="27" width="22" height="3" fill="#0d0f15" />
          <rect x="24" y="32" width="16" height="5" rx="2.5" fill="#0d0f15" />
          <circle cx="28" cy="34.5" r="1.4" fill="#fff" />
          <circle cx="36" cy="34.5" r="1.4" fill="#fff" />
        </>
      )}
      {classId === 'scout' && (
        <>
          <circle cx="32" cy="32" r="9.5" fill="#e0ac69" />
          <path d="M21 29c0-8 5-12 11-12s11 4 11 12z" fill={c} />
          <path d="M20 29h28l-4 3H24z" fill={c} />
          <circle cx="27.5" cy="32" r="3.6" fill="#e8f6ff" stroke="#0d0f15" strokeWidth="1.5" />
          <circle cx="36.5" cy="32" r="3.6" fill="#e8f6ff" stroke="#0d0f15" strokeWidth="1.5" />
          <path d="M31 32h2" stroke="#0d0f15" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}
