/**
 * Layout breakpoints.
 *
 * The brief asks for tablet support. Rather than a second set of screens, every screen reads
 * these numbers: the gutter widens, prose gets a maximum measure so a line never runs the full
 * width of a 10-inch display, and grids gain a column.
 */

import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export type SizeClass = 'phone' | 'large' | 'tablet';

export interface Responsive {
  sizeClass: SizeClass;
  isTablet: boolean;
  /** Horizontal screen padding. */
  gutter: number;
  /**
   * Maximum width for a column of prose. Beyond roughly 640pt a line of text becomes hard to
   * track back to the start of, which matters more here than in most apps — this is a novel.
   */
  measure: number;
  /** Columns for the diary and character-option grids. */
  columns: number;
  /** Portrait size on the story screen. */
  portrait: number;
  width: number;
  height: number;
}

export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const shortest = Math.min(width, height);
    const sizeClass: SizeClass = shortest >= 720 ? 'tablet' : shortest >= 400 ? 'large' : 'phone';

    return {
      sizeClass,
      isTablet: sizeClass === 'tablet',
      gutter: sizeClass === 'tablet' ? 40 : sizeClass === 'large' ? 20 : 16,
      measure: sizeClass === 'tablet' ? 640 : 560,
      columns: sizeClass === 'tablet' ? 3 : 2,
      portrait: sizeClass === 'tablet' ? 260 : shortest >= 400 ? 200 : 168,
      width,
      height,
    };
  }, [width, height]);
}
