import { useState, useRef, useEffect } from 'react';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { themeModeAtom, toggleThemeAtom } from '../atoms/theme';
import { localeAtom, toggleLocaleAtom } from '../atoms/locale';
import { hasUnreadFeedbackAtom } from '../atoms/feedback';
import { Button } from './Button';
import { NotificationSettings } from './NotificationSettings';
import styles from './SettingsDropdown.module.css';
import cogIcon from '../assets/cog.svg';
import lifebuoyIcon from '../assets/lifebuoy.webp';

interface SettingsDropdownProps {
    onHelpClick: () => void;
    onWhatsNewClick: () => void;
    onRoadmapClick: () => void;
    onLighthouseClick: () => void;
    onMailBoxClick: () => void;
}

const APP_VERSION = '2.0';

export function SettingsDropdown({ onHelpClick, onWhatsNewClick, onRoadmapClick, onLighthouseClick, onMailBoxClick }: SettingsDropdownProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isNotificationSettingsOpen, setIsNotificationSettingsOpen] = useState(false);
  const [themeMode] = useAtom(themeModeAtom);
  const [, toggleTheme] = useAtom(toggleThemeAtom);
  const [locale] = useAtom(localeAtom);
  const [, toggleLanguage] = useAtom(toggleLocaleAtom);
  const [hasUnreadFeedback] = useAtom(hasUnreadFeedbackAtom);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const getThemeDisplayText = () => {
    if (themeMode === 'auto') {
      return t('theme.auto');
    }
    return themeMode === 'morning' ? t('theme.morning') : t('theme.night');
  };

  const getLanguageDisplayText = () => {
    return locale === 'en' ? t('language.english') : t('language.vietnamese');
  };

  const handleLanguageToggle = () => {
    toggleLanguage();
  };

  const handleItemClick = (action: () => void) => {
    action();
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className={styles.container} ref={dropdownRef}>
      <Button 
        onClick={() => setIsOpen(!isOpen)} 
        variant="ghost" 
        className={styles.settingsButton}
      >
        <img 
          src={cogIcon}
          alt="Settings"
          className={styles.settingsIcon} 
          width="40" 
          height="40"
        />
        {hasUnreadFeedback && <div className={styles.redDot} />}
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className={styles.dropdown}
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            <div className={styles.dropdownContent}>
              <button 
                className={styles.dropdownItem}
                onClick={() => handleItemClick(onHelpClick)}
              >
                {t('main.helpButton')}
              </button>
              
              <button 
                className={styles.dropdownItem}
                onClick={() => handleItemClick(onRoadmapClick)}
              >
                {t('main.roadmapButton')}
              </button>
              
              <button 
                className={styles.dropdownItem}
                onClick={() => handleItemClick(onLighthouseClick)}
              >
                <img 
                  src={lifebuoyIcon}
                  alt=""
                  className={styles.menuIcon}
                  width="16" 
                  height="16"
                />
                {t('main.lighthouseButton')}
              </button>
              
              <button 
                className={`${styles.dropdownItem} ${hasUnreadFeedback ? styles.dropdownItemWithDot : ''}`}
                onClick={() => handleItemClick(onMailBoxClick)}
              >
                {t('main.mailBoxButton')}
                {hasUnreadFeedback && <div className={styles.redDot} />}
              </button>
              
              <button 
                className={styles.dropdownItem}
                onClick={() => handleItemClick(() => setIsNotificationSettingsOpen(true))}
              >
                {t('main.notificationSettings')}
              </button>
              
              <button 
                className={styles.dropdownItem}
                onClick={() => handleItemClick(handleLanguageToggle)}
              >
                {getLanguageDisplayText()}
              </button>
              
              <button 
                className={styles.dropdownItem}
                onClick={() => handleItemClick(toggleTheme)}
              >
                {getThemeDisplayText()}
              </button>
              
              <div 
                className={styles.versionItem}
                onClick={() => handleItemClick(onWhatsNewClick)}
              >
                {t('main.version')} {APP_VERSION}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <NotificationSettings 
        isOpen={isNotificationSettingsOpen}
        onClose={() => setIsNotificationSettingsOpen(false)}
      />
    </div>
  );
}