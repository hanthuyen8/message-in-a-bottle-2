import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useViewportDimensions } from '../hooks/useViewportDimensions';
import { MainChatPanel } from './MainChatPanel';
import { Button } from './Button';
import services from '../services';
import styles from './MainChatContainer.module.css';

interface MainChatContainerProps {
    isOpen: boolean;
    onClose: () => void;
}

export function MainChatContainer({ isOpen, onClose }: MainChatContainerProps) {
    const { t } = useTranslation('common');
    const { width } = useViewportDimensions();
    const isMobile = width < 768;

    useEffect(() => {
        // Ensure services are initialized
        services.initialize();
    }, []);

    useEffect(() => {
        // Ensure chat service is connected when chat opens
        if (isOpen && !services.chatService.isConnected()) {
            services.chatService.connect();
        }
    }, [isOpen]);

    return (
        <>
            {/* Desktop Chat Panel */}
            {!isMobile && isOpen && (
                <motion.div
                    className={styles.chatPanel}
                    initial={{ x: 300, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: 300, opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                >
                    <div className={styles.chatHeader}>
                        <h3 className={styles.chatTitle}>{t('chat.title')}</h3>
                        <Button
                            onClick={onClose}
                            variant="ghost"
                            className={styles.closeChatButton}
                        >
                            ×
                        </Button>
                    </div>
                    <MainChatPanel
                        chatService={services.chatService}
                        className={styles.chatContent}
                    />
                </motion.div>
            )}

            {/* Mobile Chat Overlay */}
            {isMobile && isOpen && (
                <motion.div
                    className={styles.chatOverlay}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    onClick={onClose}
                >
                    <motion.div
                        className={styles.mobileChatPanel}
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={styles.chatHeader}>
                            <h3 className={styles.chatTitle}>{t('chat.title')}</h3>
                            <Button
                                onClick={onClose}
                                variant="ghost"
                                className={styles.closeChatButton}
                            >
                                ×
                            </Button>
                        </div>
                        <MainChatPanel
                            chatService={services.chatService}
                            isCollapsible={false}
                            className={styles.mobileChatContent}
                        />
                    </motion.div>
                </motion.div>
            )}

            {/* Layout Adjustment Effect */}
            {!isMobile && isOpen && (
                <div className={styles.layoutAdjustment} />
            )}
        </>
    );
}