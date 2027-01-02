import {Bookmark, Check, Download, ExternalLink, X} from 'lucide-react';
import {useEffect} from 'react';
import {buildDownloadUrl} from '../api/client';
import {UnifiedMediaItem} from '../types';
import {formatDuration} from './MediaCard';

interface PreviewModalProps {
  item: UnifiedMediaItem | null;
  isSaved: boolean;
  onClose: () => void;
  onSave: (item: UnifiedMediaItem) => void;
}

export function PreviewModal({
  item,
  isSaved,
  onClose,
  onSave,
}: PreviewModalProps) {
  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const downloadHref = buildDownloadUrl(item);
  const titleText =
    item.title_tags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5)
      .join(', ') || 'Pixabay stock media';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-zinc-950/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-modal-tinted animate-group-reveal max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside modal */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="preview-modal-title"
              className="text-lg font-semibold text-zinc-900 truncate"
            >
              {titleText}
            </h2>
            <p className="text-sm text-zinc-600 flex flex-wrap items-center gap-2">
              <span>
                By <strong className="font-medium text-zinc-900">{item.author_name}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <a
                href={item.page_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Pixabay License</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-2 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Media player / high-res image frame */}
        <div className="bg-zinc-950 flex items-center justify-center overflow-hidden min-h-[260px] max-h-[58vh]">
          {item.media_type === 'video' ? (
            <video
              key={item.id}
              src={item.large_url || item.download_url}
              poster={item.preview_url}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[58vh] object-contain"
            />
          ) : (
            <img
              src={item.large_url || item.preview_url}
              alt={titleText}
              referrerPolicy="no-referrer"
              className="w-full max-h-[58vh] object-contain"
            />
          )}
        </div>

        {/* Footer metadata & primary actions */}
        <div className="px-5 py-4 border-t border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-600 tabular-slashed">
            <span>
              {item.width}×{item.height} px
            </span>
            {item.media_type === 'video' ? (
              <>
                <span aria-hidden="true">·</span>
                <span>Duration {formatDuration(item.duration)}</span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>{item.views.toLocaleString()} views</span>
            <span aria-hidden="true">·</span>
            <span>{item.downloads.toLocaleString()} downloads</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSave(item)}
              className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors duration-150 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                isSaved
                  ? 'bg-blue-50 text-[#1D4ED8] border-blue-200'
                  : 'bg-white text-zinc-900 border-zinc-200 hover:bg-zinc-100'
              }`}
            >
              {isSaved ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Bookmark className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isSaved ? 'Saved' : 'Save to Collection'}</span>
            </button>

            <a
              href={downloadHref}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors duration-150 shadow-accent-tinted inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download {item.media_type === 'video' ? 'MP4' : 'JPG'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
