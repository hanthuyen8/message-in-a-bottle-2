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
import { FeedbackCard } from '../components/FeedbackCard';
import { feedbackApi } from '../api/endpoints';
import { isSuccessResponse, isErrorResponse } from '../api/client';
import { Feedback } from '../types';
import { showAlert } from '../utils/alert';

export const FeedbackScreen: React.FC<any> = ({ navigation }) => {
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const loadFeedback = useCallback(async (pageNum: number = 1, append: boolean = false) => {
    try {
      if (!append) setLoading(true);
      
      const response = await feedbackApi.getFeedback(pageNum, 20);
      
      if (isSuccessResponse(response)) {
        const newFeedback = response.data.feedback;
        
        if (append) {
          setFeedback(prev => [...prev, ...newFeedback]);
        } else {
          setFeedback(newFeedback);
        }
        
        const { total, limit } = response.data.pagination;
        setTotalPages(Math.ceil(total / limit));
        setPage(pageNum);
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to load feedback');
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
    loadFeedback();
  }, [loadFeedback]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeedback(1, false);
  };

  const handleLoadMore = () => {
    if (page < totalPages && !loadingMore && !loading) {
      setLoadingMore(true);
      loadFeedback(page + 1, true);
    }
  };

  const handleReply = async (id: number, content: string) => {
    setActionLoading(id);
    try {
      const response = await feedbackApi.replyToFeedback(id, content);
      
      if (isSuccessResponse(response)) {
        // Update the feedback in the list
        setFeedback(prev => 
          prev.map(f => 
            f.id === id 
              ? { ...f, reply: content, reply_at: new Date().toISOString() }
              : f
          )
        );
        showAlert('Success', 'Reply sent successfully');
      } else if (isErrorResponse(response)) {
        showAlert('Error', response.error.message || 'Failed to send reply');
      }
    } catch (error) {
      showAlert('Error', (error as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const renderFeedback = ({ item }: { item: Feedback }) => (
    <FeedbackCard
      feedback={item}
      onReply={handleReply}
      loading={actionLoading === item.id}
    />
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footer}>
        <ActivityIndicator size="small" color="#1976D2" />
        <Text style={styles.footerText}>Loading more feedback...</Text>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No feedback found</Text>
        <TouchableOpacity onPress={() => loadFeedback()} style={styles.retryButton}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderHeader = () => {
    const unreadCount = feedback.filter(f => !f.read_at).length;
    const unrepliedCount = feedback.filter(f => !f.reply).length;
    
    return (
      <View style={styles.header}>
        <View style={styles.statsContainer}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{feedback.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statNumber, { color: '#F44336' }]}>{unreadCount}</Text>
            <Text style={styles.statLabel}>Unread</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statNumber, { color: '#FF9800' }]}>{unrepliedCount}</Text>
            <Text style={styles.statLabel}>Unreplied</Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading && feedback.length === 0) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading feedback...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={feedback}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderFeedback}
        ListHeaderComponent={renderHeader}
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
  header: {
    backgroundColor: '#fff',
    margin: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  stat: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1976D2',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textTransform: 'uppercase',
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