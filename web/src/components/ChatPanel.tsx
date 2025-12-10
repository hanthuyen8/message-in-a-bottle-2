import {useCallback, useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {useTranslation} from 'react-i18next';
import styles from './ChatPanel.module.css';
import {Button} from './Button';
import IChatService, {ChatRoom, ChatRoomMessage} from '../services/IChatService';
import type {ChatMessage, ConnectionStatus} from '../types/chat';

interface ChatPanelProps {
    className?: string;
    chatService: IChatService;
}

const CHAT_ROOM: ChatRoom = 'crab';

export function ChatPanel({className, chatService}: ChatPanelProps) {
    const {t} = useTranslation();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({connected: false, reconnecting: false});
    const [memberCount, setMemberCount] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const soundActions = [
        {id: 'horn', icon: '🎺', name: 'Horn'},
        {id: 'applause', icon: '👏', name: 'Applause'},
        {id: 'bl-dangerous1', icon: '‼️', name: 'Dangerous 1'},
        {id: 'bl-dangerous2', icon: '‼️', name: 'Dangerous 2'},
        {id: 'bl-strong1', icon: '💪', name: 'Strong 1'},
        {id: 'bl-strong2', icon: '💪', name: 'Strong 2'},
        {id: 'bl-bravo', icon: '✌️', name: 'Bravo'},
        {id: 'bl-star', icon: '⭐', name: 'Star'}
    ];

    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({behavior: 'smooth'});
    }, []);

    const sendMessage = useCallback(() => {
        const trimmedInput = inputValue.trim();
        if (trimmedInput && !chatService.isSending()) {
            chatService.sendMessage('crab', trimmedInput);
            setInputValue('');
        }
    }, [inputValue, chatService]);

    const sendSoundAction = useCallback((soundId: string) => {
        if (!chatService.isSending() && connectionStatus.connected) {
            chatService.sendAction('crab', soundId);
        }
    }, [chatService, connectionStatus.connected]);

    const handleReconnect = useCallback(() => {
        chatService.connect();
    }, [chatService]);

    const formatTime = useCallback((timestamp: number) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
    }, []);

    const getConnectionStatusText = useCallback(() => {
        if (connectionStatus.connected) {
            return `${t('chat.connected')} • ${t('chat.membersOnline', {count: memberCount})}`;
        } else if (connectionStatus.reconnecting) {
            const attempt = connectionStatus.attemptNumber || 0;
            return t('chat.reconnectingAttempt', {attempt});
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

        return () => {
            // Cleanup is handled by the service
        };
    }, [chatService]);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setInputValue(value);
    }, []);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }, [sendMessage]);

    return (
        <div className={`${styles.chatPanel} ${className || ''}`}>
            <AnimatePresence>
                <motion.div
                    className={styles.chatContent}
                    animate={{height: 'auto', opacity: 1}}
                    exit={{height: 0, opacity: 0}}
                    transition={{duration: 0.3, ease: 'easeInOut'}}
                >
                    <div className={styles.chatHeader}>
                        <div className={styles.statusIndicator}>
                            <div
                                className={styles.statusDot}
                                style={{backgroundColor: getStatusColor()}}
                            />
                            <span className={styles.statusText}>{getConnectionStatusText()}</span>
                            {!connectionStatus.connected && !connectionStatus.reconnecting && (
                                <Button
                                    onClick={handleReconnect}
                                    className={styles.reconnectButton}
                                    variant="ghost"
                                >
                                    🔄
                                </Button>
                            )}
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
                                        initial={{opacity: 0, y: 20}}
                                        animate={{opacity: 1, y: 0}}
                                        transition={{duration: 0.3}}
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
                            <div ref={messagesEndRef}/>
                        </div>
                    </div>

                    <div className={styles.soundButtons}>
                        {soundActions.map((sound) => (
                            <Button
                                key={sound.id}
                                onClick={() => sendSoundAction(sound.id)}
                                disabled={!connectionStatus.connected || chatService.isSending()}
                                className={styles.soundButton}
                                variant="ghost"
                            >
                                {sound.icon}
                            </Button>
                        ))}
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
                                maxLength={100}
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
            </AnimatePresence>
        </div>
    );
}