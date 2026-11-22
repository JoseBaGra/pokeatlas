import { Spinner } from '@chakra-ui/react';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  getCachedImage,
  redownloadImage,
  DEFAULT_MIN_TTL_MS,
  DEFAULT_QUALITY,
  type CacheOptions,
} from '@/common/imageCache';
import ImagePlaceholder from '@/assets/icons/image-placeholder.svg?react';

const DEFAULT_LOAD_TIMEOUT_MS = 1000;

type Props = {
  srcList: string[];
  alt: string;
  autoRefresh?: boolean;
  loadTimeoutMs?: number;
} & CacheOptions &
  React.ImgHTMLAttributes<HTMLImageElement>;

const ImageWithMultipleFallback = ({
  srcList,
  alt,
  autoRefresh = false,
  quality = DEFAULT_QUALITY,
  minTtlMs = DEFAULT_MIN_TTL_MS,
  loadTimeoutMs = DEFAULT_LOAD_TIMEOUT_MS,
  ...props
}: Props) => {
  // Use source values rather than array identity; callers may recreate srcList every render.
  const srcListKey = JSON.stringify(srcList);
  // Keep the fallback index tied to its source list so a changed list starts at its first URL.
  const [sourceState, setSourceState] = useState({ key: srcListKey, index: 0 });
  const currentIndex = sourceState.key === srcListKey ? sourceState.index : 0;
  const [currentSrc, setCurrentSrc] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const prevSrcListKeyRef = useRef(srcListKey);
  // Object URLs must be revoked when their source is replaced or the component unmounts.
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const loadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revokeUrl = useCallback((objectUrl: string | null): void => {
    if (!objectUrl || !objectUrlsRef.current.has(objectUrl)) return;
    URL.revokeObjectURL(objectUrl);
    objectUrlsRef.current.delete(objectUrl);
  }, []);

  const revokeAll = useCallback((): void => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  }, []);

  const clearLoadTimeout = (): void => {
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
      loadTimeoutRef.current = null;
    }
  };

  // Resolve fallbacks on demand so list views do not fetch unused alternatives for every image.
  useEffect(() => {
    const sourcesChanged = prevSrcListKeyRef.current !== srcListKey;
    const index = sourcesChanged ? 0 : currentIndex;
    const source = srcList[index];
    prevSrcListKeyRef.current = srcListKey;

    let cancelled = false;
    revokeAll();
    setCurrentSrc(null);
    setHasError(false);
    setIsLoading(true);

    if (!source) {
      setIsLoading(false);
      setHasError(true);
      return () => {
        cancelled = true;
      };
    }

    const resolveSource = async (): Promise<void> => {
      try {
        const objectUrl = autoRefresh
          ? (await redownloadImage(source, { quality, minTtlMs })).objectUrl
          : await getCachedImage(source, { quality });

        if (cancelled) {
          // A cancelled request still created an object URL; release it immediately.
          URL.revokeObjectURL(objectUrl);
          return;
        }

        objectUrlsRef.current.add(objectUrl);
        setCurrentSrc(objectUrl);
      } catch {
        if (cancelled) return;
        if (index + 1 < srcList.length) {
          setSourceState({ key: srcListKey, index: index + 1 });
        } else {
          setIsLoading(false);
          setHasError(true);
        }
      }
    };

    void resolveSource();
    return () => {
      cancelled = true;
      revokeAll();
    };
    // State is intentionally reset when the source list or active fallback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, currentIndex, minTtlMs, quality, revokeAll, srcListKey]);

  // Advance to the next fallback after an image fails to load.
  const advanceToNext = useCallback(
    (fromIndex: number) => {
      revokeUrl(currentSrc);
      setCurrentSrc(null);

      if (fromIndex + 1 < srcList.length) {
        setIsLoading(true);
        setSourceState({ key: srcListKey, index: fromIndex + 1 });
      } else {
        setIsLoading(false);
        setHasError(true);
      }
    },
    [currentSrc, revokeUrl, srcList.length, srcListKey],
  );

  // Handles real <img> load failures.
  const handleImageError = useCallback(() => {
    clearLoadTimeout();
    advanceToNext(currentIndex);
  }, [currentIndex, advanceToNext]);

  const handleImageLoad = useCallback(() => {
    clearLoadTimeout();
    setIsLoading(false);
  }, []);

  // Treat an image that never fires onLoad/onError as a failed fallback.
  useEffect(() => {
    if (currentSrc === null) return undefined;

    loadTimeoutRef.current = setTimeout(() => {
      advanceToNext(currentIndex);
    }, loadTimeoutMs);

    return () => clearLoadTimeout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSrc, loadTimeoutMs]);

  if (hasError) {
    return (
      <div role='img' aria-label={alt}>
        <ImagePlaceholder className='h-8 w-8' aria-hidden='true' />
      </div>
    );
  }

  return (
    <div
      {...props}
      style={{
        position: 'relative',
        ...props.style,
      }}
    >
      {currentSrc !== null && (
        <img
          src={currentSrc}
          alt={alt}
          onError={handleImageError}
          onLoad={handleImageLoad}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            opacity: isLoading ? 0 : 1,
            transition: 'opacity 0.2s ease-in-out',
          }}
        />
      )}
      {isLoading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Spinner />
        </div>
      )}
    </div>
  );
};

export default ImageWithMultipleFallback;
