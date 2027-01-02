import {Search} from 'lucide-react';
import {FormEvent} from 'react';

interface HeroSearchProps {
  queryInput: string;
  onQueryInputChange: (value: string) => void;
  onSubmitSearch: (queryOverride?: string) => void;
  isLoading: boolean;
}

const SUGGESTED_QUERIES = [
  'architecture',
  'coastal mist',
  'workspace',
  'aerial forest',
  'minimalist light',
];

export function HeroSearch({
  queryInput,
  onQueryInputChange,
  onSubmitSearch,
  isLoading,
}: HeroSearchProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <section className="bg-white border-b border-zinc-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left column: Typographic hierarchy & search form */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-sm font-medium text-[#1D4ED8] tracking-tight">
                Pixabay Stock Archive
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-zinc-900 leading-[1.12] [text-wrap:balance]">
                Search, curate, and download royalty-free photography and video clips.
              </h1>
              <p className="text-base text-zinc-600 leading-[1.65] max-w-[65ch]">
                Filter high-resolution photos and HD footage by orientation and
                category, preview full playback before downloading, and organize
                favorites into personal folders.
              </p>
            </div>

            <div className="space-y-3">
              <form
                onSubmit={handleSubmit}
                role="search"
                aria-label="Search stock photos and videos"
                className="flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1 min-w-0">
                  <Search
                    aria-hidden="true"
                    className="w-5 h-5 text-zinc-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="search"
                    value={queryInput}
                    onChange={(e) => onQueryInputChange(e.target.value)}
                    placeholder="Search landscapes, studio optics, cityscapes..."
                    aria-label="Search keywords"
                    className="w-full h-12 pl-11 pr-4 text-base text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg placeholder:text-zinc-500 focus:bg-white focus:border-[#1D4ED8] transition-colors duration-150"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="h-12 px-6 text-base font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors duration-150 shadow-accent-tinted whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isLoading ? 'Searching...' : 'Search Media'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-zinc-600">
                <span className="font-medium text-zinc-700">Quick searches:</span>
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      onQueryInputChange(term);
                      onSubmitSearch(term);
                    }}
                    className="text-zinc-700 hover:text-[#1D4ED8] underline underline-offset-4 decoration-zinc-300 hover:decoration-[#1D4ED8] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right column: Equal-height architectural studio visual */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="relative flex-1 min-h-[220px] lg:min-h-[300px] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 shadow-tinted">
              <img
                src="/src/assets/images/hero_editorial_studio_1798659115597.jpg"
                alt="Editorial photography studio light table with monochrome contact sheets and cinema lens"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <blockquote className="hanging-quote text-sm text-zinc-600 leading-[1.55] max-w-[65ch]">
              “Every frame worth keeping starts with uncluttered light and
              deliberate framing.”
            </blockquote>
          </div>
        </div>
      </div>
    </section>
  );
}
