import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './Modal.module.css';

interface ModalProps {
  isOpen: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  title?: string;
  backgroundImage?: string;
  showCloseButton?: boolean;
  transparent?: boolean;
}

export function Modal({ isOpen, onClose, children, title, backgroundImage, showCloseButton = false, transparent = false }: ModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className={styles.modal}>
          <motion.div
            className={transparent ? styles.transparentBackdrop : styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            className={styles.container}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.3, ease: [0.22, 0.61, 0.36, 1] }}
          >
            <div 
              className={`${styles.card} ${backgroundImage ? styles.withBackground : ''}`}
              style={backgroundImage ? { backgroundImage: `url(${backgroundImage})` } : {}}
            >
              {backgroundImage && <div className={styles.overlay} />}
              {showCloseButton && onClose && (
                <button className={styles.closeButton} onClick={onClose} aria-label="Close">
                  ×
                </button>
              )}
              <div className={styles.content}>
                {title && <h2 className={styles.title}>{title}</h2>}
                <div className={styles.body}>
                  {children}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}