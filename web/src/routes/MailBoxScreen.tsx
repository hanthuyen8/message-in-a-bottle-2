import {useState, useEffect, useRef} from 'react';
import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {themeAtom} from '../atoms/theme';
import {feedbackListAtom, setFeedbackListAtom, updateFeedbackReadStatusAtom} from '../atoms/feedback';
import {Button} from '../components/Button';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import styles from './MailBoxScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import morningBg from '../assets/main-background-morning.webp';
import nightBg from '../assets/main-background-night.webp';
import morningPlaceholder from '../assets/main-background-morning-placeholder.webp';
import nightPlaceholder from '../assets/main-background-night-placeholder.webp';
import services from '../services';
import type { FeedbackWithReply } from '../services/IServerService';

interface MailBoxScreenProps {
    onReturn: () => void;
    onLighthouseClick: () => void;
}

type MailBoxState = 'loading' | 'loaded' | 'error';

export function MailBoxScreen({onReturn, onLighthouseClick}: MailBoxScreenProps) {
    const { t } = useTranslation();
    const [theme] = useAtom(themeAtom);
    const [feedbackList] = useAtom(feedbackListAtom);
    const [, setFeedbackList] = useAtom(setFeedbackListAtom);
    const [, updateFeedbackReadStatus] = useAtom(updateFeedbackReadStatusAtom);
    const [state, setState] = useState<MailBoxState>('loading');
    const [errorMessage, setErrorMessage] = useState('');

    const { src: backgroundImage, blur } = useProgressiveImage({
        src: theme === 'morning' ? morningBg : nightBg,
        placeholder: theme === 'morning' ? morningPlaceholder : nightPlaceholder
    });

    useEffect(() => {
        loadFeedback();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadFeedback = async () => {
        setState('loading');
        try {
            const result = await services.serverService.getAllFeedback();
            if (result.success) {
                setFeedbackList(result.data);
                setState('loaded');
            } else {
                setErrorMessage(result.error);
                setState('error');
            }
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Unknown error');
            setState('error');
        }
    };

    const markAsReadIfNeeded = async (feedback: FeedbackWithReply) => {
        if (feedback.reply && !feedback.read_at) {
            try {
                const result = await services.serverService.markFeedbackAsRead(feedback.id);
                if (result.success) {
                    updateFeedbackReadStatus(feedback.id);
                }
            } catch (error) {
                console.error('Failed to mark feedback as read:', error);
            }
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    interface ChatMessage {
        id: string;
        content: string;
        timestamp: string;
        type: 'user' | 'admin';
        isUnread?: boolean;
        feedbackId: number;
    }

    const createChatMessages = (feedbackList: FeedbackWithReply[]): ChatMessage[] => {
        const messages: ChatMessage[] = [];
        
        feedbackList.forEach(feedback => {
            messages.push({
                id: `feedback-${feedback.id}`,
                content: feedback.message,
                timestamp: feedback.created_at,
                type: 'user',
                feedbackId: feedback.id
            });
            
            if (feedback.reply && feedback.reply_at) {
                messages.push({
                    id: `reply-${feedback.id}`,
                    content: feedback.reply,
                    timestamp: feedback.reply_at,
                    type: 'admin',
                    isUnread: !feedback.read_at,
                    feedbackId: feedback.id
                });
            }
        });
        
        return messages.sort((a, b) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
    };

    const chatMessages = createChatMessages(feedbackList);
    const chatTimelineRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (state === 'loaded') {
            const unreadReplies = feedbackList.filter(f => f.reply && !f.read_at);
            unreadReplies.forEach(feedback => {
                markAsReadIfNeeded(feedback);
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state, feedbackList.length]);

    useEffect(() => {
        if (state === 'loaded' && chatMessages.length > 0 && chatTimelineRef.current) {
            // Small delay to ensure DOM is updated after animations
            setTimeout(() => {
                if (chatTimelineRef.current) {
                    chatTimelineRef.current.scrollTo({
                        top: chatTimelineRef.current.scrollHeight,
                        behavior: 'smooth'
                    });
                }
            }, 200);
        }
    }, [state, chatMessages.length]);

    return (
        <motion.div
            className={`${styles.container} ${
                blur ? progressiveStyles.blur : progressiveStyles.loaded
            }`}
            style={{backgroundImage: `url(${backgroundImage})`}}
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.5}}
        >
            <div className={styles.content}>
                <motion.div
                    className={styles.header}
                    initial={{opacity: 0, y: 30}}
                    animate={{opacity: 1, y: 0}}
                    transition={{delay: 0.2, duration: 0.6}}
                >
                    <Button onClick={onReturn} variant="ghost" className={styles.backButton}>
                        ← {t('common.back')}
                    </Button>
                    <h1 className={styles.title}>{t('main.mailBoxButton')}</h1>
                </motion.div>

                <motion.div
                    className={styles.feedbackContainer}
                    initial={{opacity: 0, y: 30}}
                    animate={{opacity: 1, y: 0}}
                    transition={{delay: 0.3, duration: 0.6}}
                >
                    {state === 'loading' && (
                        <div className={styles.loading}>
                            {t('mailbox.loading')}
                        </div>
                    )}

                    {state === 'error' && (
                        <div className={styles.error}>
                            <p>{t('mailbox.error')}: {errorMessage}</p>
                            <Button onClick={loadFeedback} variant="primary">
                                {t('common.tryAgain')}
                            </Button>
                        </div>
                    )}

                    {state === 'loaded' && chatMessages.length === 0 && (
                        <div className={styles.empty}>
                            <p>{t('mailbox.empty')}</p>
                            <p className={styles.emptySubtext}>{t('mailbox.emptySubtext')}</p>
                        </div>
                    )}

                    {state === 'loaded' && chatMessages.length > 0 && (
                        <div className={styles.chatTimeline} ref={chatTimelineRef}>
                            {chatMessages.map((message, index) => (
                                <motion.div
                                    key={message.id}
                                    className={`${styles.messageWrapper} ${styles[message.type + 'MessageWrapper']}`}
                                    initial={{opacity: 0, y: 20}}
                                    animate={{opacity: 1, y: 0}}
                                    transition={{duration: 0.3, delay: index * 0.05}}
                                >
                                    <div className={`${styles.messageBubble} ${styles[message.type + 'Message']} ${message.isUnread ? styles.unread : ''}`}>
                                        <p className={styles.messageContent}>{message.content}</p>
                                        <div className={styles.messageTime}>
                                            {formatDate(message.timestamp)}
                                            {message.isUnread && <div className={styles.unreadDot} />}
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </motion.div>
                
                <div className={styles.footer}>
                    <Button 
                        onClick={onLighthouseClick}
                        variant="primary"
                        className={styles.sendFeedbackButton}
                    >
                        {t('mailbox.sendFeedback')}
                    </Button>
                </div>
            </div>
        </motion.div>
    );
}