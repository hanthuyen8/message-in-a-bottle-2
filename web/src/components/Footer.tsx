import { useTranslation } from 'react-i18next';
import styles from './Footer.module.css';

interface FooterProps {
  onPrivacyClick: () => void;
  onTermsClick: () => void;
}

export function Footer({ onPrivacyClick, onTermsClick }: FooterProps) {
  const { t } = useTranslation('footer');

  return (
    <footer className={styles.footer}>
      <div className={styles.content}>
        <span className={styles.item}>{t('copyright')}</span>
        <span className={styles.separator}>•</span>
        
        <a 
          href={t('companyUrl')} 
          target="_blank" 
          rel="noopener noreferrer"
          className={styles.link}
        >
          {t('company')}
        </a>
        <span className={styles.separator}>•</span>
        
        <button 
          className={styles.linkButton}
          onClick={onPrivacyClick}
        >
          {t('links.privacy')}
        </button>
        <span className={styles.separator}>•</span>
        
        <button 
          className={styles.linkButton}
          onClick={onTermsClick}
        >
          {t('links.terms')}
        </button>
        <span className={styles.separator}>•</span>
        
        <a 
          href={`mailto:${t('email')}`}
          className={styles.link}
        >
          {t('links.email')}
        </a>
        <span className={styles.separator}>•</span>
        
        <a 
          href={t('discordUrl')} 
          target="_blank" 
          rel="noopener noreferrer"
          className={styles.link}
        >
          {t('links.discord')}
        </a>
      </div>
    </footer>
  );
}