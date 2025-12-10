import React, { useEffect } from 'react';
import { useAtom } from 'jotai';
import { themeAtom } from '../atoms/theme';
import { ToastContainer } from './Toast';
import styles from './Shell.module.css';

interface ShellProps {
  children: React.ReactNode;
}

export function Shell({ children }: ShellProps) {
  const [theme] = useAtom(themeAtom);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <div className={styles.shell} data-theme={theme}>
      <main className={styles.main}>
        {children}
      </main>
      <ToastContainer />
    </div>
  );
}