import { CLASSES, hex, type ClassId } from '@heist/shared';

/** Painted hero portrait in a frame of the hero's colour. */
export function ClassPortrait({ classId, size = 64 }: { classId: ClassId; size?: number }) {
  const { color, name } = CLASSES[classId];
  return (
    <img
      src={`/art/hero-${classId}.webp`}
      alt={name}
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 object-cover"
      style={{ borderRadius: size * 0.16, border: `${Math.max(1.5, size * 0.03)}px solid ${hex(color)}` }}
    />
  );
}
