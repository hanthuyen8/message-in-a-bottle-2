import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  Alert
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Message } from '../types';
import { messagesApi } from '../api/endpoints';
import { isSuccessResponse, isErrorResponse } from '../api/client';
import { showAlert } from '../utils/alert';

type RootStackParamList = {
  MessageDetail: { messageId: number };
};

type MessageDetailScreenProps = {
  route: RouteProp<RootStackParamList, 'MessageDetail'>;
  navigation: StackNavigationProp<RootStackParamList, 'MessageDetail'>;
};

export const MessageDetailScreen: React.FC<MessageDetailScreenProps> = ({
  route,
  navigation
}) => {
  const { messageId } = route.params;
  const [message, setMessage] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    loadMessage();
  }, [messageId]);

  const loadMessage = async () => {
    try {
      setLoading(true);
      const response = await messagesApi.getMessageById(messageId);
      
      if (isSuccessResponse(response)) {
        setMessage(response.data);
      } else if (isErrorResponse(response)) {
        Alert.alert('Error', response.error.message || 'Failed to load message');
        navigation.goBack();
      }
    } catch (error) {
      Alert.alert('Error', 'Network error occurred');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async () => {
    if (!replyContent.trim()) {
      Alert.alert('Error', 'Reply content cannot be empty');
      return;
    }

    try {
      setSendingReply(true);
      const response = await messagesApi.replyToMessage(messageId, replyContent.trim());
      
      if (isSuccessResponse(response)) {
        Alert.alert('Success', 'Reply sent successfully');
        setReplyContent('');
        setShowReplyModal(false);
        // Refresh message to get updated reply count
        await loadMessage();
      } else if (isErrorResponse(response)) {
        Alert.alert('Error', response.error.message || 'Failed to send reply');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error occurred');
    } finally {
      setSendingReply(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  const getTagColor = (tag: string) => {
    switch (tag) {
      case 'gentle':
        return '#4CAF50';
      case 'strong':
        return '#FF9800';
      default:
        return '#9E9E9E';
    }
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading message...</Text>
      </View>
    );
  }

  if (!message) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>Message not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.userInfo}>
              <Text style={styles.username}>@{message.username}</Text>
              {message.nick_name && (
                <Text style={styles.nickname}>({message.nick_name})</Text>
              )}
            </View>
            <Text style={styles.messageId}>#{message.id}</Text>
          </View>

          <View style={styles.messageContent}>
            <Text style={styles.content}>{message.content}</Text>
          </View>

          <View style={styles.tags}>
            {message.tags?.map((tag, index) => (
              <View
                key={index}
                style={[styles.tag, { backgroundColor: getTagColor(tag) }]}
              >
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>

          <View style={styles.metaInfo}>
            <Text style={styles.date}>Created: {formatDate(message.created_at)}</Text>
            <Text style={styles.replyInfo}>
              {message.reply_count} {message.reply_count === 1 ? 'reply' : 'replies'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.replyButton}
            onPress={() => setShowReplyModal(true)}
          >
            <Text style={styles.replyButtonText}>Reply to Message</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Reply Modal */}
      <Modal
        visible={showReplyModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowReplyModal(false)}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Reply to Message</Text>
            <TouchableOpacity 
              onPress={handleReply}
              disabled={sendingReply || !replyContent.trim()}
            >
              <Text style={[
                styles.sendButton,
                (!replyContent.trim() || sendingReply) && styles.disabledButton
              ]}>
                {sendingReply ? 'Sending...' : 'Send'}
              </Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.modalContent}>
            <View style={styles.originalMessage}>
              <Text style={styles.originalMessageLabel}>Replying to:</Text>
              <Text style={styles.originalMessageContent} numberOfLines={3}>
                {message.content}
              </Text>
            </View>
            
            <TextInput
              style={styles.textInput}
              value={replyContent}
              onChangeText={setReplyContent}
              multiline
              placeholder="Write your reply..."
              editable={!sendingReply}
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    padding: 16,
    fontSize: 18,
    lineHeight: 26,
    color: '#333',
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
  error: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 40,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: '#1976D2',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  username: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1976D2',
  },
  nickname: {
    fontSize: 16,
    color: '#666',
    marginLeft: 8,
  },
  messageId: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },
  messageContent: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tags: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  metaInfo: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  date: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  replyInfo: {
    fontSize: 14,
    color: '#1976D2',
    fontWeight: '600',
  },
  replyButton: {
    backgroundColor: '#1976D2',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  replyButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  cancelButton: {
    color: '#666',
    fontSize: 16,
  },
  sendButton: {
    color: '#1976D2',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    color: '#ccc',
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  originalMessage: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#1976D2',
  },
  originalMessageLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  originalMessageContent: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    minHeight: 200,
    textAlignVertical: 'top',
  },
});