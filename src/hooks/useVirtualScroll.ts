import { useCallback, useEffect, useRef, useState } from 'react';

interface UseVirtualScrollOptions {
  totalCount: number;
  rowHeight: number;
  overscan?: number;
  defaultViewportHeight?: number;
}

export function useVirtualScroll({
  totalCount,
  rowHeight,
  overscan = 8,
  defaultViewportHeight = 560,
}: UseVirtualScrollOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(defaultViewportHeight);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      if (el.clientHeight > 0) {
        setViewportHeight(el.clientHeight);
      }
    };
    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (rafRef.current !== null) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (containerRef.current) {
        setScrollTop(containerRef.current.scrollTop);
      }
    });
  }, []);

  const scrollToTop = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, []);

  const totalHeight = totalCount * rowHeight;
  const visibleCount = Math.ceil(viewportHeight / rowHeight);
  const rawStart = Math.floor(scrollTop / rowHeight);
  const startIndex = Math.max(0, rawStart - overscan);
  const endIndex = Math.min(totalCount, rawStart + visibleCount + overscan);
  const offsetY = startIndex * rowHeight;

  return {
    containerRef,
    startIndex,
    endIndex,
    totalHeight,
    offsetY,
    handleScroll,
    scrollToTop,
  };
}
