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
import { Message } from '../types';
import { showAlert } from '../utils/alert';

interface MessageCardProps {
  message: Message;
  onClassify: (id: number, tag: 'gentle' | 'strong') => void;
  onEdit: (id: number, content: string) => void;
  onDelete: (id: number) => void;
  onViewReplies?: (message: Message) => void;
  onReply?: (messageId: number) => void;
  loading?: boolean;
}

export const MessageCard: React.FC<MessageCardProps> = ({
  message,
  onClassify,
  onEdit,
  onDelete,
  onViewReplies,
  onReply,
  loading = false
}) => {
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState(message.content);

  const handleDelete = () => {
    showAlert(
      'Delete Message',
      'Are you sure you want to delete this message? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(message.id) }
      ]
    );
  };

  const handleEdit = () => {
    setEditContent(message.content);
    setShowEditModal(true);
  };

  const handleSaveEdit = () => {
    if (editContent.trim()) {
      onEdit(message.id, editContent.trim());
      setShowEditModal(false);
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

  return (
    <>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <Text style={styles.username}>@{message.username}</Text>
            {message.nick_name && (
              <Text style={styles.nickname}>({message.nick_name})</Text>
            )}
          </View>
          <Text style={styles.messageId}>#{message.id}</Text>
        </View>

        <Text style={styles.content} numberOfLines={3}>
          {message.content}
        </Text>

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

        <View style={styles.dateAndReplies}>
          <Text style={styles.date}>{formatDate(message.created_at)}</Text>
          {message.reply_count > 0 && (
            <TouchableOpacity 
              style={styles.replyCount}
              onPress={() => onViewReplies?.(message)}
              disabled={loading}
            >
              <Text style={styles.replyCountText}>
                {message.reply_count} {message.reply_count === 1 ? 'reply' : 'replies'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, styles.gentleButton]}
            onPress={() => onClassify(message.id, 'gentle')}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Gentle</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.strongButton]}
            onPress={() => onClassify(message.id, 'strong')}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Strong</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.editButton]}
            onPress={handleEdit}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Edit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.deleteButton]}
            onPress={handleDelete}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Delete</Text>
          </TouchableOpacity>
        </View>

        {onReply && (
          <TouchableOpacity
            style={styles.replyToButton}
            onPress={() => onReply(message.id)}
            disabled={loading}
          >
            <Text style={styles.replyToButtonText}>💬 Reply to Message</Text>
          </TouchableOpacity>
        )}

        {message.reply_count > 0 && (
          <TouchableOpacity
            style={styles.viewRepliesButton}
            onPress={() => onViewReplies?.(message)}
            disabled={loading}
          >
            <Text style={styles.viewRepliesText}>
              View {message.reply_count} {message.reply_count === 1 ? 'Reply' : 'Replies'} →
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Edit Modal */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowEditModal(false)}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Edit Message</Text>
            <TouchableOpacity onPress={handleSaveEdit}>
              <Text style={styles.saveButton}>Save</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.modalContent}>
            <TextInput
              style={styles.textInput}
              value={editContent}
              onChangeText={setEditContent}
              multiline
              placeholder="Message content..."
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
  messageId: {
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },
  content: {
    fontSize: 16,
    lineHeight: 22,
    color: '#333',
    marginBottom: 12,
  },
  tags: {
    flexDirection: 'row',
    marginBottom: 8,
    gap: 8,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  dateAndReplies: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  date: {
    fontSize: 12,
    color: '#999',
  },
  replyCount: {
    backgroundColor: '#f0f7ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  replyCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1976D2',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  gentleButton: {
    backgroundColor: '#4CAF50',
  },
  strongButton: {
    backgroundColor: '#FF9800',
  },
  editButton: {
    backgroundColor: '#2196F3',
  },
  deleteButton: {
    backgroundColor: '#F44336',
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
  saveButton: {
    color: '#1976D2',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: 16,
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
  viewRepliesButton: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#1976D2',
    borderRadius: 8,
    alignItems: 'center',
  },
  viewRepliesText: {
    color: '#1976D2',
    fontSize: 13,
    fontWeight: '600',
  },
  replyToButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    alignItems: 'center',
  },
  replyToButtonText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
  },
});