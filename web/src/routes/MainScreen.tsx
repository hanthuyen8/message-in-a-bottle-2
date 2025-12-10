import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {themeAtom} from '../atoms/theme';
import {Button} from '../components/Button';
import {Modal} from '../components/Modal';
import {SettingsDropdown} from '../components/SettingsDropdown';
import {InventoryModal} from '../components/InventoryModal';
import {InventoryButton} from '../components/InventoryButton';
import {MainChatContainer} from '../components/MainChatContainer';
import {Footer} from '../components/Footer';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import {useState} from 'react';
import styles from './MainScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import morningBg from '../assets/main-background-morning.webp';
import nightBg from '../assets/main-background-night.webp';
import morningPlaceholder from '../assets/main-background-morning-placeholder.webp';
import nightPlaceholder from '../assets/main-background-night-placeholder.webp';
import mapIcon from '../assets/map-icon.webp';
import chatIcon from '../assets/chat-icon.webp';

interface MainScreenProps {
    onWriteLetter: () => void;
    onBeachWalk: () => void;
    onPrivacyClick: () => void;
    onTermsClick: () => void;
    onLighthouseClick: () => void;
    onWorldMapClick: () => void;
    onMailBoxClick: () => void;
    onRoadmapClick: () => void;
}

export function MainScreen({onWriteLetter, onBeachWalk, onPrivacyClick, onTermsClick, onLighthouseClick, onWorldMapClick, onMailBoxClick, onRoadmapClick}: MainScreenProps) {
    const {t} = useTranslation(['common', 'changelog']);
    const [theme] = useAtom(themeAtom);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
    const [isInventoryOpen, setIsInventoryOpen] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);

    const {src: backgroundImage, blur} = useProgressiveImage({
        src: theme === 'morning' ? morningBg : nightBg,
        placeholder: theme === 'morning' ? morningPlaceholder : nightPlaceholder
    });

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
                    className={styles.topButtons}
                    initial={{x: -20, opacity: 0}}
                    animate={{x: 0, opacity: 1}}
                    transition={{delay: 0.1, duration: 0.5}}
                >
                    <Button 
                        onClick={onWorldMapClick} 
                        variant="ghost"
                        className={styles.mapButtonElement}
                    >
                        <img 
                            src={mapIcon} 
                            alt={t('main.worldMapButton')} 
                            className={styles.mapIcon}
                        />
                    </Button>
                    <InventoryButton onClick={() => setIsInventoryOpen(true)} />
                </motion.div>

                <motion.div
                    className={styles.header}
                    initial={{y: -20, opacity: 0}}
                    animate={{y: 0, opacity: 1}}
                    transition={{delay: 0.2, duration: 0.6}}
                >
                    <h1 className={styles.title}>{t('app.title')}</h1>
                    <p className={styles.subtitle}>
                        {t('main.subtitle')}
                    </p>
                </motion.div>

                <motion.div
                    className={styles.actions}
                    initial={{y: 20, opacity: 0}}
                    animate={{y: 0, opacity: 1}}
                    transition={{delay: 0.4, duration: 0.6}}
                >
                    <Button onClick={onWriteLetter} variant="primary">
                        {t('main.writeButton')}
                    </Button>
                    <Button onClick={onBeachWalk} variant="secondary">
                        {t('main.beachWalkButton')}
                    </Button>
                </motion.div>

                <div className={styles.rightButtons}>
                    <motion.div
                        className={styles.settingsDropdown}
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        transition={{delay: 0.6, duration: 0.4}}
                    >
                        <SettingsDropdown
                            onHelpClick={() => setIsHelpOpen(true)}
                            onWhatsNewClick={() => setIsWhatsNewOpen(true)}
                            onRoadmapClick={onRoadmapClick}
                            onLighthouseClick={onLighthouseClick}
                            onMailBoxClick={onMailBoxClick}
                        />
                    </motion.div>

                    <motion.div
                        className={styles.chatToggle}
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        transition={{delay: 0.6, duration: 0.4}}
                        title={isChatOpen ? t('chat.hide') : t('chat.show')}
                    >
                        <Button
                            onClick={() => setIsChatOpen(!isChatOpen)}
                            variant="ghost"
                            className={styles.chatToggleButton}
                        >
                            <img
                                style={{marginTop: "0.2rem"}}
                                src={chatIcon}
                                alt="Chat"
                                width="30"
                                height="30"
                            />
                        </Button>
                    </motion.div>
                </div>
            </div>

            <Modal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)}>
                <div className={styles.helpContent}>
                    <p>{t('main.help.paragraph1')}</p>

                    <p>{t('main.help.paragraph2')}</p>

                    <p>{t('main.help.paragraph3')}</p>

                    <div className={styles.helpActions}>
                        <Button onClick={() => setIsHelpOpen(false)} variant="primary">
                            {t('main.help.backButton')}
                        </Button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={isWhatsNewOpen} onClose={() => setIsWhatsNewOpen(false)}>
                <div className={styles.whatsNewContent}>
                    <h2 className={styles.whatsNewTitle}>{t('changelog:whatsNew.title')}</h2>

                    <div className={styles.whatsNewSection}>
                        <h3 className={styles.versionTitle}>{t('changelog:whatsNew.version')}</h3>
                        <ul className={styles.featureList}>
                            <li>{t('changelog:whatsNew.features.chat')}</li>
                            <li>{t('changelog:whatsNew.features.crabRace')}</li>
                        </ul>
                    </div>

                    <div className={styles.whatsNewActions}>
                        <Button onClick={() => setIsWhatsNewOpen(false)} variant="primary">
                            {t('changelog:whatsNew.closeButton')}
                        </Button>
                    </div>
                </div>
            </Modal>

            <InventoryModal
                isOpen={isInventoryOpen}
                onClose={() => setIsInventoryOpen(false)}
            />

            <MainChatContainer isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />

            <Footer onPrivacyClick={onPrivacyClick} onTermsClick={onTermsClick} />
        </motion.div>
    );
}