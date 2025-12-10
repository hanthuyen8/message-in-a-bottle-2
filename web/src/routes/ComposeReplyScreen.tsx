import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Button} from '../components/Button';
import {Modal} from '../components/Modal';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import styles from './ComposeScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import letterBg from '../assets/letter-background.webp';
import letterPlaceholder from '../assets/letter-background-placeholder.webp';
import services from "../services";
import type { InputReply } from '../services/IServerService';

interface ComposeReplyScreenProps {
    messageId: number;
    replyCount: number;
    proofKey: string;
    onDone: () => void;
    onBack: () => void;
}

export function ComposeReplyScreen({messageId, replyCount, proofKey, onDone, onBack}: ComposeReplyScreenProps) {
    const { t } = useTranslation();
    const [content, setContent] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showShortMessageModal, setShowShortMessageModal] = useState(false);
    
    const { src: backgroundImage, blur } = useProgressiveImage({
        src: letterBg,
        placeholder: letterPlaceholder
    });
    
    const MIN_MESSAGE_LENGTH = 10;
    const MAX_MESSAGE_LENGTH = 1500;

    const handleDone = () => {
        const trimmedContent = content.trim();
        
        if (trimmedContent.length < MIN_MESSAGE_LENGTH) {
            setShowShortMessageModal(true);
            return;
        }
        
        sendReply();
    };
    
    const sendReply = () => {
        setIsLoading(true);
        const replyData: InputReply = {
            messageId,
            content: content.trim(),
            replyCount,
            proofKey
        };
        
        services.serverService.sendReply(replyData).then(r => {
            if (!r.success) {
                services.logger.error(r.error);
            }
            setIsLoading(false);
            onDone();
        }).catch(() => {
            setIsLoading(false);
        });
    };
    
    const handleSendAnyway = () => {
        setShowShortMessageModal(false);
        sendReply();
    };
    
    const handleRewrite = () => {
        setShowShortMessageModal(false);
    };

    return (
        <motion.div
            className={`${styles.container} ${
                blur ? progressiveStyles.blur : progressiveStyles.loaded
            }`}
            style={{backgroundImage: `url(${backgroundImage})`}}
            initial={{opacity: 0, y: 20}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -20}}
            transition={{duration: 0.5}}
        >
            <div className={styles.content}>
                <motion.div
                    className={styles.letterCard}
                    initial={{scale: 0.95, opacity: 0}}
                    animate={{scale: 1, opacity: 1}}
                    transition={{delay: 0.2, duration: 0.4}}
                >
                    <div className={styles.header}>
                        <h2 className={styles.title}>{t('letter.composeReply')}</h2>
                        <p className={styles.subtitle}>
                            {t('letter.replyWarning')}
                        </p>
                    </div>

                    <div className={styles.letterBody}>
                        <motion.textarea
                            className={styles.textarea}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder={t('compose.replyPlaceholder')}
                            autoFocus
                            maxLength={MAX_MESSAGE_LENGTH}
                            initial={{opacity: 0}}
                            animate={{opacity: 1}}
                            transition={{delay: 0.4, duration: 0.3}}
                        />
                    </div>

                    <motion.div
                        className={styles.actions}
                        initial={{y: 10, opacity: 0}}
                        animate={{y: 0, opacity: 1}}
                        transition={{delay: 0.6, duration: 0.4}}
                    >
                        <Button onClick={onBack} variant="ghost">
                            {t('compose.backButton')}
                        </Button>
                        <Button
                            onClick={handleDone}
                            variant="primary"
                            disabled={!content.trim()}
                            loading={isLoading}
                        >
                            {t('compose.doneButton')}
                        </Button>
                    </motion.div>
                </motion.div>
            </div>
            
            <Modal 
                isOpen={showShortMessageModal} 
                onClose={() => setShowShortMessageModal(false)}
            >
                <div style={{ textAlign: 'center' }}>
                    <p style={{ marginBottom: '24px', lineHeight: '1.6' }}>
                        {t('compose.shortMessage.title')}
                    </p>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        <Button onClick={handleSendAnyway} variant="ghost">
                            {t('compose.shortMessage.sendButton')}
                        </Button>
                        <Button onClick={handleRewrite} variant="primary">
                            {t('compose.shortMessage.rewriteButton')}
                        </Button>
                    </div>
                </div>
            </Modal>
        </motion.div>
    );
}