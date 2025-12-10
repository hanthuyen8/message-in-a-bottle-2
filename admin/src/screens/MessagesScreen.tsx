import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity
} from 'react-native';
import { MessageCard } from '../components/MessageCard';
import { messagesApi } from '../api/endpoints';
import { isSuccessResponse, isErrorResponse } from '../api/client';
import { Message } from '../types';
import { showAlert } from '../utils/alert';

export const MessagesScreen: React.FC<any> = ({ navigation }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const loadMessages = useCallback(async (pageNum: number = 1, append: boolean = false) => {
    try {
      if (!append) setLoading(true);
      
      const response = await messagesApi.getMessages(pageNum, 20);
      
      if (isSuccessResponse(response)) {
        const newMessages = response.data.messages;
        
        if (append) {
          setMessages(prev => [...prev, ...newMessages]);
        } else {
          setMessages(newMessages);
        }
        
        const { total, limit } = response.data.pagination;
        setTotalPages(Math.ceil(total / limit));
        setPage(pageNum);
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to load messages');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadMessages(1, false);
  };

  const handleLoadMore = () => {
    if (page < totalPages && !loadingMore && !loading) {
      setLoadingMore(true);
      loadMessages(page + 1, true);
    }
  };

  const handleClassify = async (id: number, tag: 'gentle' | 'strong') => {
    setActionLoading(id);
    try {
      const response = await messagesApi.classifyMessage(id, tag);
      
      if (isSuccessResponse(response)) {
        // Update the message in the list
        setMessages(prev => 
          prev.map(msg => 
            msg.id === id 
              ? { ...msg, tags: [...(msg.tags || []).filter(t => t !== tag), tag] }
              : msg
          )
        );
        showAlert('Success', response.data.message || `Message classified as ${tag}`);
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to classify message');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleEdit = async (id: number, content: string) => {
    setActionLoading(id);
    try {
      const response = await messagesApi.updateMessageContent(id, content);
      
      if (isSuccessResponse(response)) {
        // Update the message content in the list
        setMessages(prev => 
          prev.map(msg => 
            msg.id === id ? { ...msg, content } : msg
          )
        );
        showAlert('Success', 'Message updated successfully');
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to update message');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: number) => {
    setActionLoading(id);
    try {
      const response = await messagesApi.deleteMessage(id);
      
      if (isSuccessResponse(response)) {
        // Remove the message from the list
        setMessages(prev => prev.filter(msg => msg.id !== id));
        showAlert('Success', 'Message deleted successfully');
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to delete message');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleViewReplies = (message: Message) => {
    navigation?.navigate('Replies', { message });
  };

  const handleReply = (messageId: number) => {
    navigation?.navigate('MessageDetail', { messageId });
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <MessageCard
      message={item}
      onClassify={handleClassify}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onViewReplies={handleViewReplies}
      onReply={handleReply}
      loading={actionLoading === item.id}
    />
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footer}>
        <ActivityIndicator size="small" color="#1976D2" />
        <Text style={styles.footerText}>Loading more messages...</Text>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No messages found</Text>
        <TouchableOpacity onPress={() => loadMessages()} style={styles.retryButton}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading && messages.length === 0) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading messages...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderMessage}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#1976D2']}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  listContent: {
    paddingVertical: 8,
    flexGrow: 1,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    marginTop: 8,
    fontSize: 14,
    color: '#666',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#1976D2',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});