import { Platform, Alert } from 'react-native';

export interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export const showAlert = (
  title: string,
  message: string,
  buttons: AlertButton[] = [{ text: 'OK' }]
) => {
  if (Platform.OS === 'web') {
    // For web, use window.confirm for simple confirmations
    if (buttons.length === 2) {
      const confirmed = window.confirm(`${title}\n\n${message}`);
      if (confirmed) {
        const confirmButton = buttons.find(btn => btn.style !== 'cancel');
        confirmButton?.onPress?.();
      } else {
        const cancelButton = buttons.find(btn => btn.style === 'cancel');
        cancelButton?.onPress?.();
      }
    } else {
      // For single button alerts
      window.alert(`${title}\n\n${message}`);
      buttons[0]?.onPress?.();
    }
  } else {
    // Use React Native's Alert for mobile platforms
    Alert.alert(title, message, buttons);
  }
};