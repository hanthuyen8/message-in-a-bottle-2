import { useState } from 'react';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { Modal } from './Modal';
import { Button } from './Button';
import { 
  notificationSettingsAtom, 
  notificationTypes, 
  type NotificationType 
} from '../atoms/notifications';
import styles from './NotificationSettings.module.css';

interface NotificationSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationSettings({ isOpen, onClose }: NotificationSettingsProps) {
  const { t } = useTranslation();
  const [settings, setSettings] = useAtom(notificationSettingsAtom);
  const [localSettings, setLocalSettings] = useState(settings);

  const handleToggle = (type: NotificationType) => {
    setLocalSettings(prev => ({
      ...prev,
      [type]: !prev[type]
    }));
  };

  const handleSave = () => {
    setSettings(localSettings);
    onClose();
  };

  const handleCancel = () => {
    setLocalSettings(settings);
    onClose();
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={handleCancel}
      showCloseButton={true}
    >
      <div className={styles.container}>
        <h3 className={styles.description}>
          {t('notifications.title')}
        </h3>
        <p className={styles.description}>
          {t('notifications.description')}
        </p>

        <div className={styles.settingsList}>
          {Object.values(notificationTypes).map((notification) => (
            <div key={notification.key} className={styles.settingItem}>
              <div className={styles.settingInfo}>
                <p className={styles.settingDescription}>
                  {t(notification.descriptionKey)}
                </p>
              </div>
              
              <button
                className={`${styles.toggle} ${localSettings[notification.key] ? styles.toggleOn : styles.toggleOff}`}
                onClick={() => handleToggle(notification.key)}
                aria-pressed={localSettings[notification.key]}
                aria-label={`${t('notifications.toggle')} ${t(notification.descriptionKey)}`}
              >
                <div className={styles.toggleSlider} />
              </button>
            </div>
          ))}
        </div>

        <div className={styles.actions}>
          <Button 
            variant="secondary" 
            onClick={handleCancel}
            className={styles.cancelButton}
          >
            {t('notifications.cancel')}
          </Button>
          <Button 
            onClick={handleSave}
            className={styles.saveButton}
          >
            {t('notifications.save')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}