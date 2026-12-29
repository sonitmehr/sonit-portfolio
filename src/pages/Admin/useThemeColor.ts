import { useEffect } from 'react';

/** The bar of the phone or browser above the page gets the colour of the page (--md-surface). */
export function useThemeColor() {
  useEffect(() => {
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
    const siteColor = theme.content;
    theme.content = '#131313';
    return () => {
      theme.content = siteColor;
    };
  }, []);
}
