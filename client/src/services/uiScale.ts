import { useEffect, useState } from 'react';

/** Grow the interface on screens larger than 1080p, so it is not tiny on a 4K monitor. */
export function useUiScale() {
  const measure = () => Math.max(1, Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const f = () => setScale(measure());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return scale;
}
