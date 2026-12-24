import { useState } from 'react';
import { Leaf } from 'lucide-react';

interface ProduceImageProps {
  src: string;
  alt: string;
  className?: string;
  fit?: 'cover'|'contain';
}

export function ProduceImage({ src, alt, className = '',fit='cover' }: ProduceImageProps) {
  const [failedSrc, setFailedSrc] = useState<string|null>(null);

  if (failedSrc === src || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low to-secondary-container/60 text-primary border border-surface-container-high ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-6 h-6 opacity-75" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`${fit==='contain'?'object-contain':'object-cover'} border border-surface-container-high bg-surface-container-low ${className}`}
    />
  );
}
