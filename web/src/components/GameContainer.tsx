import { useState, useEffect, useRef } from 'react';
import styles from './GameContainer.module.css';

interface GameContainerProps {
    className?: string;
}

export function GameContainer({ className }: GameContainerProps) {
    const [gameSize, setGameSize] = useState(720);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const calculateGameSize = () => {
            if (!containerRef.current) return;

            const container = containerRef.current;
            const containerRect = container.getBoundingClientRect();

            // Calculate maximum square size that fits in container
            const availableWidth = containerRect.width - 32; // Account for padding
            const availableHeight = containerRect.height - 32;

            const maxSize = Math.min(availableWidth, availableHeight);
            const clampedSize = Math.min(Math.max(320, maxSize), 720);

            setGameSize(clampedSize);
        };

        calculateGameSize();

        const resizeObserver = new ResizeObserver(calculateGameSize);
        if (containerRef.current) {
            resizeObserver.observe(containerRef.current);
        }

        return () => resizeObserver.disconnect();
    }, []);

    return (
        <div
            ref={containerRef}
            className={`${styles.gameContainer} ${className || ''}`}
        >
            <div className={styles.gameWrapper} style={{
                width: gameSize,
                height: gameSize
            }}>
                <iframe
                    src={`${import.meta.env.BASE_URL}embed/crab/index.html`}
                    className={styles.gameFrame}
                    title="Crab Race Game"
                    sandbox="allow-scripts allow-same-origin allow-pointer-lock"
                    allow="gamepad; fullscreen"
                />
            </div>
        </div>
    );
}