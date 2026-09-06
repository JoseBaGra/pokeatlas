import { Spinner } from '@chakra-ui/react';
import { useEffect, useState, useCallback, useRef } from 'react';
import { getCachedImage, redownloadImage, DEFAULT_MIN_TTL_MS, DEFAULT_QUALITY, type CacheOptions } from '@/common/imageCache';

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
  // Resolved Object URLs for each entry in srcList (null = not yet resolved)
  const [resolvedSrcs, setResolvedSrcs] = useState<(string | null)[]>([]);

  // Which resolved URL we are currently trying
  const [currentIndex, setCurrentIndex] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Track previous srcList to detect real changes
  const prevSrcListRef = useRef<string[]>(srcList);

  // Track previous srcList to detect real changes
  const objectUrlsRef = useRef<string[]>([]);
  const loadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revokeAll = (): void => {
    objectUrlsRef.current.forEach(URL.revokeObjectURL);
    objectUrlsRef.current = [];
  };

  const clearLoadTimeout = (): void => {
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
      loadTimeoutRef.current = null;
    }
  };

  // resolve all srcList entries through the cache
  useEffect(() => {
    const hasSrcListChanged = srcList.length !== prevSrcListRef.current.length || srcList.some((src, i) => src !== prevSrcListRef.current[i]);

    if (!hasSrcListChanged && resolvedSrcs.length > 0) return;

    prevSrcListRef.current = srcList;

    // Reset state for the new list
    setCurrentIndex(0);
    setIsLoading(true);
    setHasError(false);
    setResolvedSrcs([]);
    revokeAll();

    let cancelled = false;

    const resolveAll = async (): Promise<void> => {
      const resolved = await Promise.all(
        srcList.map(async (url): Promise<string | null> => {
          try {
            // Each URL is individually cached — a failure on one doesn't
            // prevent the others from resolving.
            const objectUrl = autoRefresh ? (await redownloadImage(url, { quality, minTtlMs })).objectUrl : await getCachedImage(url, { quality });
            return objectUrl;
          } catch {
            // Cache/network failure for this URL — return null so the
            // fallback logic can skip it and try the next one.
            return null;
          }
        }),
      );

      if (cancelled) {
        // Component unmounted while we were resolving — revoke any URLs we
        // created to avoid leaking object URLs.
        resolved.forEach((u) => {
          if (u !== null) URL.revokeObjectURL(u);
        });
        return;
      }

      objectUrlsRef.current = resolved.filter((u): u is string => u !== null);
      setResolvedSrcs(resolved);
    };

    void resolveAll();

    return () => {
      cancelled = true;
      revokeAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srcList]);

  // Shared "give up on this index, try the next non-null one" logic.
  const advanceToNext = useCallback(
    (fromIndex: number) => {
      let nextIndex = fromIndex + 1;
      while (nextIndex < resolvedSrcs.length && resolvedSrcs[nextIndex] === null) {
        nextIndex++;
      }

      if (nextIndex < resolvedSrcs.length) {
        // console.warn(`Image source failed (${reason}), trying next fallback:`, srcList[fromIndex]);
        setIsLoading(true);
        setCurrentIndex(nextIndex);
      } else {
        setIsLoading(false);
        setHasError(true);
        // console.warn('All image sources failed to load:', srcList);
      }
    },
    [resolvedSrcs],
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

  // during caching, so there's no <img> element to fire onError at all.
  useEffect(() => {
    if (resolvedSrcs.length === 0) return;
    if (resolvedSrcs[currentIndex] === null) {
      // console.warn(`Image source failed (${reason}), trying next fallback:`, srcList[currentIndex]);
      advanceToNext(currentIndex);
    }
  }, [resolvedSrcs, currentIndex, advanceToNext]);

  const currentSrc = resolvedSrcs[currentIndex] ?? null;

  // NEW: load timeout — if the browser never calls onLoad/onError within
  // loadTimeoutMs, treat it as a failure and move to the next fallback.
  useEffect(() => {
    if (currentSrc === null) return undefined;

    loadTimeoutRef.current = setTimeout(() => {
      // console.warn(`Image source timed out (${reason}), trying next fallback:`, srcList[currentIndex]);
      advanceToNext(currentIndex);
    }, loadTimeoutMs);

    return () => clearLoadTimeout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSrc, loadTimeoutMs]);

  if (hasError) {
    return (
      <div role='img' aria-label={alt}>
        <svg xmlns='http://www.w3.org/2000/svg' className='h-8 w-8' fill='none' viewBox='0 0 24 24' stroke='currentColor'>
          <path
            strokeLinecap='round'
            strokeLinejoin='round'
            strokeWidth={1.5}
            d='M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      {...props}
      style={{
        position: 'relative',
        width: props.width,
        height: props.height,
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
