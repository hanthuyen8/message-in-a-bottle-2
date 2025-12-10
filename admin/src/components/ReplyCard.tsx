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
import { Reply } from '../types';
import { showAlert } from '../utils/alert';

interface ReplyCardProps {
  reply: Reply;
  onEdit: (id: number, content: string) => void;
  onDelete: (id: number) => void;
  onViewMessage?: (messageId: number) => void;
  loading?: boolean;
}

export const ReplyCard: React.FC<ReplyCardProps> = ({
  reply,
  onEdit,
  onDelete,
  onViewMessage,
  loading = false
}) => {
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState(reply.content);

  const handleDelete = () => {
    showAlert(
      'Delete Reply',
      'Are you sure you want to delete this reply? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(reply.id) }
      ]
    );
  };

  const handleEdit = () => {
    setEditContent(reply.content);
    setShowEditModal(true);
  };

  const handleSaveEdit = () => {
    if (editContent.trim()) {
      onEdit(reply.id, editContent.trim());
      setShowEditModal(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  const getScoreColor = (score: number) => {
    if (score > 0) return '#4CAF50';
    if (score < 0) return '#F44336';
    return '#9E9E9E';
  };

  return (
    <>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <Text style={styles.username}>@{reply.username}</Text>
            {reply.nick_name && (
              <Text style={styles.nickname}>({reply.nick_name})</Text>
            )}
          </View>
          <View style={styles.rightHeader}>
            <View style={[styles.score, { backgroundColor: getScoreColor(reply.score) }]}>
              <Text style={styles.scoreText}>{reply.score}</Text>
            </View>
            <Text style={styles.replyId}>#{reply.id}</Text>
            <TouchableOpacity
              onPress={() => onViewMessage?.(reply.message_id)}
              disabled={loading || !onViewMessage}
            >
              <Text style={styles.messageId}>msg #{reply.message_id}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.content} numberOfLines={3}>
          {reply.content}
        </Text>

        <Text style={styles.date}>{formatDate(reply.created_at)}</Text>

        <View style={styles.actions}>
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
            <Text style={styles.modalTitle}>Edit Reply</Text>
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
              placeholder="Reply content..."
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
    flex: 1,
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
  rightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  score: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scoreText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  replyId: {
    fontSize: 12,
    color: '#999',
    fontWeight: '500',
  },
  messageId: {
    fontSize: 11,
    color: '#1976D2',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  content: {
    fontSize: 16,
    lineHeight: 22,
    color: '#333',
    marginBottom: 12,
  },
  date: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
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
});