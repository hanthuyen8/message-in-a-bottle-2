import {useTranslation} from 'react-i18next';
import {useNavigate} from 'react-router-dom';
import {GameContainer} from '../components/GameContainer';
import {ChatPanel} from '../components/ChatPanel';
import {Button} from '../components/Button';
import {useEffect, useState} from 'react';
import {motion} from 'framer-motion';
import {useViewportDimensions} from '../hooks/useViewportDimensions';
import '../styles/globals.css';
import styles from './GameScreen.module.css';
import services from "../services";

function GameScreen() {
    const {t} = useTranslation();
    const navigate = useNavigate();
    const { width } = useViewportDimensions();
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        setIsMobile(width < 768);
    }, [width]);


    return (
        <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.5}}
            className={styles.gameScreen}
        >
            <div className={styles.gameHeader}>
                <Button
                    onClick={() => navigate('/')}
                    className={styles.homeButton}
                >
                    {t('chat.backToHome')}
                </Button>
            </div>

            <div className={`${styles.gameLayout} ${isMobile ? styles.mobileLayout : styles.desktopLayout}`}>
                <div className={styles.gameSection}>
                    <GameContainer />
                </div>

                <div className={styles.chatSection}>
                    <ChatPanel
                        chatService={services.chatService}
                    />
                </div>
            </div>
        </motion.div>
    );
}

export default GameScreen;