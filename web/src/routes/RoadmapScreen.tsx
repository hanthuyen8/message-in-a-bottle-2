import { useState, useEffect } from 'react';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { themeAtom } from '../atoms/theme';
import { localeAtom } from '../atoms/locale';
import { subscriptionStatusAtom, initializeSubscriptionAtom, subscribeAtom, unsubscribeAtom } from '../atoms/subscription';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { motion } from 'framer-motion';
import { useProgressiveImage } from '../hooks/useProgressiveImage';
import { isValidEmail } from '../utils/validation';
import styles from './RoadmapScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import morningBg from '../assets/main-background-morning.webp';
import nightBg from '../assets/main-background-night.webp';
import morningPlaceholder from '../assets/main-background-morning-placeholder.webp';
import nightPlaceholder from '../assets/main-background-night-placeholder.webp';

interface RoadmapScreenProps {
    onReturn: () => void;
}

type SubscriptionMode = 'subscribe' | 'unsubscribe' | null;

export function RoadmapScreen({ onReturn }: RoadmapScreenProps) {
    const { t } = useTranslation(['common', 'roadmap']);
    const [theme] = useAtom(themeAtom);
    const [locale] = useAtom(localeAtom);
    const [subscriptionStatus] = useAtom(subscriptionStatusAtom);
    const [, initializeSubscription] = useAtom(initializeSubscriptionAtom);
    const [, subscribe] = useAtom(subscribeAtom);
    const [, unsubscribe] = useAtom(unsubscribeAtom);
    const [subscriptionMode, setSubscriptionMode] = useState<SubscriptionMode>(null);
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const { src: backgroundImage, blur } = useProgressiveImage({
        src: theme === 'morning' ? morningBg : nightBg,
        placeholder: theme === 'morning' ? morningPlaceholder : nightPlaceholder
    });

    const roadmapData = t('roadmap:roadmap', { returnObjects: true }) as Array<{
        date: string;
        version: string;
        features: string[];
        completed?: boolean;
    }>;

    // Initialize subscription status on mount
    useEffect(() => {
        initializeSubscription();
    }, [initializeSubscription]);

    const formatVersion = (version: string) => {
        return `${t('roadmap:labels.release')} ${version}`;
    };

    const handleSubscriptionConfirm = async () => {
        if (subscriptionMode === 'subscribe' && !email.trim()) return;
        
        // Validate email format if subscribing
        if (subscriptionMode === 'subscribe' && !isValidEmail(email)) {
            setError(t('roadmap:subscriptionDialog.invalidEmail'));
            return;
        }
        
        setIsLoading(true);
        setError('');
        
        try {
            let result;
            if (subscriptionMode === 'subscribe') {
                result = await subscribe({ email: email.trim(), language: locale });
            } else if (subscriptionMode === 'unsubscribe') {
                result = await unsubscribe();
            }
            
            if (result?.success) {
                setSubscriptionMode(null);
                setEmail('');
            } else {
                setError(result?.error || 'An unexpected error occurred');
            }
        } catch {
            setError('An unexpected error occurred. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const closeSubscriptionDialog = () => {
        setSubscriptionMode(null);
        setEmail('');
        setError('');
        setIsLoading(false);
    };

    return (
        <motion.div
            className={`${styles.container} ${
                blur ? progressiveStyles.blur : progressiveStyles.loaded
            }`}
            style={{ backgroundImage: `url(${backgroundImage})` }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
        >
            <div className={styles.content}>
                <motion.div
                    className={styles.card}
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2, duration: 0.4 }}
                >
                    <button className={styles.closeButton} onClick={onReturn} aria-label="Close">
                        ×
                    </button>
                    <div className={styles.header}>
                        <h1 className={styles.title}>{t('roadmap:title')}</h1>
                        <p className={styles.subtitle}>{t('roadmap:subtitle')}</p>
                    </div>

                    <div className={styles.roadmapSection}>
                        <div className={styles.roadmapList}>
                        {roadmapData.map((item, index) => (
                            <motion.div
                                key={`${item.date}-${item.version}`}
                                className={`${styles.roadmapItem} ${item.completed ? styles.completed : ''}`}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 + index * 0.1, duration: 0.3 }}
                            >
                                <div className={styles.itemHeader}>
                                    <span className={styles.itemDate}>{item.date}</span>
                                    <span className={styles.itemVersion}>{formatVersion(item.version)}</span>
                                    {item.completed && (
                                        <span className={styles.completedBadge}>
                                            {t('roadmap:labels.completed')}
                                        </span>
                                    )}
                                </div>
                                <div className={styles.itemFeatures}>
                                    {item.features.map((featureKey, featureIndex) => (
                                        <div key={featureIndex} className={styles.feature}>
                                            • {t(`roadmap:features.${featureKey}`)}
                                        </div>
                                    ))}
                                </div>
                            </motion.div>
                        ))}
                        </div>
                    </div>

                    <div className={styles.specialThanksSection}>
                        <div className={styles.specialThanks}>
                            <strong>{t('roadmap:labels.thanks')}: </strong>
                            {t('roadmap:specialThanks')}
                        </div>
                    </div>
                        
                    <div className={styles.subscriptionSection}>
                            <h3 className={styles.subscriptionTitle}>
                                {t('roadmap:subscriptionTitle')}
                            </h3>
                            <div className={styles.subscriptionButtons}>
                                {!subscriptionStatus ? (
                                    <Button
                                        onClick={() => setSubscriptionMode('subscribe')}
                                        variant="primary"
                                        className={styles.subscriptionButton}
                                    >
                                        {t('roadmap:labels.subscribe')}
                                    </Button>
                                ) : (
                                    <Button
                                        onClick={() => setSubscriptionMode('unsubscribe')}
                                        variant="secondary"
                                        className={styles.subscriptionButton}
                                    >
                                        {t('roadmap:labels.unsubscribe')}
                                    </Button>
                                )}
                            </div>
                    </div>

                </motion.div>
            </div>

            <Modal isOpen={subscriptionMode !== null} onClose={closeSubscriptionDialog}>
                <div className={styles.subscriptionDialog}>
                    <h2 className={styles.dialogTitle}>
                        {subscriptionMode === 'subscribe' 
                            ? t('roadmap:subscriptionDialog.subscribeTitle')
                            : t('roadmap:subscriptionDialog.unsubscribeTitle')
                        }
                    </h2>
                    
                    <div className={styles.dialogContent}>
                        {subscriptionMode === 'subscribe' && (
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder={t('roadmap:subscriptionDialog.emailPlaceholder')}
                                className={styles.emailInput}
                                disabled={isLoading}
                            />
                        )}
                        {subscriptionMode === 'unsubscribe' && (
                            <p className={styles.unsubscribeMessage}>
                                {t('roadmap:subscriptionDialog.unsubscribeMessage')}
                            </p>
                        )}
                        {error && (
                            <div className={styles.errorMessage}>
                                {error}
                            </div>
                        )}
                    </div>

                    <div className={styles.dialogActions}>
                        <Button
                            onClick={handleSubscriptionConfirm}
                            variant="primary"
                            disabled={(subscriptionMode === 'subscribe' && !email.trim()) || isLoading}
                        >
                            {isLoading ? t('common:common.loading') : t('roadmap:labels.confirm')}
                        </Button>
                        <Button onClick={closeSubscriptionDialog} variant="ghost" disabled={isLoading}>
                            {t('roadmap:subscriptionDialog.cancel')}
                        </Button>
                    </div>
                </div>
            </Modal>
        </motion.div>
    );
}