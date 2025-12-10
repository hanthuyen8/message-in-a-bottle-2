import {useState} from 'react';
import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {themeAtom} from '../atoms/theme';
import {Button} from '../components/Button';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import styles from './LighthouseScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import lighthouseMorning from '../assets/lighthouse-morning.webp';
import lighthouseNight from '../assets/lighthouse-night.webp';
import lighthouseMorningPlaceholder from '../assets/lighthouse-morning-placeholder.webp';
import lighthouseNightPlaceholder from '../assets/lighthouse-night-placeholder.webp';
import services from '../services';

interface LighthouseScreenProps {
    onReturn: () => void;
}

type LighthouseState = 'intro' | 'compose' | 'sending' | 'success' | 'error';

export function LighthouseScreen({onReturn}: LighthouseScreenProps) {
    const { t } = useTranslation();
    const [theme] = useAtom(themeAtom);
    const [state, setState] = useState<LighthouseState>('intro');
    const [content, setContent] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const { src: backgroundImage, blur } = useProgressiveImage({
        src: theme === 'morning' ? lighthouseMorning : lighthouseNight,
        placeholder: theme === 'morning' ? lighthouseMorningPlaceholder : lighthouseNightPlaceholder
    });
    
    const MAX_MESSAGE_LENGTH = 1500;

    const handleComposeClick = () => {
        setState('compose');
    };

    const handleSendFeedback = async () => {
        const trimmedContent = content.trim();
        
        if (!trimmedContent) {
            return;
        }

        setState('sending');
        
        try {
            const result = await services.serverService.sendFeedback(trimmedContent);
            
            if (result.success) {
                setState('success');
                // Auto return after 3 seconds
                setTimeout(() => {
                    onReturn();
                }, 3000);
            } else {
                setErrorMessage(result.error);
                setState('error');
            }
        } catch (error) {
            console.log(error);
            setErrorMessage(t('lighthouse.error'));
            setState('error');
        }
    };

    const handleReturnToIntro = () => {
        setState('intro');
        setContent('');
        setErrorMessage('');
    };

    const handleReturnFromError = () => {
        setState('compose');
        setErrorMessage('');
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
                    className={styles.card}
                    initial={{scale: 0.95, opacity: 0}}
                    animate={{scale: 1, opacity: 1}}
                    transition={{delay: 0.2, duration: 0.4}}
                >
                    {state === 'intro' && (
                        <>
                            <div className={styles.header}>
                                <h2 className={styles.title}>{t('lighthouse.title')}</h2>
                            </div>
                            
                            <div className={styles.introContent}>
                                <motion.p
                                    className={styles.introText}
                                    initial={{opacity: 0}}
                                    animate={{opacity: 1}}
                                    transition={{delay: 0.4, duration: 0.6}}
                                >
                                    {t('lighthouse.intro')}
                                </motion.p>
                            </div>

                            <motion.div
                                className={styles.actions}
                                initial={{y: 10, opacity: 0}}
                                animate={{y: 0, opacity: 1}}
                                transition={{delay: 0.6, duration: 0.4}}
                            >
                                <Button onClick={onReturn} variant="ghost">
                                    {t('lighthouse.returnButton')}
                                </Button>
                                <Button onClick={handleComposeClick} variant="primary">
                                    {t('lighthouse.composeButton')}
                                </Button>
                            </motion.div>
                        </>
                    )}

                    {state === 'compose' && (
                        <>
                            <div className={styles.header}>
                                <h2 className={styles.title}>{t('lighthouse.title')}</h2>
                            </div>

                            <div className={styles.composeBody}>
                                <motion.textarea
                                    className={styles.textarea}
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    placeholder={t('lighthouse.placeholder')}
                                    maxLength={MAX_MESSAGE_LENGTH}
                                    autoFocus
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
                                <Button onClick={handleReturnToIntro} variant="ghost">
                                    {t('lighthouse.returnButton')}
                                </Button>
                                <Button
                                    onClick={handleSendFeedback}
                                    variant="primary"
                                    disabled={!content.trim()}
                                >
                                    {t('lighthouse.sendButton')}
                                </Button>
                            </motion.div>
                        </>
                    )}

                    {state === 'sending' && (
                        <div className={styles.sendingContainer}>
                            <div className={styles.loadingSpinner}></div>
                            <p className={styles.sendingText}>Sending...</p>
                        </div>
                    )}

                    {state === 'success' && (
                        <motion.div
                            className={styles.resultContainer}
                            initial={{opacity: 0, y: 20}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.5}}
                        >
                            <p className={styles.successText}>
                                {t('lighthouse.success')}
                            </p>
                        </motion.div>
                    )}

                    {state === 'error' && (
                        <>
                            <motion.div
                                className={styles.resultContainer}
                                initial={{opacity: 0, y: 20}}
                                animate={{opacity: 1, y: 0}}
                                transition={{duration: 0.5}}
                            >
                                <p className={styles.errorText}>
                                    {errorMessage || t('lighthouse.error')}
                                </p>
                            </motion.div>
                            
                            <motion.div
                                className={styles.actions}
                                initial={{y: 10, opacity: 0}}
                                animate={{y: 0, opacity: 1}}
                                transition={{delay: 0.2, duration: 0.4}}
                            >
                                <Button onClick={onReturn} variant="ghost">
                                    {t('lighthouse.returnButton')}
                                </Button>
                                <Button onClick={handleReturnFromError} variant="primary">
                                    {t('lighthouse.composeButton')}
                                </Button>
                            </motion.div>
                        </>
                    )}
                </motion.div>
            </div>
        </motion.div>
    );
}