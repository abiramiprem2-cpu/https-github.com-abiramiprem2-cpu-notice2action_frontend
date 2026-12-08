import { useState } from 'react';
import { getFullImageUrl } from '@/services';

export interface AvatarProps {
  name?: string;
  imagePath?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-9 w-9 text-sm',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-xl',
  xl: 'h-20 w-20 text-2xl',
};

export function Avatar({ name = 'User', imagePath, size = 'md', className = '' }: AvatarProps) {
  const fullUrl = getFullImageUrl(imagePath);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgError = Boolean(fullUrl && failedUrl === fullUrl);
  const initial = name.trim().charAt(0).toUpperCase() || 'U';

  if (fullUrl && !imgError) {
    return (
      <img
        src={fullUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => setFailedUrl(fullUrl)}
        className={`${sizeClasses[size]} shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-slate-800 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClasses[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-blue-600 font-bold text-white ring-2 ring-white dark:ring-slate-800 ${className}`}
    >
      {initial}
    </div>
  );
}
