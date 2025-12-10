// API Response Types - matches actual server response format
export interface SuccessApiResponse<T> {
  data: T;
}

export interface ErrorApiResponse {
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = SuccessApiResponse<T> | ErrorApiResponse;

// Message Types
export interface Message {
  id: number;
  uid: number;
  username: string;
  nick_name: string | null;
  content: string;
  created_at: string;
  tags: string[] | null;
  reply_count: number;
}

export interface MessagesResponse {
  messages: Message[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

// Reply Types
export interface Reply {
  id: number;
  uid: number;
  username: string;
  nick_name: string | null;
  message_id: number;
  content: string;
  created_at: string;
  score: number;
}

export interface RepliesResponse {
  replies: Reply[];
}

export interface AllRepliesResponse {
  replies: Reply[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

// Statistics Types
export interface Statistics {
  totalUsers: number;
  totalMessages: number;
  totalReplies: number;
  totalReadMessages: number;
}

// Request Types
export interface ClassifyMessageRequest {
  tag: 'gentle' | 'strong';
}

export interface UpdateMessageContentRequest {
  content: string;
}

export interface UpdateReplyContentRequest {
  content: string;
}

export interface CreateReplyRequest {
  content: string;
}

// Feedback Types
export interface Feedback {
  id: number;
  uid: number;
  username: string;
  nick_name: string | null;
  message: string;
  created_at: string;
  reply: string | null;
  reply_at: string | null;
  read_at: string | null;
}

export interface FeedbackResponse {
  feedback: Feedback[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface FeedbackReplyRequest {
  content: string;
}