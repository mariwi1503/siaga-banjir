interface CctvFeedProps {
  src: string;
  alt: string;
  poster?: string;
  className?: string;
}

const VIDEO_EXT_RE = /\.(mp4|webm|mov)(\?.*)?$/i;

export function CctvFeed({
  src,
  alt,
  poster,
  className = 'h-36 w-full object-cover',
}: CctvFeedProps) {
  if (VIDEO_EXT_RE.test(src)) {
    return (
      <video
        key={src}
        src={src}
        poster={poster}
        aria-label={alt}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className={className}
      />
    );
  }

  return <img src={src} alt={alt} className={className} />;
}
