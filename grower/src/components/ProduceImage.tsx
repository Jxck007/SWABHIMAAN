import { useState } from 'react';
import { Leaf } from 'lucide-react';

interface ProduceImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ProduceImage({ src, alt, className = '' }: ProduceImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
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
      onError={() => setFailed(true)}
      className={`object-cover border border-surface-container-high bg-surface-container-low ${className}`}
    />
  );
}
