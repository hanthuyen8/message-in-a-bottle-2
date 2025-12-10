import type IToastService from "../IToastService.ts";
import type { ToastOptions } from "../IToastService.ts";
import { addToastAtom, removeToastAtom, toastsAtom } from "../../atoms/toast.ts";
import { getDefaultStore } from 'jotai';

const store = getDefaultStore();
const DEFAULT_TOAST_DURATION = 3000; // 3 seconds

export default class ToastManager implements IToastService {
    private activeMessages = new Set<string>();

    async initialize(): Promise<void> {
        // Nothing to initialize for toast manager
    }

    showToast(options: ToastOptions): string {
        const { 
            message, 
            type = 'info', 
            duration = DEFAULT_TOAST_DURATION,
            persistent = false,
            action 
        } = options;
        
        // Check if this message is already being displayed
        if (this.activeMessages.has(message)) {
            // Return empty string to indicate the toast was discarded
            return '';
        }

        // Add message to active set
        this.activeMessages.add(message);
        
        const toastId = store.set(addToastAtom, { 
            message, 
            type, 
            duration,
            persistent,
            action 
        });
        
        // Remove message from active set when toast completes (only for non-persistent toasts)
        if (!persistent) {
            setTimeout(() => {
                this.activeMessages.delete(message);
            }, duration);
        }
        
        return toastId;
    }

    removeToast(id: string): void {
        // Find and remove the toast from active messages when manually removed
        const toasts = store.get(toastsAtom);
        const toastToRemove = toasts.find(t => t.id === id);
        if (toastToRemove) {
            this.activeMessages.delete(toastToRemove.message);
        }
        
        store.set(removeToastAtom, id);
    }

    destroy(): void {
        // Nothing to destroy for toast manager
    }
}