import { atom } from 'jotai';
import type { FeedbackWithReply } from '../services/IServerService';

export const feedbackListAtom = atom<FeedbackWithReply[]>([]);

export const unreadFeedbackCountAtom = atom<number>((get) => {
  const feedbackList = get(feedbackListAtom);
  return feedbackList.filter(feedback => feedback.reply && !feedback.read_at).length;
});

export const hasUnreadFeedbackAtom = atom<boolean>((get) => {
  const unreadCount = get(unreadFeedbackCountAtom);
  return unreadCount > 0;
});

export const setFeedbackListAtom = atom(
  null,
  (_get, set, feedbackList: FeedbackWithReply[]) => {
    set(feedbackListAtom, feedbackList);
  }
);

export const updateFeedbackReadStatusAtom = atom(
  null,
  (get, set, feedbackId: number) => {
    const currentList = get(feedbackListAtom);
    const updatedList = currentList.map(feedback => 
      feedback.id === feedbackId 
        ? { ...feedback, read_at: new Date().toISOString() }
        : feedback
    );
    set(feedbackListAtom, updatedList);
  }
);