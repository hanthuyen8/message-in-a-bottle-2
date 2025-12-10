import { atom } from 'jotai';
import services from '../services';

export type Theme = 'morning' | 'night';
export type ThemeMode = 'auto' | 'morning' | 'night';

function getSystemTheme(): Theme {
  // Check if system prefers dark mode
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'night';
  }
  // Fallback to time-based theme
  const hour = new Date().getHours();
  return (hour >= 18 || hour < 6) ? 'night' : 'morning';
}

function resolveTheme(mode: ThemeMode): Theme {
  if (mode === 'auto') {
    return getSystemTheme();
  }
  return mode;
}

// This atom stores the user's theme preference (auto, morning, or night)
export const themeModeAtom = atom<ThemeMode>('auto');

// This atom resolves the actual theme to display based on the mode
export const themeAtom = atom<Theme>(
  (get) => {
    const mode = get(themeModeAtom);
    return resolveTheme(mode);
  }
);

// Initialize theme mode from storage
export const initializeThemeAtom = atom(
  null,
  async (_get, set) => {
    try {
      const settingService = services.settingStorageService;
      if (settingService) {
        const savedMode = await settingService.getThemeSetting();
        set(themeModeAtom, savedMode);
      }
    } catch (error) {
      console.error('Failed to load theme setting:', error);
      // Keep default 'auto' mode
    }
  }
);

// Toggle through theme modes: auto -> morning -> night -> auto
export const toggleThemeAtom = atom(
  null,
  async (get, set) => {
    const currentMode = get(themeModeAtom);
    let nextMode: ThemeMode;
    
    switch (currentMode) {
      case 'auto':
        nextMode = 'morning';
        break;
      case 'morning':
        nextMode = 'night';
        break;
      case 'night':
        nextMode = 'auto';
        break;
      default:
        nextMode = 'auto';
    }
    
    set(themeModeAtom, nextMode);
    
    // Save to storage
    try {
      const settingService = services.settingStorageService;
      if (settingService) {
        await settingService.setThemeSetting(nextMode);
      }
    } catch (error) {
      console.error('Failed to save theme setting:', error);
    }
  }
);

// Set a specific theme mode
export const setThemeModeAtom = atom(
  null,
  async (_get, set, mode: ThemeMode) => {
    set(themeModeAtom, mode);
    
    // Save to storage
    try {
      const settingService = services.settingStorageService;
      if (settingService) {
        await settingService.setThemeSetting(mode);
      }
    } catch (error) {
      console.error('Failed to save theme setting:', error);
    }
  }
);

// Listen for system theme changes when in auto mode
if (window.matchMedia) {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  
  // We can't directly access atoms here, but we can dispatch a custom event
  // that components can listen to for re-evaluating the theme
  mediaQuery.addEventListener('change', () => {
    // Dispatch custom event for theme change
    window.dispatchEvent(new CustomEvent('system-theme-change'));
  });
}