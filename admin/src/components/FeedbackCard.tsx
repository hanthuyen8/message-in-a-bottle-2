import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView
} from 'react-native';
import { Feedback } from '../types';
import { showAlert } from '../utils/alert';

interface FeedbackCardProps {
  feedback: Feedback;
  onReply: (id: number, content: string) => void;
  loading?: boolean;
}

export const FeedbackCard: React.FC<FeedbackCardProps> = ({
  feedback,
  onReply,
  loading = false
}) => {
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [replyContent, setReplyContent] = useState('');

  const handleReply = () => {
    setReplyContent('');
    setShowReplyModal(true);
  };

  const handleSendReply = () => {
    if (replyContent.trim()) {
      onReply(feedback.id, replyContent.trim());
      setShowReplyModal(false);
      setReplyContent('');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  const getStatusColor = () => {
    if (feedback.reply) {
      return '#4CAF50'; // Green for replied
    }
    if (feedback.read_at) {
      return '#FF9800'; // Orange for read but not replied
    }
    return '#F44336'; // Red for unread
  };

  const getStatusText = () => {
    if (feedback.reply) {
      return 'Replied';
    }
    if (feedback.read_at) {
      return 'Read';
    }
    return 'Unread';
  };

  return (
    <>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <Text style={styles.username}>@{feedback.username}</Text>
            {feedback.nick_name && (
              <Text style={styles.nickname}>({feedback.nick_name})</Text>
            )}
          </View>
          <View style={styles.statusContainer}>
            <View style={[styles.statusIndicator, { backgroundColor: getStatusColor() }]} />
            <Text style={styles.statusText}>{getStatusText()}</Text>
          </View>
        </View>

        <View style={styles.messageSection}>
          <Text style={styles.sectionLabel}>User Feedback:</Text>
          <Text style={styles.content}>{feedback.message}</Text>
        </View>

        {feedback.reply && (
          <View style={styles.replySection}>
            <Text style={styles.sectionLabel}>Admin Reply:</Text>
            <Text style={styles.replyContent}>{feedback.reply}</Text>
            <Text style={styles.replyDate}>
              Replied on {formatDate(feedback.reply_at!)}
            </Text>
          </View>
        )}

        <View style={styles.dateContainer}>
          <Text style={styles.date}>
            Submitted: {formatDate(feedback.created_at)}
          </Text>
          {feedback.read_at && !feedback.reply && (
            <Text style={styles.date}>
              Read: {formatDate(feedback.read_at)}
            </Text>
          )}
        </View>

        <View style={styles.actions}>
          {!feedback.reply ? (
            <TouchableOpacity
              style={[styles.button, styles.replyButton]}
              onPress={handleReply}
              disabled={loading}
            >
              <Text style={styles.buttonText}>💬 Reply</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.button, styles.updateReplyButton]}
              onPress={handleReply}
              disabled={loading}
            >
              <Text style={styles.buttonText}>✏️ Update Reply</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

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
            <Text style={styles.modalTitle}>
              {feedback.reply ? 'Update Reply' : 'Reply to Feedback'}
            </Text>
            <TouchableOpacity onPress={handleSendReply}>
              <Text style={styles.sendButton}>Send</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.modalContent}>
            <View style={styles.originalMessage}>
              <Text style={styles.originalMessageLabel}>Original Feedback:</Text>
              <Text style={styles.originalMessageText}>{feedback.message}</Text>
            </View>

            <Text style={styles.replyLabel}>Your Reply:</Text>
            <TextInput
              style={styles.textInput}
              value={replyContent}
              onChangeText={setReplyContent}
              multiline
              placeholder="Type your reply here..."
              defaultValue={feedback.reply || ''}
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
  },
  nickname: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  messageSection: {
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  content: {
    fontSize: 16,
    lineHeight: 22,
    color: '#333',
  },
  replySection: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  replyContent: {
    fontSize: 15,
    lineHeight: 20,
    color: '#333',
    marginBottom: 8,
  },
  replyDate: {
    fontSize: 11,
    color: '#666',
    fontStyle: 'italic',
  },
  dateContainer: {
    marginBottom: 12,
  },
  date: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
  },
  actions: {
    flexDirection: 'row',
  },
  button: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
  },
  replyButton: {
    backgroundColor: '#4CAF50',
  },
  updateReplyButton: {
    backgroundColor: '#2196F3',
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
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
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
  },
  originalMessageLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  originalMessageText: {
    fontSize: 15,
    lineHeight: 20,
    color: '#333',
  },
  replyLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
  },
});