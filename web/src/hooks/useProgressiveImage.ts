import { useState, useEffect } from 'react';

interface UseProgressiveImageProps {
  src: string;
  placeholder: string;
}

interface UseProgressiveImageReturn {
  src: string;
  blur: boolean;
  loading: boolean;
}

export function useProgressiveImage({ 
  src, 
  placeholder 
}: UseProgressiveImageProps): UseProgressiveImageReturn {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const img = new Image();
    
    img.onload = () => {
      setImageLoaded(true);
      setLoading(false);
    };
    
    img.onerror = () => {
      setLoading(false);
    };
    
    img.src = src;
    
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  return {
    src: imageLoaded ? src : placeholder,
    blur: !imageLoaded,
    loading
  };
}