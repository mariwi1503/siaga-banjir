import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getPhotoDataUrl } from '../lib/photoDb';

export function PhotoThumb({
  photoId,
  alt,
  className = 'h-24 w-32 rounded-lg object-cover',
}: {
  photoId: string;
  alt: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void getPhotoDataUrl(photoId).then((url) => {
      if (mounted) setSrc(url ?? null);
    });
    return () => {
      mounted = false;
    };
  }, [photoId]);

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-800 ${className}`}
      >
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </div>
    );
  }

  return <img src={src} alt={alt} className={className} />;
}
