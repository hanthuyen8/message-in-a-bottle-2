import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity
} from 'react-native';
import { StatCard } from '../components/StatCard';
import { messagesApi } from '../api/endpoints';
import { isSuccessResponse, isErrorResponse } from '../api/client';
import { Statistics } from '../types';

export const StatisticsScreen: React.FC = () => {
  const [stats, setStats] = useState<Statistics | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStatistics = async () => {
    try {
      setLoading(true);
      const [statsResponse, onlineResponse] = await Promise.all([
        messagesApi.getStatistics(),
        messagesApi.getOnlineUsers()
      ]);
      
      if (isSuccessResponse(statsResponse)) {
        setStats(statsResponse.data);
      } else if (isErrorResponse(statsResponse)) {
        Alert.alert('Error', statsResponse.error.message || 'Failed to load statistics');
      }

      if (isSuccessResponse(onlineResponse)) {
        setOnlineUsers(onlineResponse.data.uniqueUsers);
      } else if (isErrorResponse(onlineResponse)) {
        console.warn('Failed to load online users:', onlineResponse.error.message);
      }
    } catch (error) {
      Alert.alert('Error', 'Network error occurred');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStatistics();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadStatistics();
  };

  if (loading && !stats) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading statistics...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#1976D2']}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Statistics</Text>
          <Text style={styles.subtitle}>System overview and metrics</Text>
        </View>

        {stats ? (
          <View style={styles.stats}>
            <StatCard
              title="Online Users"
              value={onlineUsers}
              color="#4CAF50"
            />
            <StatCard
              title="Total Users"
              value={stats.totalUsers}
              color="#2196F3"
            />
            <StatCard
              title="Total Messages"
              value={stats.totalMessages}
              color="#9C27B0"
            />
            <StatCard
              title="Total Replies"
              value={stats.totalReplies}
              color="#FF5722"
            />
            <StatCard
              title="Read Messages"
              value={stats.totalReadMessages}
              color="#00BCD4"
            />
            
            {stats.totalUsers > 0 && (
              <StatCard
                title="Messages per User"
                value={Math.round((stats.totalMessages / stats.totalUsers) * 100) / 100}
                color="#FF9800"
              />
            )}
            
            {stats.totalMessages > 0 && (
              <StatCard
                title="Replies per Message"
                value={Math.round((stats.totalReplies / stats.totalMessages) * 100) / 100}
                color="#607D8B"
              />
            )}
          </View>
        ) : (
          <View style={styles.error}>
            <Text style={styles.errorText}>Failed to load statistics</Text>
            <TouchableOpacity onPress={loadStatistics} style={styles.retryButton}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Last updated: {new Date().toLocaleString()}
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
    paddingVertical: 20,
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
  header: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    gap: 4,
  },
  error: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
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
  footer: {
    paddingHorizontal: 20,
    paddingTop: 40,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
});