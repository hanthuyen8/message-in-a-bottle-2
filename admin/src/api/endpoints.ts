import { apiClient } from './client';
import { 
  MessagesResponse, 
  AllRepliesResponse,
  Statistics, 
  ClassifyMessageRequest, 
  UpdateMessageContentRequest,
  Reply,
  UpdateReplyContentRequest,
  Message,
  ApiResponse,
  FeedbackResponse,
  Feedback
} from '../types';
import { encodeToBase64 } from '../utils/base64';

export const messagesApi = {
  // Get paginated list of messages
  getMessages: async (page: number = 1, limit: number = 20): Promise<ApiResponse<MessagesResponse>> => {
    return apiClient.get<MessagesResponse>(`/messages?page=${page}&limit=${limit}`);
  },

  // Classify a message with a tag
  classifyMessage: async (id: number, tag: 'gentle' | 'strong'): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>('/messages/classify', { id, tag });
  },

  // Update message content
  updateMessageContent: async (id: number, content: string): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>('/messages/content', { id, content: encodeToBase64(content) });
  },

  // Delete a message
  deleteMessage: async (id: number): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>('/messages/delete', { id });
  },

  // Get statistics
  getStatistics: async (): Promise<ApiResponse<Statistics>> => {
    return apiClient.get<Statistics>('/statistics');
  },

  // Get replies for a message
  getRepliesForMessage: async (messageId: number): Promise<ApiResponse<Reply[]>> => {
    return apiClient.get<Reply[]>(`/messages/${messageId}/replies`);
  },

  // Update reply content
  updateReplyContent: async (replyId: number, content: string): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>('/replies/content', { id: replyId, content: encodeToBase64(content) });
  },

  // Delete a reply
  deleteReply: async (replyId: number): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>('/replies/delete', { id: replyId });
  },

  // Get all replies with pagination
  getAllReplies: async (page: number = 1, limit: number = 20): Promise<ApiResponse<AllRepliesResponse>> => {
    return apiClient.get<AllRepliesResponse>(`/replies?page=${page}&limit=${limit}`);
  },

  // Get a single message by ID
  getMessageById: async (id: number): Promise<ApiResponse<Message>> => {
    return apiClient.get<Message>(`/messages/${id}`);
  },

  // Reply to a message
  replyToMessage: async (messageId: number, content: string): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>(`/messages/${messageId}/reply`, { content: encodeToBase64(content) });
  },

  // Get online users count
  getOnlineUsers: async (): Promise<ApiResponse<{ totalConnections: number; uniqueUsers: number }>> => {
    return apiClient.get<{ totalConnections: number; uniqueUsers: number }>('/online-users');
  }
};

export const feedbackApi = {
  // Get paginated list of feedback
  getFeedback: async (page: number = 1, limit: number = 20): Promise<ApiResponse<FeedbackResponse>> => {
    return apiClient.get<FeedbackResponse>(`/feedback?page=${page}&limit=${limit}`);
  },

  // Reply to feedback
  replyToFeedback: async (feedbackId: number, content: string): Promise<ApiResponse<{ message: string }>> => {
    return apiClient.post<{ message: string }>(`/feedback/${feedbackId}/reply`, { content: encodeToBase64(content) });
  },
};