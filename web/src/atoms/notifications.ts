import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

export type NotificationType = 'newBottle' | 'bottlePicked' | 'mailboxNew';

export interface NotificationConfig {
  key: NotificationType;
  descriptionKey: string;
  enabled: boolean;
}

export const notificationTypes: Record<NotificationType, Omit<NotificationConfig, 'enabled'>> = {
  newBottle: {
    key: 'newBottle',
    descriptionKey: 'notifications.desc.newBottle'
  },
  bottlePicked: {
    key: 'bottlePicked', 
    descriptionKey: 'notifications.desc.bottlePicked'
  },
  mailboxNew: {
    key: 'mailboxNew',
    descriptionKey: 'notifications.desc.mailboxNew'
  }
};

export const defaultNotificationSettings: Record<NotificationType, boolean> = {
  newBottle: true,
  bottlePicked: true,
  mailboxNew: true
};

export const notificationSettingsAtom = atomWithStorage(
  'message-in-bottle-notifications',
  defaultNotificationSettings
);

export const toggleNotificationAtom = atom(
  null,
  (get, set, type: NotificationType) => {
    const currentSettings = get(notificationSettingsAtom);
    set(notificationSettingsAtom, {
      ...currentSettings,
      [type]: !currentSettings[type]
    });
  }
);

export const isNotificationEnabledAtom = atom((get) => {
  const settings = get(notificationSettingsAtom);
  return (type: NotificationType) => settings[type];
});