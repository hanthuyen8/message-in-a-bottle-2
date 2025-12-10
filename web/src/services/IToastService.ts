import type IService from "./IService.ts";

export interface ToastOptions {
  message: string;
  type?: 'info' | 'success' | 'update';
  duration?: number;
  persistent?: boolean;
  action?: {
    text: string;
    onClick: () => void;
  };
}

export default interface IToastService extends IService {
  showToast(options: ToastOptions): string;
  removeToast(id: string): void;
}