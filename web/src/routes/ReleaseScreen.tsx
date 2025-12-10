import { useEffect } from 'react';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { themeAtom } from '../atoms/theme';
import { clearLetterAtom } from '../atoms/letter';
import { motion } from 'framer-motion';
import { useProgressiveImage } from '../hooks/useProgressiveImage';
import styles from './ReleaseScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import morningBottle from '../assets/bottle-at-the-sea-morning.webp';
import nightBottle from '../assets/bottle-at-the-sea-night.webp';
import morningPlaceholder from '../assets/bottle-at-the-sea-morning-placeholder.webp';
import nightPlaceholder from '../assets/bottle-at-the-sea-night-placeholder.webp';

interface ReleaseScreenProps {
  onComplete: () => void;
  isReply?: boolean;
}

const ANIMATION_DURATION = 5000; // 5 seconds

export function ReleaseScreen({ onComplete, isReply = false }: ReleaseScreenProps) {
  const { t } = useTranslation();
  const [theme] = useAtom(themeAtom);
  const [, clearLetter] = useAtom(clearLetterAtom);

  const { src: bottleImage, blur } = useProgressiveImage({
    src: theme === 'morning' ? morningBottle : nightBottle,
    placeholder: theme === 'morning' ? morningPlaceholder : nightPlaceholder
  });

  useEffect(() => {
    clearLetter();
    
    const timer = setTimeout(() => {
      onComplete();
    }, ANIMATION_DURATION);

    return () => clearTimeout(timer);
  }, [onComplete, clearLetter]);

  return (
    <motion.div 
      className={styles.container}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8 }}
    >
      <div className={styles.content}>
        <motion.div
          className={styles.bottleContainer}
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3, duration: 1, ease: [0.22, 0.61, 0.36, 1] }}
        >
          <motion.img
            src={bottleImage}
            alt={t('release.bottleAlt')}
            className={`${styles.bottle} ${
              blur ? progressiveStyles.blur : progressiveStyles.loaded
            }`}
            animate={{ 
              y: [0, -8, 0],
              rotate: [0, 1, -1, 0]
            }}
            transition={{ 
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        </motion.div>

        <motion.div
          className={styles.message}
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 1, duration: 0.8 }}
        >
          <p className={styles.text}>
            {t('release.message')}
          </p>
          <motion.p 
            className={styles.subtext}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.8, duration: 0.6 }}
          >
            {t(isReply ? 'release.replySubmessage' : 'release.submessage')}
          </motion.p>
        </motion.div>

        <motion.div
          className={styles.progressBar}
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          transition={{ delay: 0.5, duration: 4.5, ease: 'linear' }}
        />
      </div>
    </motion.div>
  );
}