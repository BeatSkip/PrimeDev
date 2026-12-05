import { useState } from 'react';
import { appIconSrc, cx } from '@/lib/format';

type Size = 'sm' | 'md' | 'lg' | 'xl';

export function AppIcon({
  icon,
  size = 'md',
  className,
  alt = '',
}: {
  icon: string;
  size?: Size;
  className?: string;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      className={cx('app-icon', `app-icon-${size}`, className)}
      src={appIconSrc(failed ? 'unknown' : icon)}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
