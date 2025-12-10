import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import enCommon from './locales/en/common.json';
import viCommon from './locales/vi/common.json';
import enPrivacy from './locales/en/privacy.json';
import viPrivacy from './locales/vi/privacy.json';
import enTerms from './locales/en/terms.json';
import viTerms from './locales/vi/terms.json';
import enFooter from './locales/en/footer.json';
import viFooter from './locales/vi/footer.json';
import enWorldmap from './locales/en/worldmap.json';
import viWorldmap from './locales/vi/worldmap.json';
import enChangelog from './locales/en/changelog.json';
import viChangelog from './locales/vi/changelog.json';
import enRoadmap from './locales/en/roadmap.json';
import viRoadmap from './locales/vi/roadmap.json';

const resources = {
  en: {
    common: enCommon,
    privacy: enPrivacy,
    terms: enTerms,
    footer: enFooter,
    worldmap: enWorldmap,
    changelog: enChangelog,
    roadmap: enRoadmap,
  },
  vi: {
    common: viCommon,
    privacy: viPrivacy,
    terms: viTerms,
    footer: viFooter,
    worldmap: viWorldmap,
    changelog: viChangelog,
    roadmap: viRoadmap,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: undefined, // Let LanguageDetector handle this
    fallbackLng: 'en',
    defaultNS: 'common',
    
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: 'i18nextLng',
      caches: ['localStorage'],
    },

    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;