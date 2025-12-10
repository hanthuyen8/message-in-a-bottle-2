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
import { Reply } from '../types';
import { showAlert } from '../utils/alert';

export const AllRepliesScreen: React.FC<any> = ({ navigation }) => {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const loadReplies = useCallback(async (pageNum: number = 1, append: boolean = false) => {
    try {
      if (!append) setLoading(true);
      
      const response = await messagesApi.getAllReplies(pageNum, 20);
      
      if (isSuccessResponse(response)) {
        const newReplies = response.data.replies;
        
        if (append) {
          setReplies(prev => [...prev, ...newReplies]);
        } else {
          setReplies(newReplies);
        }
        
        const { total, limit } = response.data.pagination;
        setTotalPages(Math.ceil(total / limit));
        setPage(pageNum);
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to load replies');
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
    loadReplies();
  }, [loadReplies]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadReplies(1, false);
  };

  const handleLoadMore = () => {
    if (page < totalPages && !loadingMore && !loading) {
      setLoadingMore(true);
      loadReplies(page + 1, true);
    }
  };

  const handleEdit = async (id: number, content: string) => {
    setActionLoading(id);
    try {
      const response = await messagesApi.updateReplyContent(id, content);
      
      if (isSuccessResponse(response)) {
        setReplies(prev => 
          prev.map(reply => 
            reply.id === id ? { ...reply, content } : reply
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

  const handleDelete = async (id: number) => {
    setActionLoading(id);
    try {
      const response = await messagesApi.deleteReply(id);
      
      if (isSuccessResponse(response)) {
        setReplies(prev => prev.filter(reply => reply.id !== id));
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
    navigation?.navigate('Messages', { 
      screen: 'MessageDetail', 
      params: { messageId } 
    });
  };

  const renderReply = ({ item }: { item: Reply }) => (
    <View style={styles.replyContainer}>
      <TouchableOpacity 
        style={styles.messageReference}
        onPress={() => handleViewMessage(item.message_id)}
      >
        <Text style={styles.messageReferenceText}>Message #{item.message_id} →</Text>
      </TouchableOpacity>
      <ReplyCard
        reply={item}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onViewMessage={handleViewMessage}
        loading={actionLoading === item.id}
      />
    </View>
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footer}>
        <ActivityIndicator size="small" color="#1976D2" />
        <Text style={styles.footerText}>Loading more replies...</Text>
      </View>
    );
  };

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
  replyContainer: {
    marginBottom: 4,
  },
  messageReference: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginHorizontal: 16,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  messageReferenceText: {
    fontSize: 12,
    color: '#1976D2',
    fontWeight: '600',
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