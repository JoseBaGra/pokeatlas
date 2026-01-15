import { Spinner } from '@chakra-ui/react';
import { useEffect, useState, useCallback, useRef } from 'react';

type Props = {
  srcList: string[];
  alt: string;
} & React.ImgHTMLAttributes<HTMLImageElement>;

const ImageWithMultipleFallback = ({ srcList, alt, ...props }: Props) => {
  // Track which image index we're currently trying
  const [currentIndex, setCurrentIndex] = useState(0);
  // Track loading state
  const [isLoading, setIsLoading] = useState(true);
  // Track if all images have failed
  const [hasError, setHasError] = useState(false);

  // Use ref to track previous srcList for comparison
  const prevSrcListRef = useRef<string[]>(srcList);

  useEffect(() => {
    // Only reset if srcList has actually changed (deep comparison)
    const hasSrcListChanged = srcList.length !== prevSrcListRef.current.length || srcList.some((src, index) => src !== prevSrcListRef.current[index]);

    if (hasSrcListChanged) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentIndex(0);
      setIsLoading(true);
      setHasError(false);
      prevSrcListRef.current = srcList;
    }
  }, [srcList]);

  const handleImageError = useCallback(() => {
    // If there are more images to try
    if (currentIndex < srcList.length - 1) {
      const nextIndex = currentIndex + 1;
      setIsLoading(true);
      setCurrentIndex(nextIndex);
    } else {
      // All images have failed
      setIsLoading(false);
      setHasError(true);
      console.warn('All image sources failed to load:', srcList);
    }
  }, [currentIndex, srcList]);

  const handleImageLoad = useCallback(() => {
    setIsLoading(false);
  }, []);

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
      <img
        src={srcList[currentIndex]}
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
