import { useState, useEffect } from 'react';

/**
 * Hook to track a media query match.
 * @param {string} query - CSS media query string (e.g., '(min-width: 1024px)')
 * @returns {boolean} - Whether the query matches
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia(query).matches;
    }
    return false;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia(query);
    const handler = (event) => setMatches(event.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [query]);

  return matches;
}

/**
 * Breakpoint hooks for common Tailwind breakpoints.
 * Returns true when viewport is AT OR ABOVE the breakpoint.
 */
export const useIsSm = () => useMediaQuery('(min-width: 640px)');
export const useIsMd = () => useMediaQuery('(min-width: 768px)');
export const useIsLg = () => useMediaQuery('(min-width: 1024px)');
export const useIsXl = () => useMediaQuery('(min-width: 1280px)');
export const useIs2xl = () => useMediaQuery('(min-width: 1536px)');

/**
 * Returns true when viewport is BELOW the breakpoint (mobile/tablet).
 */
export const useIsBelowMd = () => useMediaQuery('(max-width: 767px)');
export const useIsBelowLg = () => useMediaQuery('(max-width: 1023px)');
export const useIsBelowXl = () => useMediaQuery('(max-width: 1279px)');