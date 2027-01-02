import {Bookmark, Check, Download, Film, Image as ImageIcon, Play} from 'lucide-react';
import {useRef, useState} from 'react';
import {buildDownloadUrl} from '../api/client';
import {UnifiedMediaItem} from '../types';

interface MediaCardProps {
  item: UnifiedMediaItem;
  isSaved: boolean;
  onPreview: (item: UnifiedMediaItem) => void;
  onSave: (item: UnifiedMediaItem) => void;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MediaCard({item, isSaved, onPreview, onSave}: MediaCardProps) {
  const [imageError, setImageError] = useState(false);
  const [hoverPlaying, setHoverPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleMouseEnter = () => {
    if (item.media_type === 'video' && videoRef.current) {
      setHoverPlaying(true);
      videoRef.current.play().catch(() => {
        // Autoplay may be blocked by browser policy; keep poster visible
      });
    }
  };

  const handleMouseLeave = () => {
    if (item.media_type === 'video' && videoRef.current) {
      setHoverPlaying(false);
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const downloadHref = buildDownloadUrl(item);
  const primaryTitle =
    item.title_tags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(', ') || 'Pixabay stock media';

  return (
    <article className="group flex flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-tinted transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5">
      {/* Reserved 4:3 media viewport prevents CLS */}
      <div
        className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          type="button"
          onClick={() => onPreview(item)}
          aria-label={`Preview ${item.media_type}: ${primaryTitle}`}
          className="w-full h-full block text-left cursor-pointer"
        >
          {imageError ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-zinc-100 text-zinc-600 p-4 text-center">
              {item.media_type === 'video' ? (
                <Film className="w-7 h-7" />
              ) : (
                <ImageIcon className="w-7 h-7" />
              )}
              <span className="text-sm font-medium text-zinc-700 line-clamp-2">
                {primaryTitle}
              </span>
            </div>
          ) : (
            <img
              src={item.preview_url}
              alt={primaryTitle}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className={`w-full h-full object-cover transition-opacity duration-150 ${
                hoverPlaying ? 'opacity-0' : 'opacity-100'
              }`}
            />
          )}

          {item.media_type === 'video' && item.large_url ? (
            <video
              ref={videoRef}
              src={item.large_url}
              muted
              loop
              playsInline
              preload="none"
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-150 ${
                hoverPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          ) : null}

          {/* Subtle measured contrast scrim on hover */}
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/75 via-zinc-950/15 to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 pointer-events-none" />
        </button>

        {/* Duration indicator for video clips */}
        {item.media_type === 'video' ? (
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-950/80 text-white text-xs font-medium tabular-slashed pointer-events-none">
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            <span>{formatDuration(item.duration)}</span>
          </div>
        ) : null}

        {/* Action controls overlaid cleanly at bottom-right */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-150">
          <button
            type="button"
            onClick={() => onSave(item)}
            aria-label={isSaved ? 'Saved to collection' : 'Save to collection'}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              isSaved
                ? 'bg-[#1D4ED8] text-white'
                : 'bg-white text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            {isSaved ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <a
            href={downloadHref}
            aria-label={`Download ${primaryTitle}`}
            className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-white text-zinc-900 hover:bg-zinc-100 flex items-center gap-1.5 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download</span>
          </a>
        </div>
      </div>

      {/* Card footer: zero-pill unboxed metadata */}
      <div className="p-4 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => onPreview(item)}
          className="text-left text-base font-semibold text-zinc-900 hover:text-[#1D4ED8] transition-colors duration-150 truncate cursor-pointer"
        >
          {primaryTitle}
        </button>
        <div className="flex items-center gap-2 text-sm text-zinc-600 min-w-0">
          <span className="truncate">{item.author_name}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-slashed whitespace-nowrap shrink-0">
            {item.width}×{item.height}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">
            {item.media_type === 'video' ? 'Video' : 'Photo'}
          </span>
        </div>
      </div>
    </article>
  );
}
