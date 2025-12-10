import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAtom} from 'jotai';
import {themeAtom} from '../atoms/theme';
import {Button} from '../components/Button';
import {Modal} from '../components/Modal';
import {motion, AnimatePresence} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import services from '../services';
import styles from './PreviewLetterScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import letterBg from '../assets/letter-background.webp';
import letterPlaceholder from '../assets/letter-background-placeholder.webp';
import letterBgNight from '../assets/letter-background-night.webp';
import letterPlaceholderNight from '../assets/letter-background-night-placeholder.webp';

const MIN_MESSAGE_LENGTH = 10;

interface PreviewLetterScreenProps {
    content: string;
    sealType: 'normal' | 'steel';
    onBack: () => void;
    onSent: () => void;
    isOpen: boolean;
}

export function PreviewLetterScreen({
    content,
    sealType,
    onBack,
    onSent,
    isOpen
}: PreviewLetterScreenProps) {
    const {t} = useTranslation();
    const [theme] = useAtom(themeAtom);
    const [isLoading, setIsLoading] = useState(false);
    const [showShortMessageModal, setShowShortMessageModal] = useState(false);

    const {src: backgroundImage, blur} = useProgressiveImage({
        src: theme === 'night' ? letterBgNight : letterBg,
        placeholder: theme === 'night' ? letterPlaceholderNight : letterPlaceholder
    });

    const handleSendLetter = () => {
        const trimmedContent = content.trim();
        
        if (trimmedContent.length < MIN_MESSAGE_LENGTH) {
            setShowShortMessageModal(true);
            return;
        }
        
        sendMessage();
    };

    const sendMessage = () => {
        setIsLoading(true);
        services.serverService.writeMessage(content, sealType).then(r => {
            if (!r.success) {
                services.logger.error(r.error);
            }
            setIsLoading(false);
            onSent();
        }).catch(() => {
            setIsLoading(false);
        });
    };

    const handleSendAnyway = () => {
        setShowShortMessageModal(false);
        sendMessage();
    };

    const handleRewrite = () => {
        setShowShortMessageModal(false);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className={styles.overlay}
                    initial={{opacity: 0}}
                    animate={{opacity: 1}}
                    exit={{opacity: 0}}
                    transition={{duration: 0.3}}
                >
                    <motion.div
                        className={`${styles.container} ${
                            blur ? progressiveStyles.blur : progressiveStyles.loaded
                        }`}
                        style={{backgroundImage: `url(${backgroundImage})`}}
                        initial={{opacity: 0, scale: 0.95}}
                        animate={{opacity: 1, scale: 1}}
                        exit={{opacity: 0, scale: 0.95}}
                        transition={{duration: 0.4}}
                    >
                        <div className={styles.content}>
                            <motion.div
                                className={styles.header}
                                initial={{y: -20, opacity: 0}}
                                animate={{y: 0, opacity: 1}}
                                transition={{delay: 0.2, duration: 0.4}}
                            >
                                <h2 className={styles.title}>{t('preview.title')}</h2>
                                <p className={styles.subtitle}>
                                    {t('preview.subtitle')}
                                </p>
                            </motion.div>

                            <motion.div
                                className={styles.letterContainer}
                                initial={{y: 20, opacity: 0, scale: 0.95}}
                                animate={{y: 0, opacity: 1, scale: 1}}
                                transition={{delay: 0.3, duration: 0.5}}
                            >
                                <div className={styles.letter}>
                                    <div className={styles.letterContent}>
                                        {content}
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div
                                className={styles.actions}
                                initial={{y: 10, opacity: 0}}
                                animate={{y: 0, opacity: 1}}
                                transition={{delay: 0.4, duration: 0.4}}
                            >
                                <Button onClick={onBack} variant="ghost">
                                    {t('preview.backButton')}
                                </Button>
                                <Button
                                    onClick={handleSendLetter}
                                    variant="primary"
                                    loading={isLoading}
                                >
                                    {t('preview.sendButton')}
                                </Button>
                            </motion.div>
                        </div>
                    </motion.div>
                    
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
            )}
        </AnimatePresence>
    );
}