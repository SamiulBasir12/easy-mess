import React, { useEffect, useState } from 'react';

interface MemberAvatarProps {
  name: string;
  seed?: string;
  photoURL?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const AVATAR_GRADIENTS = [
  'from-[#FF5A5F]/90 to-[#BE123C]/90',
  'from-[#10B981]/90 to-[#047857]/90',
  'from-[#3B82F6]/90 to-[#1D4ED8]/90',
  'from-[#F43F5E]/85 to-[#3B82F6]/80',
  'from-[#0EA5E9]/85 to-[#10B981]/85',
  'from-[#6366F1]/85 to-[#3B82F6]/85',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h << 5) - h + input.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs rounded-xl',
  md: 'w-10 h-10 text-xs rounded-xl',
  lg: 'w-12 h-12 text-sm rounded-2xl',
  xl: 'w-14 h-14 text-base rounded-2xl',
  '2xl': 'w-20 h-20 sm:w-24 sm:h-24 text-2xl rounded-3xl',
};

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  name,
  seed,
  photoURL,
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [photoURL]);

  const gradient = AVATAR_GRADIENTS[hashSeed(seed || name) % AVATAR_GRADIENTS.length];
  const sizeClass = SIZE_CLASSES[size];

  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} object-cover ring-1 ring-white/15 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} bg-gradient-to-br ${gradient} flex items-center justify-center font-bold text-white tracking-wide ring-1 ring-white/15 shadow-inner shrink-0 ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};
