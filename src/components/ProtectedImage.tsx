import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { getClientAuthToken } from '../utils/authToken.ts';

interface ProtectedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  onFinalError?: () => void;
}

export function ProtectedImage({ src, onFinalError, onError, ...props }: ProtectedImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState(src);
  const [retriedWithBearer, setRetriedWithBearer] = useState(false);

  useEffect(() => {
    setResolvedSrc(src);
    setRetriedWithBearer(false);
  }, [src]);

  useEffect(() => {
    return () => {
      if (resolvedSrc.startsWith('blob:')) {
        URL.revokeObjectURL(resolvedSrc);
      }
    };
  }, [resolvedSrc]);

  const handleImgError = async (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    if (!retriedWithBearer && src.startsWith('/api/')) {
      const token = getClientAuthToken();
      if (token) {
        setRetriedWithBearer(true);
        try {
          const res = await fetch(src, {
            credentials: 'include',
            headers: {
              Authorization: `Bearer ${token}`,
              'X-Requested-With': 'BooksApp',
            },
          });
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size > 0) {
              setResolvedSrc(URL.createObjectURL(blob));
              return;
            }
          }
        } catch {
          // Fall through to error handler
        }
      }
    }
    onError?.(e);
    onFinalError?.();
  };

  return <img decoding="async" {...props} src={resolvedSrc} onError={handleImgError} />;
}
