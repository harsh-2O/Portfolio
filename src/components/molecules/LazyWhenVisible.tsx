import { startTransition, useEffect, useRef, useState, type ReactNode } from 'react';
import { on } from '../../lib/events';

interface LazyWhenVisibleProps {
  children: ReactNode;
  minHeight?: number;
  rootMargin?: string;
  id?: string;
}

/**
 * Mounts children only when the placeholder nears the viewport, or when a
 * programmatic jump asks every section to mount so scroll targets stay stable.
 */
export default function LazyWhenVisible({
  children,
  minHeight = 280,
  rootMargin = '300px 0px',
  id,
}: LazyWhenVisibleProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  // A transition, so mounting every section at once is sliced up and never blocks a tap or a scroll.
  useEffect(() => on('mount-all', () => startTransition(() => setVisible(true))), []);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;

    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return (
    <div ref={ref} id={id} style={{ minHeight: visible ? undefined : minHeight }}>
      {visible ? children : null}
    </div>
  );
}
