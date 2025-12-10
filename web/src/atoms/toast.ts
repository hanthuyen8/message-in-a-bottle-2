import { atom } from 'jotai';

export interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'update';
  duration: number;
  persistent?: boolean;
  action?: {
    text: string;
    onClick: () => void;
  };
}

export const toastsAtom = atom<Toast[]>([]);

export const addToastAtom = atom(
  null,
  (get, set, toast: Omit<Toast, 'id'>) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const newToast: Toast = { ...toast, id };
    const currentToasts = get(toastsAtom);
    set(toastsAtom, [...currentToasts, newToast]);
    
    // Auto-remove after duration (unless persistent)
    if (!toast.persistent) {
      setTimeout(() => {
        const toasts = get(toastsAtom);
        set(toastsAtom, toasts.filter(t => t.id !== id));
      }, toast.duration);
    }
    
    return id;
  }
);

export const removeToastAtom = atom(
  null,
  (get, set, id: string) => {
    const currentToasts = get(toastsAtom);
    set(toastsAtom, currentToasts.filter(toast => toast.id !== id));
  }
);