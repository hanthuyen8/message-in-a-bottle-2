import { atom } from 'jotai';
import services from '../services';
import type { Locale } from './locale';

// This atom stores the user's subscription status
export const subscriptionStatusAtom = atom<boolean>(false);

// Initialize subscription status from storage
export const initializeSubscriptionAtom = atom(
  null,
  async (_get, set) => {
    try {
      const subscriptionService = services.subscriptionService;
      if (subscriptionService) {
        const isSubscribed = await subscriptionService.getSubscriptionStatus();
        set(subscriptionStatusAtom, isSubscribed);
      }
    } catch (error) {
      console.error('Failed to load subscription status:', error);
      // Fallback to not subscribed
      set(subscriptionStatusAtom, false);
    }
  }
);

// Subscribe to email updates
export const subscribeAtom = atom(
  null,
  async (_get, set, { email, language }: { email: string; language: Locale }) => {
    try {
      const subscriptionService = services.subscriptionService;
      if (subscriptionService) {
        const result = await subscriptionService.subscribe(email, language);
        if (result.success) {
          set(subscriptionStatusAtom, true);
          return { success: true, error: '' };
        } else {
          return { success: false, error: result.error };
        }
      }
      return { success: false, error: 'Subscription service not available' };
    } catch (error) {
      console.error('Failed to subscribe:', error);
      return { success: false, error: 'Failed to subscribe. Please try again.' };
    }
  }
);

// Unsubscribe from email updates
export const unsubscribeAtom = atom(
  null,
  async (_get, set) => {
    try {
      const subscriptionService = services.subscriptionService;
      if (subscriptionService) {
        const result = await subscriptionService.unsubscribe();
        if (result.success) {
          set(subscriptionStatusAtom, false);
          return { success: true, error: '' };
        } else {
          return { success: false, error: result.error };
        }
      }
      return { success: false, error: 'Subscription service not available' };
    } catch (error) {
      console.error('Failed to unsubscribe:', error);
      return { success: false, error: 'Failed to unsubscribe. Please try again.' };
    }
  }
);