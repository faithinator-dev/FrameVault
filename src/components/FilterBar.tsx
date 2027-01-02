import {MediaType, Orientation, PIXABAY_CATEGORIES} from '../types';

interface FilterBarProps {
  mediaType: MediaType;
  orientation: Orientation;
  category: string;
  totalHits: number | null;
  page: number;
  totalPages: number;
  cached: boolean;
  onMediaTypeChange: (value: MediaType) => void;
  onOrientationChange: (value: Orientation) => void;
  onCategoryChange: (value: string) => void;
}

export function FilterBar({
  mediaType,
  orientation,
  category,
  totalHits,
  page,
  totalPages,
  cached,
  onMediaTypeChange,
  onOrientationChange,
  onCategoryChange,
}: FilterBarProps) {
  const mediaOptions: {value: MediaType; label: string}[] = [
    {value: 'all', label: 'All Media'},
    {value: 'image', label: 'Photos'},
    {value: 'video', label: 'Videos'},
  ];

  const orientationOptions: {value: Orientation; label: string}[] = [
    {value: 'all', label: 'All'},
    {value: 'horizontal', label: 'Horizontal'},
    {value: 'vertical', label: 'Vertical'},
  ];

  return (
    <section
      aria-label="Media filters"
      className="bg-zinc-50 border-b border-zinc-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Media Type segmented control */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-zinc-700 whitespace-nowrap shrink-0">
              Type
            </span>
            <div
              role="group"
              aria-label="Filter by media type"
              className="inline-flex items-center p-1 bg-zinc-200/70 rounded-lg"
            >
              {mediaOptions.map((option) => {
                const active = mediaType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onMediaTypeChange(option.value)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Orientation segmented control */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-zinc-700 whitespace-nowrap shrink-0">
              Orientation
            </span>
            <div
              role="group"
              aria-label="Filter by orientation"
              className="inline-flex items-center p-1 bg-zinc-200/70 rounded-lg"
            >
              {orientationOptions.map((option) => {
                const active = orientation === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onOrientationChange(option.value)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category select */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="category-filter"
              className="text-sm font-medium text-zinc-700 whitespace-nowrap shrink-0"
            >
              Category
            </label>
            <select
              id="category-filter"
              value={category}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="h-9 px-3 text-sm font-medium text-zinc-900 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#1D4ED8] transition-colors duration-150 cursor-pointer"
            >
              {PIXABAY_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clean unboxed tabular stats */}
        {totalHits !== null ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 tabular-slashed">
            <span>{totalHits.toLocaleString()} matches</span>
            <span aria-hidden="true">·</span>
            <span>
              Page {String(page).padStart(2, '0')} /{' '}
              {String(totalPages).padStart(2, '0')}
            </span>
            {cached ? (
              <>
                <span aria-hidden="true">·</span>
                <span>Cached 24h</span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
