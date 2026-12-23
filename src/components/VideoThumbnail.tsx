import { useState } from 'react';
import { Film } from 'lucide-react';
import { getVideoPlatformLabel, parseVideoSource } from '../lib/videoUtils';

interface VideoThumbnailProps {
  title: string;
  videoUrl: string;
  thumbnailUrl?: string;
  className?: string;
}

export function VideoThumbnail({
  title,
  videoUrl,
  thumbnailUrl,
  className = 'w-20 h-12',
}: VideoThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const parsed = parseVideoSource(videoUrl);
  const resolvedThumb =
    thumbnailUrl?.trim() || (parsed?.kind === 'youtube' ? parsed.thumbnailFallback : '');
  const platform = getVideoPlatformLabel(videoUrl);

  if (resolvedThumb && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden rounded-lg bg-[#121722] border border-[#1E2636] shrink-0 ${className}`}
      >
        <img
          src={resolvedThumb}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-[#121722] border border-[#1E2636] shrink-0 flex flex-col items-center justify-center gap-0.5 text-[#8B95A7] ${className}`}
    >
      <Film className="w-3.5 h-3.5 text-[#2F7BFF]" />
      <span className="text-[10px] font-medium tracking-tight text-[#8B95A7]">{platform}</span>
    </div>
  );
}
