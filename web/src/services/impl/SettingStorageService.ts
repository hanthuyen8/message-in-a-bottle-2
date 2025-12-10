import type IStorageService from '../IStorageService';
import type ILogger from '../ILogger';
import type ISettingStorageService from '../ISettingStorageService';
import type { ThemeSetting, LocaleSetting, UserSettings } from '../ISettingStorageService';

export default class SettingStorageService implements ISettingStorageService {
  private readonly STORAGE_KEY = 'settings';
  private readonly logger: ILogger;
  private readonly storageService: IStorageService;

  constructor(logger: ILogger, storageService: IStorageService) {
    this.logger = logger;
    this.storageService = storageService;
  }

  async initialize(): Promise<void> {
    this.logger.log('SettingStorageService initialized');
  }

  destroy(): void {
    // No cleanup needed for this service
  }

  async getThemeSetting(): Promise<ThemeSetting> {
    try {
      const settings = await this.getAllSettings();
      return settings.theme;
    } catch (error) {
      this.logger.errors('Failed to get theme setting', error);
      return 'auto'; // Fallback to auto mode
    }
  }

  async setThemeSetting(theme: ThemeSetting): Promise<void> {
    try {
      const settings = await this.getAllSettings();
      settings.theme = theme;
      await this.storageService.setObject(this.STORAGE_KEY, settings);
      this.logger.log(`Theme setting saved: ${theme}`);
    } catch (error) {
      this.logger.errors('Failed to set theme setting', error);
      throw error;
    }
  }

  async getLocaleSetting(): Promise<LocaleSetting> {
    try {
      const settings = await this.getAllSettings();
      return settings.locale;
    } catch (error) {
      this.logger.errors('Failed to get locale setting', error);
      return 'en'; // Fallback to English
    }
  }

  async setLocaleSetting(locale: LocaleSetting): Promise<void> {
    try {
      const settings = await this.getAllSettings();
      settings.locale = locale;
      await this.storageService.setObject(this.STORAGE_KEY, settings);
      this.logger.log(`Locale setting saved: ${locale}`);
    } catch (error) {
      this.logger.errors('Failed to set locale setting', error);
      throw error;
    }
  }

  async getAllSettings(): Promise<UserSettings> {
    try {
      const stored = await this.storageService.getObject<UserSettings>(this.STORAGE_KEY);
      
      // Return defaults if nothing is stored or if stored data is invalid
      if (!stored || !this.isValidSettings(stored)) {
        // Detect browser language once and use as default
        const browserLang = navigator.language.toLowerCase();
        const browserLocale: LocaleSetting = browserLang.startsWith('vi') ? 'vi' : 'en';
        
        const defaults: UserSettings = {
          theme: 'auto',
          locale: browserLocale
        };
        
        // Save the detected locale immediately
        await this.storageService.setObject(this.STORAGE_KEY, defaults);
        this.logger.log(`Browser locale detected and saved: ${browserLocale}`);
        
        return defaults;
      }
      
      return stored;
    } catch (error) {
      this.logger.errors('Failed to get all settings', error);
      // Return defaults on any error
      const browserLang = navigator.language.toLowerCase();
      const browserLocale: LocaleSetting = browserLang.startsWith('vi') ? 'vi' : 'en';
      return {
        theme: 'auto',
        locale: browserLocale
      };
    }
  }

  async resetToDefaults(): Promise<void> {
    try {
      // Detect browser language when resetting
      const browserLang = navigator.language.toLowerCase();
      const browserLocale: LocaleSetting = browserLang.startsWith('vi') ? 'vi' : 'en';
      
      const defaults: UserSettings = {
        theme: 'auto',
        locale: browserLocale
      };
      await this.storageService.setObject(this.STORAGE_KEY, defaults);
      this.logger.log(`Settings reset to defaults with locale: ${browserLocale}`);
    } catch (error) {
      this.logger.errors('Failed to reset settings to defaults', error);
      throw error;
    }
  }

  private isValidSettings(obj: any): obj is UserSettings {
    return (
      obj &&
      typeof obj === 'object' &&
      typeof obj.theme === 'string' &&
      ['auto', 'morning', 'night'].includes(obj.theme) &&
      typeof obj.locale === 'string' &&
      ['en', 'vi'].includes(obj.locale)
    );
  }
}