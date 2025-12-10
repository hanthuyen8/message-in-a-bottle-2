import { motion, AnimatePresence } from 'framer-motion';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { toastsAtom, removeToastAtom, type Toast } from '../atoms/toast';
import { NotificationSettings } from './NotificationSettings';
import styles from './Toast.module.css';

interface ToastItemProps {
  toast: Toast;
  onRemove: (id: string) => void;
  onOpenNotificationSettings: () => void;
}

function ToastItem({ toast, onRemove, onOpenNotificationSettings }: ToastItemProps) {
  const { t } = useTranslation();
  
  const getIcon = () => {
    switch (toast.type) {
      case 'success':
        return '🌊';
      case 'update':
        return '🔄';
      case 'info':
      default:
        return '💌';
    }
  };

  // Check if message is a translation key or raw text
  const getMessage = () => {
    // If message starts with 'toast.', treat it as a translation key
    if (toast.message.startsWith('toast.')) {
      try {
        return t(toast.message);
      } catch {
        return toast.message; // Fallback to raw message if translation fails
      }
    }
    return toast.message;
  };

  return (
    <motion.div
      className={`${styles.toast} ${styles[toast.type]}`}
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      transition={{ duration: 0.3, ease: [0.22, 0.61, 0.36, 1] }}
    >
      <span className={styles.toastIcon}>{getIcon()}</span>
      <span className={styles.toastMessage}>{getMessage()}</span>
      <div className={styles.toastActions}>
        {toast.action && (
          <button
            className={styles.actionButton}
            onClick={toast.action.onClick}
            aria-label={toast.action.text}
          >
            {toast.action.text}
          </button>
        )}
        <button
          className={styles.closeButton}
          onClick={() => {
            onOpenNotificationSettings();
            onRemove(toast.id);
          }}
          aria-label="Close notification"
        >
          ×
        </button>
      </div>
    </motion.div>
  );
}

export function ToastContainer() {
  const [toasts] = useAtom(toastsAtom);
  const [, removeToast] = useAtom(removeToastAtom);
  const [isNotificationSettingsOpen, setIsNotificationSettingsOpen] = useState(false);

  const handleOpenNotificationSettings = () => {
    setIsNotificationSettingsOpen(true);
  };

  const handleCloseNotificationSettings = () => {
    setIsNotificationSettingsOpen(false);
  };

  return (
    <>
      <div className={styles.toastContainer}>
        <AnimatePresence>
          {toasts.map((toast) => (
            <ToastItem
              key={toast.id}
              toast={toast}
              onRemove={removeToast}
              onOpenNotificationSettings={handleOpenNotificationSettings}
            />
          ))}
        </AnimatePresence>
      </div>
      <NotificationSettings 
        isOpen={isNotificationSettingsOpen}
        onClose={handleCloseNotificationSettings}
      />
    </>
  );
}