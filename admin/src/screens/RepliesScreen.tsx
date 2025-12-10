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
import { ReplyCard } from '../components/ReplyCard';
import { messagesApi } from '../api/endpoints';
import { isSuccessResponse, isErrorResponse } from '../api/client';
import { Reply, Message } from '../types';
import { showAlert } from '../utils/alert';

export const RepliesScreen: React.FC<any> = ({ route, navigation }) => {
  const { message } = route.params;
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const loadReplies = useCallback(async () => {
    try {
      setLoading(true);
      const response = await messagesApi.getRepliesForMessage(message.id);
      
      if (isSuccessResponse(response)) {
        setReplies(response.data);
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to load replies');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [message.id]);

  useEffect(() => {
    loadReplies();
  }, [loadReplies]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadReplies();
  };

  const handleEditReply = async (replyId: number, content: string) => {
    setActionLoading(replyId);
    try {
      const response = await messagesApi.updateReplyContent(replyId, content);
      
      if (isSuccessResponse(response)) {
        setReplies(prev => 
          prev.map(reply => 
            reply.id === replyId ? { ...reply, content } : reply
          )
        );
        showAlert('Success', 'Reply updated successfully');
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to update reply');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteReply = async (replyId: number) => {
    setActionLoading(replyId);
    try {
      const response = await messagesApi.deleteReply(replyId);
      
      if (isSuccessResponse(response)) {
        setReplies(prev => prev.filter(reply => reply.id !== replyId));
        showAlert('Success', 'Reply deleted successfully');
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to delete reply');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleViewMessage = (messageId: number) => {
    navigation?.navigate('MessageDetail', { messageId });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  const renderReply = ({ item }: { item: Reply }) => (
    <ReplyCard
      reply={item}
      onEdit={handleEditReply}
      onDelete={handleDeleteReply}
      onViewMessage={handleViewMessage}
      loading={actionLoading === item.id}
    />
  );

  const renderHeader = () => (
    <View style={styles.messageContainer}>
      <View style={styles.messageHeader}>
        <Text style={styles.messageTitle}>Original Message</Text>
        <Text style={styles.messageId}>#{message.id}</Text>
      </View>
      
      <View style={styles.messageUserInfo}>
        <Text style={styles.messageUsername}>@{message.username}</Text>
        {message.nick_name && (
          <Text style={styles.messageNickname}>({message.nick_name})</Text>
        )}
      </View>
      
      <Text style={styles.messageContent}>{message.content}</Text>
      <Text style={styles.messageDate}>{formatDate(message.created_at)}</Text>
      
      <View style={styles.replyCountContainer}>
        <Text style={styles.replyCountText}>
          {replies.length} {replies.length === 1 ? 'Reply' : 'Replies'}
        </Text>
      </View>
    </View>
  );

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No replies found</Text>
        <TouchableOpacity onPress={() => loadReplies()} style={styles.retryButton}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading && replies.length === 0) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading replies...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={replies}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderReply}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#1976D2']}
          />
        }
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
  messageContainer: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#1976D2',
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  messageTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
  },
  messageId: {
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },
  messageUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  messageUsername: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  messageNickname: {
    fontSize: 13,
    color: '#666',
    marginLeft: 8,
  },
  messageContent: {
    fontSize: 15,
    lineHeight: 21,
    color: '#333',
    marginBottom: 8,
  },
  messageDate: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
  },
  replyCountContainer: {
    backgroundColor: '#f0f7ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  replyCountText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1976D2',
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