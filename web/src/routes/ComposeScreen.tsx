import {useState} from 'react';
import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {letterContentAtom} from '../atoms/letter';
import {themeAtom} from '../atoms/theme';
import {Button} from '../components/Button';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import styles from './ComposeScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import letterBg from '../assets/letter-background.webp';
import letterPlaceholder from '../assets/letter-background-placeholder.webp';
import letterBgNight from '../assets/letter-background-night.webp';
import letterPlaceholderNight from '../assets/letter-background-night-placeholder.webp';
import normalSeal from '../assets/seals/normal-seal.webp';
import normalSealPlaceholder from '../assets/seals/normal-seal-placeholder.webp';
import steelSeal from '../assets/seals/steel-seal.webp';
import steelSealPlaceholder from '../assets/seals/steel-seal-placeholder.webp';
import {PreviewLetterScreen} from './PreviewLetterScreen';

interface ComposeScreenProps {
    onDone: () => void;
    onBack: () => void;
}

const MAX_MESSAGE_LENGTH = 3000;

export function ComposeScreen({onDone, onBack}: ComposeScreenProps) {
    const { t } = useTranslation();
    const [content, setContent] = useAtom(letterContentAtom);
    const [theme] = useAtom(themeAtom);
    const [localContent, setLocalContent] = useState(content);
    const [sealType, setSealType] = useState<'normal' | 'steel'>('normal');
    const [showDescription, setShowDescription] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    
    const { src: backgroundImage, blur } = useProgressiveImage({
        src: theme === 'night' ? letterBgNight : letterBg,
        placeholder: theme === 'night' ? letterPlaceholderNight : letterPlaceholder
    });
    
    const { src: normalSealImage } = useProgressiveImage({
        src: normalSeal,
        placeholder: normalSealPlaceholder
    });
    
    const { src: steelSealImage } = useProgressiveImage({
        src: steelSeal,
        placeholder: steelSealPlaceholder
    });

    const handleDone = () => {
        setShowPreview(true);
    };
    
    const handlePreviewBack = () => {
        setShowPreview(false);
    };

    const handlePreviewSent = () => {
        setContent(localContent);
        setShowPreview(false);
        onDone();
    };
    
    
    const handleSealSelect = (seal: 'normal' | 'steel') => {
        setSealType(seal);
        setShowDescription(true);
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
                    className={styles.header}
                    initial={{y: -20, opacity: 0}}
                    animate={{y: 0, opacity: 1}}
                    transition={{delay: 0.2, duration: 0.4}}
                >
                    <h2 className={styles.title}>{t('compose.title')}</h2>
                    <p className={styles.subtitle}>
                        {t('compose.subtitle')}
                    </p>
                </motion.div>

                <motion.div 
                    className={styles.letterBody}
                    initial={{opacity: 0}}
                    animate={{opacity: 1}}
                    transition={{delay: 0.3, duration: 0.4}}
                >
                    <motion.textarea
                        className={styles.textarea}
                        value={localContent}
                        onChange={(e) => setLocalContent(e.target.value)}
                        placeholder={t('compose.placeholder')}
                        maxLength={MAX_MESSAGE_LENGTH}
                        autoFocus
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        transition={{delay: 0.4, duration: 0.3}}
                    />
                </motion.div>

                <motion.div
                    className={styles.sealSection}
                    initial={{y: 10, opacity: 0}}
                    animate={{y: 0, opacity: 1}}
                    transition={{delay: 0.5, duration: 0.4}}
                >
                    <div className={styles.sealOptions}>
                        <button
                            className={`${styles.sealButton} ${sealType === 'normal' ? styles.selected : ''}`}
                            onClick={() => handleSealSelect('normal')}
                            aria-pressed={sealType === 'normal'}
                            aria-label={t('compose.seal.normal.label')}
                        >
                            <img 
                                src={normalSealImage} 
                                alt={t('compose.seal.normal.label')}
                                className={styles.sealImage}
                            />
                            <span className={styles.sealLabel}>{t('compose.seal.normal.label')}</span>
                        </button>
                        <button
                            className={`${styles.sealButton} ${sealType === 'steel' ? styles.selected : ''}`}
                            onClick={() => handleSealSelect('steel')}
                            aria-pressed={sealType === 'steel'}
                            aria-label={t('compose.seal.steel.label')}
                        >
                            <img 
                                src={steelSealImage} 
                                alt={t('compose.seal.steel.label')}
                                className={styles.sealImage}
                            />
                            <span className={styles.sealLabel}>{t('compose.seal.steel.label')}</span>
                        </button>
                    </div>
                    
                    {showDescription && (
                        <motion.div 
                            className={styles.sealDescription}
                            initial={{height: 0, opacity: 0}}
                            animate={{height: 'auto', opacity: 1}}
                            transition={{duration: 0.3}}
                        >
                            {t(`compose.seal.${sealType}.description`)}
                        </motion.div>
                    )}
                </motion.div>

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
                        disabled={!localContent.trim()}
                    >
                        {t('compose.previewButton')}
                    </Button>
                </motion.div>
            </div>
            
            
            <PreviewLetterScreen
                content={localContent}
                sealType={sealType}
                onBack={handlePreviewBack}
                onSent={handlePreviewSent}
                isOpen={showPreview}
            />
        </motion.div>
    );
}