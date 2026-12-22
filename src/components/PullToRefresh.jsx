import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

const THRESHOLD_PX = 64;
const MAX_PULL_PX = 104;

function isInsideBlockedScrollArea(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="dialog"], .leaflet-container, .overflow-y-auto, .overflow-x-auto'
    )
  );
}

/**
 * Reliable mobile touch pull-to-refresh wrapper.
 * Activates only when scrolled to the very top and dragging straight downward.
 */
export function PullToRefresh({ onRefresh, refreshing = false, disabled = false, children }) {
  const containerRef = useRef(null);
  const startYRef = useRef(null);
  const startXRef = useRef(null);
  const activePullRef = useRef(false);
  const hapticFiredRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const [pullDistance, setPullDistance] = useState(0);
  const [holding, setHolding] = useState(false);

  const isBusy = refreshing || holding;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return undefined;

    const resetPull = () => {
      startYRef.current = null;
      startXRef.current = null;
      activePullRef.current = false;
      hapticFiredRef.current = false;
      pullDistanceRef.current = 0;
      setPullDistance(0);
    };

    const handleTouchStart = (e) => {
      if (isBusy || e.touches.length !== 1) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop > 1) return;
      if (isInsideBlockedScrollArea(e.target)) return;

      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      activePullRef.current = false;
      hapticFiredRef.current = false;
    };

    const handleTouchMove = (e) => {
      if (isBusy || startYRef.current === null || startXRef.current === null) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop > 1 && !activePullRef.current) {
        resetPull();
        return;
      }

      const deltaY = e.touches[0].clientY - startYRef.current;
      const deltaX = e.touches[0].clientX - startXRef.current;

      if (!activePullRef.current) {
        if (deltaY < 10) return;
        if (Math.abs(deltaX) * 1.35 > deltaY) {
          resetPull();
          return;
        }
        activePullRef.current = true;
      }

      if (deltaY <= 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      // Prevent Chrome/WebView native bounce from stealing the gesture
      if (e.cancelable) e.preventDefault();

      const damped = Math.min(MAX_PULL_PX, Math.round(deltaY * 0.52));
      pullDistanceRef.current = damped;
      setPullDistance(damped);

      if (damped >= THRESHOLD_PX && !hapticFiredRef.current) {
        hapticFiredRef.current = true;
        try {
          navigator.vibrate?.(12);
        } catch {
          // ignore unsupported vibration
        }
      } else if (damped < THRESHOLD_PX) {
        hapticFiredRef.current = false;
      }
    };

    const handleTouchEnd = async () => {
      if (!activePullRef.current) {
        resetPull();
        return;
      }
      const finalPull = pullDistanceRef.current;
      startYRef.current = null;
      startXRef.current = null;
      activePullRef.current = false;
      hapticFiredRef.current = false;

      if (finalPull >= THRESHOLD_PX && typeof onRefreshRef.current === 'function') {
        setHolding(true);
        setPullDistance(56);
        pullDistanceRef.current = 56;
        const minSpin = new Promise((resolve) => setTimeout(resolve, 480));
        try {
          await Promise.all([Promise.resolve(onRefreshRef.current()), minSpin]);
        } finally {
          setHolding(false);
          setPullDistance(0);
          pullDistanceRef.current = 0;
        }
      } else {
        setPullDistance(0);
        pullDistanceRef.current = 0;
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', resetPull, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', resetPull);
    };
  }, [disabled, isBusy]);

  const indicatorHeight = isBusy ? 56 : pullDistance;
  const readyToRelease = pullDistance >= THRESHOLD_PX;
  const rotationDeg = Math.min(360, Math.round((pullDistance / THRESHOLD_PX) * 260));

  return (
    <div ref={containerRef} className="flex-1 flex flex-col relative">
      {/* Pull-to-refresh visual indicator */}
      <div
        aria-live="polite"
        className="flex items-center justify-center overflow-hidden pointer-events-none select-none"
        style={{
          height: `${indicatorHeight}px`,
          opacity: indicatorHeight > 6 ? Math.min(1, indicatorHeight / 44) : 0,
          transition: activePullRef.current
            ? 'none'
            : 'height 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
        }}
      >
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm border ${
            isBusy || readyToRelease
              ? 'bg-[#FDF2F3] border-red-200 text-[#D92332]'
              : 'bg-[#F6F7F9] border-gray-200 text-slate-600'
          }`}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`}
            style={isBusy ? undefined : { transform: `rotate(${rotationDeg}deg)` }}
          />
          <span>
            {isBusy
              ? 'Refreshing live data...'
              : readyToRelease
                ? 'Release to refresh'
                : 'Pull down to refresh'}
          </span>
        </div>
      </div>

      {children}
    </div>
  );
}
