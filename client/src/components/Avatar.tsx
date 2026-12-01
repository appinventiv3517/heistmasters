import { AVATAR_COLORS, AVATAR_EMOJIS, type Avatar as A } from '@heist/shared';

export function Avatar({ avatar, size = 40, ring }: { avatar: A; size?: number; ring?: string }) {
  const color = AVATAR_COLORS[avatar.color] ?? AVATAR_COLORS[0];
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, ${color}55, ${color}22 60%, #0b0f19)`,
        boxShadow: `inset 0 0 0 2px ${ring ?? color}, 0 4px 14px -4px ${color}88`,
        fontSize: size * 0.52,
      }}
    >
      <span style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.5))' }}>{AVATAR_EMOJIS[avatar.emoji] ?? AVATAR_EMOJIS[0]}</span>
    </div>
  );
}
