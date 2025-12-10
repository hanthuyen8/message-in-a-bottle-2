import { atom } from 'jotai';
import i18n from '../i18n';
import services from '../services';

export type Locale = 'en' | 'vi';

// This atom stores the user's locale preference (en or vi)
export const localeAtom = atom<Locale>('en');

// Initialize locale from storage
export const initializeLocaleAtom = atom(
  null,
  async (_get, set) => {
    try {
      const settingService = services.settingStorageService;
      if (settingService) {
        const savedLocale = await settingService.getLocaleSetting();
        set(localeAtom, savedLocale);
        i18n.changeLanguage(savedLocale);
      }
    } catch (error) {
      console.error('Failed to load locale setting:', error);
      // Fallback to English
      set(localeAtom, 'en');
      i18n.changeLanguage('en');
    }
  }
);

// Toggle between locales: en <-> vi
export const toggleLocaleAtom = atom(
  null,
  async (get, set) => {
    const currentLocale = get(localeAtom);
    const nextLocale: Locale = currentLocale === 'en' ? 'vi' : 'en';
    
    set(localeAtom, nextLocale);
    i18n.changeLanguage(nextLocale);
    
    // Save to storage
    try {
      const settingService = services.settingStorageService;
      if (settingService) {
        await settingService.setLocaleSetting(nextLocale);
      }
    } catch (error) {
      console.error('Failed to save locale setting:', error);
    }
  }
);

// Change to a specific locale
export const changeLocaleAtom = atom(
  null,
  async (_get, set, newLocale: Locale) => {
    set(localeAtom, newLocale);
    i18n.changeLanguage(newLocale);
    
    // Save to storage
    try {
      const settingService = services.settingStorageService;
      if (settingService) {
        await settingService.setLocaleSetting(newLocale);
      }
    } catch (error) {
      console.error('Failed to save locale setting:', error);
    }
  }
);