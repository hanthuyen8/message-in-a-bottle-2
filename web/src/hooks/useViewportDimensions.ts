import {useState, useEffect} from 'react';

interface ViewportDimensions {
    width: number;
    height: number;
}

export function useViewportDimensions(): ViewportDimensions {
    const [dimensions, setDimensions] = useState<ViewportDimensions>({
        width: typeof window !== 'undefined' ? window.innerWidth : 1920,
        height: typeof window !== 'undefined' ? window.innerHeight : 1080,
    });

    useEffect(() => {
        let timeoutId: number;

        const handleResize = () => {
            // Debounce resize events for performance
            clearTimeout(timeoutId);
            timeoutId = window.setTimeout(() => {
                const newDimensions = {
                    width: window.innerWidth,
                    height: window.innerHeight,
                };
                setDimensions(newDimensions);
            }, 100);
        };

        window.addEventListener('resize', handleResize);

        // Clean up
        return () => {
            window.removeEventListener('resize', handleResize);
            clearTimeout(timeoutId);
        };
    }, []);

    return dimensions;
}