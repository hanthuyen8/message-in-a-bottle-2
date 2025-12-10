import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAtom, useSetAtom} from 'jotai';
import {themeAtom} from '../atoms/theme';
import {incrementShellCountAtom} from '../atoms/inventory';
import {Modal} from '../components/Modal';
import {Button} from '../components/Button';
import {FadingText} from '../components/FadingText';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import services from '../services';
import type {WalkResult} from '../services/IServerService';
import styles from './BeachWalkScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import beachWalkMorning from '../assets/beach-walk-morning.webp';
import beachWalkNight from '../assets/beach-walk-night.webp';
import beachWalkMorningPlaceholder from '../assets/beach-walk-morning-placeholder.webp';
import beachWalkNightPlaceholder from '../assets/beach-walk-night-placeholder.webp';
import bottleOnSandMorning from '../assets/bottle-on-the-sand-morning.webp';
import bottleOnSandNight from '../assets/bottle-on-the-sand-night.webp';
import bottleOnSandMorningPlaceholder from '../assets/bottle-on-the-sand-morning-placeholder.webp';
import bottleOnSandNightPlaceholder from '../assets/bottle-on-the-sand-night-placeholder.webp';
import shellOnBeach from '../assets/shell-on-beach.webp';
import shellOnBeachNight from '../assets/shell-on-beach-night.webp';
import shellOnBeachPlaceholder from '../assets/shell-on-beach-placeholder.webp';
import shellOnBeachNightPlaceholder from '../assets/shell-on-beach-night-placeholder.webp';

interface BeachWalkScreenProps {
    isContinuation?: boolean;
    onTurnBack: () => void;
    onOpenBottle: (walkResult: WalkResult) => void;
}

type WalkState = 'typing-waiting' | 'found' | 'found-shell' | 'not-found' | 'error';

const FIRST_LOADING_MINIMUM_TIME = 3500;
const SECOND_LOADING_MINIMUM_TIME = 2000;

export function BeachWalkScreen({isContinuation = false, onTurnBack, onOpenBottle}: BeachWalkScreenProps) {
    const {t} = useTranslation();
    const [theme] = useAtom(themeAtom);
    const incrementShellCount = useSetAtom(incrementShellCountAtom);
    const [walkState, setWalkState] = useState<WalkState>('typing-waiting');
    const [minimumTimeElapsed, setMinimumTimeElapsed] = useState<boolean>(false);
    const [narrativeModalOpen, setNarrativeModalOpen] = useState(false);
    const [isLocalContinuation, setIsLocalContinuation] = useState(false);

    const [walkResult, setWalkResult] = useState<WalkResult | null>(null);
    const [shellCount, setShellCount] = useState<number>(0);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    const fetchBottle = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const result = await services.serverService.getNextBottleWithRewards();
            if (!result.success) {
                setError(new Error(result.error));
                return;
            }
            
            const walkData = result.data;
            setWalkResult(walkData.message || null);
            
            // Handle shell rewards
            if (walkData.gifts?.shell) {
                setShellCount(walkData.gifts.shell);
                incrementShellCount(walkData.gifts.shell);
            } else {
                setShellCount(0);
            }
        } catch (err) {
            setError(err as Error);
        } finally {
            setIsLoading(false);
        }
    };

    const {src: backgroundImage, blur} = useProgressiveImage({
        src: theme === 'morning' ? beachWalkMorning : beachWalkNight,
        placeholder: theme === 'morning' ? beachWalkMorningPlaceholder : beachWalkNightPlaceholder
    });

    const {src: bottleImage, blur: bottleBlur} = useProgressiveImage({
        src: theme === 'morning' ? bottleOnSandMorning : bottleOnSandNight,
        placeholder: theme === 'morning' ? bottleOnSandMorningPlaceholder : bottleOnSandNightPlaceholder
    });

    const {src: shellImage, blur: shellBlur} = useProgressiveImage({
        src: theme === 'morning' ? shellOnBeach : shellOnBeachNight,
        placeholder: theme === 'morning' ? shellOnBeachPlaceholder : shellOnBeachNightPlaceholder
    });

    useEffect(() => {
        setWalkState('typing-waiting');
        setMinimumTimeElapsed(false);
        setNarrativeModalOpen(true);

        const fetchTimeout = setTimeout(() => {
            fetchBottle().then();
        }, 500); // prevent double render

        const minimumTimeTimer = setTimeout(() => {
            setMinimumTimeElapsed(true);
        }, FIRST_LOADING_MINIMUM_TIME);

        return () => {
            clearTimeout(minimumTimeTimer);
            clearTimeout(fetchTimeout);
        };
    }, []);

    useEffect(() => {
        if (!isLoading && minimumTimeElapsed) {
            if (error) {
                setWalkState('error');
            } else if (walkResult) {
                setWalkState('found');
            } else if (shellCount > 0) {
                setWalkState('found-shell');
            } else {
                setWalkState('not-found');
            }
        }
    }, [isLoading, minimumTimeElapsed, error, walkResult, shellCount]);


    const handleKeepWalking = () => {
        setIsLocalContinuation(true);
        setWalkState('typing-waiting');
        setMinimumTimeElapsed(false);
        setNarrativeModalOpen(true);

        fetchBottle().then();

        setTimeout(() => {
            setMinimumTimeElapsed(true);
        }, SECOND_LOADING_MINIMUM_TIME);
    };

    const handleOpenBottle = async () => {
        if (walkResult) {
            services.serverService.markBottleOpened(walkResult.id).catch(e => {
                console.error('Failed to mark bottle as opened:', e);
            });
            setNarrativeModalOpen(false);
            onOpenBottle(walkResult);
        }
    };

    const introText = (isContinuation || isLocalContinuation) ? t('beachWalk.introContinue') : t('beachWalk.intro');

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
            <Modal isOpen={narrativeModalOpen} onClose={() => {
            }} transparent={true}>
                <div className={styles.narrativeContainer}>
                    {walkState === 'typing-waiting' && (
                        <div className={styles.typingContainer}>
                            <FadingText
                                text={introText}
                                className={styles.typingText}
                            />
                            {minimumTimeElapsed && isLoading && (
                                <motion.div
                                    className={styles.waiting}
                                    initial={{opacity: 0}}
                                    animate={{opacity: 1}}
                                >
                                    <div className={styles.loadingSpinner}/>
                                </motion.div>
                            )}
                        </div>
                    )}

                    {walkState === 'found' && (
                        <motion.div
                            className={styles.result}
                            initial={{opacity: 0, y: 20}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.5}}
                        >
                            <div className={styles.bottleImageContainer}>
                                <img
                                    src={bottleImage}
                                    alt={t('beachWalk.bottleAlt')}
                                    className={`${styles.bottleImage} ${
                                        bottleBlur ? progressiveStyles.blur : progressiveStyles.loaded
                                    }`}
                                />
                            </div>
                            <p className={styles.foundText}>
                                {walkResult?.seal === 'steel' ? t('beachWalk.foundSteelSeal') : t('beachWalk.found')}
                            </p>
                            <div className={styles.actions}>
                                <Button onClick={() => {
                                    setNarrativeModalOpen(false);
                                    onTurnBack();
                                }} variant="ghost">
                                    {t('beachWalk.turnBack')}
                                </Button>
                                {/*<Button onClick={handleKeepWalking} variant="secondary">*/}
                                {/*    {t('beachWalk.keepWalking')}*/}
                                {/*</Button>*/}
                                <Button onClick={handleOpenBottle} variant="primary">
                                    {walkResult?.seal === 'steel' ? t('beachWalk.lookInside') : t('beachWalk.openButton')}
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {walkState === 'found-shell' && (
                        <motion.div
                            className={styles.result}
                            initial={{opacity: 0, y: 20}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.5}}
                        >
                            <div className={styles.shellImageContainer}>
                                <img
                                    src={shellImage}
                                    alt={t('beachWalk.shellAlt')}
                                    className={`${styles.shellImage} ${
                                        shellBlur ? progressiveStyles.blur : progressiveStyles.loaded
                                    }`}
                                />
                            </div>
                            <p className={styles.foundShellText}>
                                {t('beachWalk.foundShell', { count: shellCount })}
                            </p>
                            <div className={styles.actions}>
                                <Button onClick={() => {
                                    setNarrativeModalOpen(false);
                                    onTurnBack();
                                }} variant="ghost">
                                    {t('beachWalk.turnBack')}
                                </Button>
                                <Button onClick={handleKeepWalking} variant="primary">
                                    {t('beachWalk.keepWalking')}
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {walkState === 'not-found' && (
                        <motion.div
                            className={styles.result}
                            initial={{opacity: 0, y: 20}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.5}}
                        >
                            <p className={styles.notFoundText}>
                                {t('beachWalk.notFound')}
                            </p>
                            <div className={styles.actions}>
                                <Button onClick={() => {
                                    setNarrativeModalOpen(false);
                                    onTurnBack();
                                }} variant="ghost">
                                    {t('beachWalk.turnBack')}
                                </Button>
                                <Button onClick={handleKeepWalking} variant="primary">
                                    {t('beachWalk.keepWalking')}
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {walkState === 'error' && (
                        <motion.div
                            className={styles.result}
                            initial={{opacity: 0, y: 20}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.5}}
                        >
                            <p className={styles.errorText}>
                                {error?.message || 'Unknown error'}
                            </p>
                            <div className={styles.actions}>
                                <Button onClick={() => {
                                    setNarrativeModalOpen(false);
                                    onTurnBack();
                                }} variant="primary">
                                    {t('beachWalk.okay')}
                                </Button>
                            </div>
                        </motion.div>
                    )}
                </div>
            </Modal>
        </motion.div>
    );
}