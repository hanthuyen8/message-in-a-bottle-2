import IService from './IService';

export type ThemeSetting = 'auto' | 'morning' | 'night';
export type LocaleSetting = 'en' | 'vi';

export interface UserSettings {
  theme: ThemeSetting;
  locale: LocaleSetting;
}

export default interface ISettingStorageService extends IService {
  /**
   * Get the current theme setting
   * @returns ThemeSetting - 'auto' for system preference, or explicit theme choice
   */
  getThemeSetting(): Promise<ThemeSetting>;

  /**
   * Set the theme setting and persist to storage
   * @param theme - Theme setting to save
   */
  setThemeSetting(theme: ThemeSetting): Promise<void>;

  /**
   * Get the current locale setting
   * @returns LocaleSetting - explicit locale choice (en or vi)
   */
  getLocaleSetting(): Promise<LocaleSetting>;

  /**
   * Set the locale setting and persist to storage
   * @param locale - Locale setting to save
   */
  setLocaleSetting(locale: LocaleSetting): Promise<void>;

  /**
   * Get all user settings at once
   * @returns UserSettings object
   */
  getAllSettings(): Promise<UserSettings>;

  /**
   * Reset all settings to defaults (auto theme, browser-detected locale)
   */
  resetToDefaults(): Promise<void>;
}