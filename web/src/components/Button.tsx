import React from 'react';
import { motion } from 'framer-motion';
import styles from './Button.module.css';

interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

export function Button({ 
  children, 
  onClick, 
  variant = 'primary', 
  disabled = false,
  loading = false,
  className = ''
}: ButtonProps) {
  const isDisabled = disabled || loading;
  
  return (
    <motion.button
      className={`${styles.button} ${styles[variant]} ${loading ? styles.loading : ''} ${className}`}
      onClick={onClick}
      disabled={isDisabled}
      whileHover={!isDisabled ? { y: -1 } : undefined}
      whileTap={!isDisabled ? { y: 0 } : undefined}
      transition={{ duration: 0.15, ease: 'easeOut' }}
    >
      {loading && <div className={styles.spinner} />}
      <span className={loading ? styles.loadingText : ''}>{children}</span>
    </motion.button>
  );
}