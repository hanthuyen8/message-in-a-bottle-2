import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import styles from './ChatPanel.module.css';
import { Button } from './Button';
import IChatService, {ChatRoom, ChatRoomMessage} from '../services/IChatService';
import type { ChatMessage, ConnectionStatus } from '../types/chat';

interface MainChatPanelProps {
    className?: string;
    isCollapsible?: boolean;
    chatService: IChatService;
}

const CHAT_ROOM: ChatRoom = 'main';

export function MainChatPanel({ className, isCollapsible = false, chatService }: MainChatPanelProps) {
    const { t } = useTranslation('common');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isExpanded, setIsExpanded] = useState(!isCollapsible);
    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({ connected: false, reconnecting: false });
    const [memberCount, setMemberCount] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);


    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    const sendMessage = useCallback(() => {
        const trimmedInput = inputValue.trim();
        if (trimmedInput && !chatService.isSending()) {
            chatService.sendMessage('main', trimmedInput);
            setInputValue('');
        }
    }, [inputValue, chatService]);

    const formatTime = useCallback((timestamp: number) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
    }, []);

    const getConnectionStatusText = useCallback(() => {
        if (connectionStatus.connected) {
            return `${t('chat.connected')} • ${t('chat.membersOnline', { count: memberCount })}`;
        } else if (connectionStatus.reconnecting) {
            const attempt = connectionStatus.attemptNumber || 0;
            return t('chat.reconnectingAttempt', { attempt });
        } else {
            return t('chat.disconnected');
        }
    }, [connectionStatus, memberCount, t]);

    const getStatusColor = useCallback(() => {
        if (connectionStatus.connected) return '#10B981'; // green
        if (connectionStatus.reconnecting) return '#F59E0B'; // yellow
        return '#EF4444'; // red
    }, [connectionStatus]);

    useEffect(() => {
        scrollToBottom();
    }, [messages, scrollToBottom]);

    useEffect(() => {
        const handleMessagesUpdate = (roomMessage: ChatRoomMessage) => {
            if (roomMessage.room === CHAT_ROOM) {
                setMessages(roomMessage.messages);
            }
        };

        const handleMemberCountUpdate = (count: number) => {
            setMemberCount(count);
        };

        const handleConnectionStatusChange = (status: ConnectionStatus) => {
            setConnectionStatus(status);
        };

        const handleError = (errorMessage: string) => {
            setError(errorMessage);
            setTimeout(() => setError(null), 5000); // Clear error after 5 seconds
        };

        chatService.onMessagesUpdate(handleMessagesUpdate);
        chatService.onMemberCountUpdate(handleMemberCountUpdate);
        chatService.onConnectionStatusChange(handleConnectionStatusChange);
        chatService.onError(handleError);

        // Get current member count if already connected
        const currentMemberCount = chatService.getCurrentMemberCount();
        if (currentMemberCount > 0) {
            setMemberCount(currentMemberCount);
        }

        // Get immediate connection status if already connected
        if (chatService.isConnected()) {
            // Trigger immediate status update with current state
            setConnectionStatus({
                connected: true,
                reconnecting: false,
                authorId: undefined // Will be updated by service callbacks
            });
        }

        // Get existing messages for this room immediately
        const existingMessages = chatService.getCurrentMessages(CHAT_ROOM);
        if (existingMessages.length > 0) {
            setMessages(existingMessages);
        }

        return () => {
            // Cleanup is handled by the service
        };
    }, [chatService]);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setInputValue(e.target.value);
    }, []);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }, [sendMessage]);


    return (
        <div className={`${styles.chatPanel} ${className || ''}`}>
            {isCollapsible && (
                <Button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className={styles.toggleButton}
                >
                    {isExpanded ? t('chat.hide') : t('chat.show')}
                </Button>
            )}

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        className={styles.chatContent}
                        initial={isCollapsible ? { height: 0, opacity: 0 } : false}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                    >
                        <div className={styles.chatHeader}>
                            <div className={styles.statusIndicator}>
                                <div
                                    className={styles.statusDot}
                                    style={{ backgroundColor: getStatusColor() }}
                                />
                                <span className={styles.statusText}>{getConnectionStatusText()}</span>
                            </div>
                            {error && (
                                <div className={styles.errorMessage}>
                                    {error}
                                </div>
                            )}
                        </div>

                        <div className={styles.messagesContainer}>
                            <div className={styles.messages}>
                                {messages.length === 0 && connectionStatus.connected && (
                                    <div className={styles.emptyState}>
                                        {t('chat.welcomeMessage')}
                                    </div>
                                )}
                                {messages.map((message) => {
                                    const isMyMessage = message.authorId === connectionStatus.authorId;
                                    return (
                                        <motion.div
                                            key={message.id}
                                            className={`${styles.message} ${
                                                isMyMessage ? styles.myMessage : styles.otherMessage
                                            }`}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.3 }}
                                        >
                                            <div className={styles.messageHeader}>
                                                <span className={`${styles.messageUsername} ${
                                                    isMyMessage ? styles.myUsername : styles.otherUsername
                                                }`}>
                                                    User{message.authorId}
                                                </span>
                                                <span className={styles.messageTime}>
                                                    {formatTime(message.timestamp)}
                                                </span>
                                            </div>
                                            <div className={`${styles.messageContent} ${
                                                isMyMessage ? styles.myContent : styles.otherContent
                                            }`}>
                                                {message.content}
                                            </div>
                                        </motion.div>
                                    );
                                })}
                                <div ref={messagesEndRef} />
                            </div>
                        </div>

                        <div className={styles.inputContainer}>
                            <div className={styles.inputWrapper}>
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={inputValue}
                                    onChange={handleInputChange}
                                    onKeyDown={handleKeyDown}
                                    className={styles.messageInput}
                                    placeholder={t('chat.placeholder')}
                                    maxLength={200}
                                />
                            </div>
                            <Button
                                onClick={sendMessage}
                                disabled={!inputValue.trim() || !connectionStatus.connected || chatService.isSending()}
                                className={styles.sendButton}
                            >
                                {chatService.isSending() ? t('chat.sending') : t('chat.send')}
                            </Button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}