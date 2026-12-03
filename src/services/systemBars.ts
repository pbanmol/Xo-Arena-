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
  if (isDark) {
    switch (theme) {
      case 'ocean':
        return {
          statusBarColor: '#0a1d30',
          navBarColor: '#0a1d30',
          bgBase: '#071524',
          isDarkBars: true
        };
      case 'emerald':
        return {
          statusBarColor: '#082018',
          navBarColor: '#082018',
          bgBase: '#061812',
          isDarkBars: true
        };
      case 'crimson':
        return {
          statusBarColor: '#1f0d16',
          navBarColor: '#1f0d16',
          bgBase: '#160a10',
          isDarkBars: true
        };
      case 'neon':
        return {
          statusBarColor: '#150d2e',
          navBarColor: '#150d2e',
          bgBase: '#100a21',
          isDarkBars: true
        };
      case 'black':
        return {
          statusBarColor: '#111118',
          navBarColor: '#111118',
          bgBase: '#0a0a0e',
          isDarkBars: true
        };
      case 'light':
      default:
        return {
          statusBarColor: '#11182b',
          navBarColor: '#11182b',
          bgBase: '#0d1220',
          isDarkBars: true
        };
    }
  }

  // Light Mode palettes for ALL 6 themes
  switch (theme) {
    case 'ocean':
      return {
        statusBarColor: '#eaf5ff',
        navBarColor: '#eaf5ff',
        bgBase: '#f2f8ff',
        isDarkBars: false
      };
    case 'emerald':
      return {
        statusBarColor: '#e7faf0',
        navBarColor: '#e7faf0',
        bgBase: '#f1fcf6',
        isDarkBars: false
      };
    case 'crimson':
      return {
        statusBarColor: '#fff0f4',
        navBarColor: '#fff0f4',
        bgBase: '#fff7f8',
        isDarkBars: false
      };
    case 'neon':
      return {
        statusBarColor: '#f3edff',
        navBarColor: '#f3edff',
        bgBase: '#f9f6ff',
        isDarkBars: false
      };
    case 'black':
      return {
        statusBarColor: '#f6f2ea',
        navBarColor: '#f6f2ea',
        bgBase: '#faf8f4',
        isDarkBars: false
      };
    case 'light':
    default:
      return {
        statusBarColor: '#ffffff',
        navBarColor: '#ffffff',
        bgBase: '#f5f7fc',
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

  let themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (!themeColorMeta) {
    themeColorMeta = document.createElement('meta');
    themeColorMeta.setAttribute('name', 'theme-color');
    document.head.appendChild(themeColorMeta);
  }
  themeColorMeta.setAttribute('content', statusBarColor);

  let appleStatusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!appleStatusMeta) {
    appleStatusMeta = document.createElement('meta');
    appleStatusMeta.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
    document.head.appendChild(appleStatusMeta);
  }
  appleStatusMeta.setAttribute('content', isDarkBars ? 'black-translucent' : 'default');

  document.documentElement.style.colorScheme = isDarkBars ? 'dark' : 'light';
  document.documentElement.style.backgroundColor = statusBarColor;
  if (document.body) {
    document.body.style.backgroundColor = bgBase;
  }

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
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(pushToNative);
  }
}
