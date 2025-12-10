import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import styles from './LegalPage.module.css';

interface TermsOfUseProps {
  onBack: () => void;
}

export function TermsOfUse({ onBack }: TermsOfUseProps) {
  const { t } = useTranslation('terms');

  return (
    <motion.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
    >
      <div className={styles.content}>
        <motion.button
          className={styles.backButton}
          onClick={onBack}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          ← Back
        </motion.button>

        <div className={styles.document}>
          <h1 className={styles.title}>{t('title')}</h1>
          <p className={styles.meta}>{t('lastUpdated')}</p>
          <p className={styles.meta}>{t('owner')}</p>
          
          <p className={styles.intro}>{t('intro')}</p>

          <div className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('sections.userContent.title')}</h2>
            <ul className={styles.list}>
              {(t('sections.userContent.points', { returnObjects: true }) as string[]).map((point: string, index: number) => (
                <li key={index} className={styles.listItem}>{point}</li>
              ))}
            </ul>
          </div>

          <div className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('sections.responsibility.title')}</h2>
            <ul className={styles.list}>
              {(t('sections.responsibility.points', { returnObjects: true }) as string[]).map((point: string, index: number) => (
                <li key={index} className={styles.listItem}>{point}</li>
              ))}
            </ul>
          </div>

          <div className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('sections.availability.title')}</h2>
            <ul className={styles.list}>
              {(t('sections.availability.points', { returnObjects: true }) as string[]).map((point: string, index: number) => (
                <li key={index} className={styles.listItem}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </motion.div>
  );
}