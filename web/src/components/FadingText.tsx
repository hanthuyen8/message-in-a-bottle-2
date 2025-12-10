import { useEffect } from 'react';
import { motion } from 'framer-motion';

interface FadingTextProps {
  text: string;
  duration?: number;
  delay?: number;
  onComplete?: () => void;
  className?: string;
}

export function FadingText({ 
  text, 
  duration = 1.8, 
  delay = 0.3, 
  onComplete, 
  className 
}: FadingTextProps) {
  useEffect(() => {
    if (onComplete) {
      const timeout = setTimeout(onComplete, (delay + duration + 0.5) * 1000);
      return () => clearTimeout(timeout);
    }
  }, [onComplete, delay, duration]);

  return (
    <motion.p
      className={className}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ 
        duration, 
        delay,
        ease: [0.4, 0.0, 0.2, 1] // Custom easing for elegant feel
      }}
    >
      {text}
    </motion.p>
  );
}