import { AppTheme } from '../types/game';

export interface SystemBarPalette {
  statusBarColor: string;
  navBarColor: string;
  bgBase: string;
  isDarkBars: boolean;
}

declare global {
  interface Window {
    AndroidTheme?: {
      setSystemBars: (
        statusColor: string,
        navColor: string,
        bgBase: string,
        isDarkBars: boolean
      ) => void;
    };
  }
}

export function getSystemBarPalette(theme: AppTheme, isDark: boolean): SystemBarPalette {
  if (theme === 'neon') {
    return {
      statusBarColor: '#130b2d',
      navBarColor: '#130b2d',
      bgBase: '#0c071e',
      isDarkBars: true
    };
  }

  if (theme === 'black') {
    return {
      statusBarColor: '#101016',
      navBarColor: '#101016',
      bgBase: '#09090d',
      isDarkBars: true
    };
  }

  if (isDark) {
    switch (theme) {
      case 'ocean':
        return {
          statusBarColor: '#0a1f33',
          navBarColor: '#0a1f33',
          bgBase: '#071726',
          isDarkBars: true
        };
      case 'emerald':
        return {
          statusBarColor: '#08241a',
          navBarColor: '#08241a',
          bgBase: '#061b14',
          isDarkBars: true
        };
      case 'crimson':
        return {
          statusBarColor: '#220d1a',
          navBarColor: '#220d1a',
          bgBase: '#180912',
          isDarkBars: true
        };
      case 'light':
      default:
        return {
          statusBarColor: '#11192b',
          navBarColor: '#11192b',
          bgBase: '#0d1321',
          isDarkBars: true
        };
    }
  }

  // Light themes
  switch (theme) {
    case 'ocean':
      return {
        statusBarColor: '#e4f4ff',
        navBarColor: '#e4f4ff',
        bgBase: '#eef8ff',
        isDarkBars: false
      };
    case 'emerald':
      return {
        statusBarColor: '#e3fbef',
        navBarColor: '#e3fbef',
        bgBase: '#effdf5',
        isDarkBars: false
      };
    case 'crimson':
      return {
        statusBarColor: '#fff0f3',
        navBarColor: '#fff0f3',
        bgBase: '#fff7f8',
        isDarkBars: false
      };
    case 'light':
    default:
      return {
        statusBarColor: '#ffffff',
        navBarColor: '#ffffff',
        bgBase: '#f5f7ff',
        isDarkBars: false
      };
  }
}

function normalizeHexColor(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return (
      '#' +
      trimmed[1] + trimmed[1] +
      trimmed[2] + trimmed[2] +
      trimmed[3] + trimmed[3]
    ).toLowerCase();
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return fallback;
}

export function applySystemBarsTheme(theme: AppTheme, isDark: boolean) {
  if (typeof document === 'undefined') return;
  const fallbackPalette = getSystemBarPalette(theme, isDark);

  // Read live computed CSS custom properties so Status Bar & Navigation Bar
  // ALWAYS match the exact rendered Header (--header-bg) and BottomNav (--nav-bg) pixel-for-pixel!
  let statusBarColor = fallbackPalette.statusBarColor;
  let navBarColor = fallbackPalette.navBarColor;
  let bgBase = fallbackPalette.bgBase;

  try {
    const computed = window.getComputedStyle(document.documentElement);
    statusBarColor = normalizeHexColor(computed.getPropertyValue('--header-bg'), fallbackPalette.statusBarColor);
    navBarColor = normalizeHexColor(computed.getPropertyValue('--nav-bg'), fallbackPalette.navBarColor);
    bgBase = normalizeHexColor(computed.getPropertyValue('--bg-base'), fallbackPalette.bgBase);
  } catch {
    // Use fallbackPalette
  }

  const isDarkBars = fallbackPalette.isDarkBars;

  // 1. Update HTML/Safari theme-color meta tag (iPhone Safari + Android Chrome)
  let themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (!themeColorMeta) {
    themeColorMeta = document.createElement('meta');
    themeColorMeta.setAttribute('name', 'theme-color');
    document.head.appendChild(themeColorMeta);
  }
  themeColorMeta.setAttribute('content', statusBarColor);

  // 2. Update iOS Web App status bar style
  let appleStatusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!appleStatusMeta) {
    appleStatusMeta = document.createElement('meta');
    appleStatusMeta.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
    document.head.appendChild(appleStatusMeta);
  }
  appleStatusMeta.setAttribute('content', isDarkBars ? 'black-translucent' : 'default');

  // 3. Sync root colorScheme & background so iOS overscroll & safe areas match theme
  document.documentElement.style.colorScheme = isDarkBars ? 'dark' : 'light';
  document.documentElement.style.backgroundColor = statusBarColor;
  if (document.body) {
    document.body.style.backgroundColor = bgBase;
  }

  // 4. Sync native Android Status Bar + Navigation Bar + Icon Contrast via WebView bridge
  const pushToNative = () => {
    try {
      if (typeof window !== 'undefined' && window.AndroidTheme?.setSystemBars) {
        window.AndroidTheme.setSystemBars(
          statusBarColor,
          navBarColor,
          bgBase,
          isDarkBars
        );
      }
    } catch {
      // Ignore when running outside Android WebView
    }
  };

  pushToNative();
  // Also push on next animation frame in case styles finish settling on initial mount
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(pushToNative);
  }
}
