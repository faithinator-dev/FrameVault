import {AlertCircle, ChevronLeft, ChevronRight} from 'lucide-react';
import {UnifiedMediaItem} from '../types';
import {MediaCard} from './MediaCard';

interface MediaGridProps {
  items: UnifiedMediaItem[];
  isLoading: boolean;
  error: {message: string; remediation?: string; code?: string} | null;
  page: number;
  totalPages: number;
  savedPixabayIds: Set<string>;
  onPageChange: (nextPage: number) => void;
  onPreview: (item: UnifiedMediaItem) => void;
  onSave: (item: UnifiedMediaItem) => void;
  onRetry: () => void;
}

const STUDIO_SHOWCASE_PLATES = [
  {
    src: '/src/assets/images/showcase_coastal_horizon_1798659115028.jpg',
    title: 'Basalt Sea Cliffs & Mist',
    category: 'Landscape Photography · 16:9',
  },
  {
    src: '/src/assets/images/showcase_concrete_atrium_1798659115613.jpg',
    title: 'Concrete Museum Atrium',
    category: 'Architectural Study · 4:3',
  },
  {
    src: '/src/assets/images/showcase_cinema_optics_1798659115726.jpg',
    title: 'Anamorphic Cinema Glass',
    category: 'Technical Optics · 4:3',
  },
];

export function MediaGrid({
  items,
  isLoading,
  error,
  page,
  totalPages,
  savedPixabayIds,
  onPageChange,
  onPreview,
  onSave,
  onRetry,
}: MediaGridProps) {
  if (isLoading) {
    return (
      <section
        aria-label="Loading search results"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({length: 8}).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
            >
              <div className="aspect-[4/3] w-full bg-zinc-100 animate-pulse" />
              <div className="p-4 space-y-2">
                <div className="h-5 w-3/4 bg-zinc-100 rounded animate-pulse" />
                <div className="h-4 w-1/2 bg-zinc-100 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-group-reveal">
        <div
          role="alert"
          className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-start justify-between gap-6"
        >
          <div className="flex items-start gap-3.5 max-w-[65ch]">
            <AlertCircle
              className="w-5 h-5 text-[#B91C1C] shrink-0 mt-1"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-zinc-900">
                {error.message}
              </h2>
              {error.remediation ? (
                <p className="text-base text-zinc-600 leading-[1.6]">
                  {error.remediation}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retry Search
          </button>
        </div>

        {/* Studio Reference Plates when Pixabay API key is pending */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h3 className="text-xl font-semibold text-zinc-900">
              Editorial Reference Plates
            </h3>
            <p className="text-sm text-zinc-600">
              Live Pixabay results populate here once PIXABAY_API_KEY is configured.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STUDIO_SHOWCASE_PLATES.map((plate) => (
              <figure
                key={plate.title}
                className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-tinted"
              >
                <div className="aspect-[4/3] bg-zinc-100 overflow-hidden">
                  <img
                    src={plate.src}
                    alt={plate.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-4 space-y-1">
                  <p className="text-base font-semibold text-zinc-900">
                    {plate.title}
                  </p>
                  <p className="text-sm text-zinc-600">{plate.category}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center space-y-3 animate-group-reveal">
        <h2 className="text-xl font-semibold text-zinc-900">
          No matching stock photos or videos found
        </h2>
        <p className="text-base text-zinc-600 max-w-[52ch] mx-auto">
          Try a broader keyword, switch Orientation back to All, or select All
          Categories.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Search results"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10 animate-group-reveal"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {items.map((item) => (
          <MediaCard
            key={item.id}
            item={item}
            isSaved={savedPixabayIds.has(`${item.media_type}:${item.pixabay_id}`)}
            onPreview={onPreview}
            onSave={onSave}
          />
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="pt-4 border-t border-zinc-200 flex items-center justify-between gap-4"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="px-4 py-2 text-sm font-medium text-zinc-900 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <span className="text-sm font-medium text-zinc-700 tabular-slashed whitespace-nowrap shrink-0">
            Page {String(page).padStart(2, '0')} of{' '}
            {String(totalPages).padStart(2, '0')}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="px-4 py-2 text-sm font-medium text-zinc-900 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </section>
  );
}
