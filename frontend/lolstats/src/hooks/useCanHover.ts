import { useEffect, useState } from 'react';

// True for mouse / trackpad (desktop, iPad with trackpad); false for touch-only (iPhone, iPad).
const HOVER_QUERY = '(hover: hover) and (pointer: fine)';

export const useCanHover = () => {
  const [canHover, setCanHover] = useState(() => window.matchMedia(HOVER_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(HOVER_QUERY);
    const onChange = () => setCanHover(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return canHover;
};
