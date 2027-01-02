import {Menu, X} from 'lucide-react';
import {useState} from 'react';
import {AuthUser, MediaType} from '../types';

export type ActiveView = 'explore' | 'collections';

interface HeaderProps {
  activeView: ActiveView;
  mediaType: MediaType;
  user: AuthUser | null;
  collectionCount: number;
  onNavigateExplore: (type?: MediaType) => void;
  onNavigateCollections: () => void;
  onOpenAuth: () => void;
  onLogOut: () => void;
}

export function Header({
  activeView,
  mediaType,
  user,
  collectionCount,
  onNavigateExplore,
  onNavigateCollections,
  onOpenAuth,
  onLogOut,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'text-zinc-900 border-[#1D4ED8]'
        : 'text-zinc-600 border-transparent hover:text-zinc-900 hover:border-zinc-300'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigateExplore('all');
            setMobileMenuOpen(false);
          }}
          className="text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          FrameVault
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6"
        >
          <button
            type="button"
            onClick={() => onNavigateExplore('all')}
            className={`${navLinkClass(activeView === 'explore' && mediaType === 'all')} cursor-pointer`}
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigateExplore('image')}
            className={`${navLinkClass(activeView === 'explore' && mediaType === 'image')} cursor-pointer`}
          >
            Photos
          </button>
          <button
            type="button"
            onClick={() => onNavigateExplore('video')}
            className={`${navLinkClass(activeView === 'explore' && mediaType === 'video')} cursor-pointer`}
          >
            Videos
          </button>
          <button
            type="button"
            onClick={onNavigateCollections}
            className={`${navLinkClass(activeView === 'collections')} cursor-pointer`}
          >
            My Collections
            {user ? (
              <span className="ml-1.5 text-zinc-600 tabular-slashed">
                ({String(collectionCount).padStart(2, '0')})
              </span>
            ) : null}
          </button>
        </nav>

        {/* Zone 3: Single primary action + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogOut}
              className="px-4 py-2 text-sm font-medium text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-lg hover:bg-zinc-200 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Log out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors duration-150 shadow-accent-tinted whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-zinc-700 hover:bg-zinc-100 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-zinc-200 bg-white px-4 py-3 flex flex-col gap-1 animate-group-reveal"
        >
          <button
            type="button"
            onClick={() => {
              onNavigateExplore('all');
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-base font-medium text-zinc-900 rounded-lg hover:bg-zinc-100 whitespace-nowrap shrink-0"
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigateExplore('image');
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-base font-medium text-zinc-900 rounded-lg hover:bg-zinc-100 whitespace-nowrap shrink-0"
          >
            Photos
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigateExplore('video');
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-base font-medium text-zinc-900 rounded-lg hover:bg-zinc-100 whitespace-nowrap shrink-0"
          >
            Videos
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigateCollections();
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-base font-medium text-zinc-900 rounded-lg hover:bg-zinc-100 whitespace-nowrap shrink-0"
          >
            My Collections
          </button>
        </nav>
      ) : null}
    </header>
  );
}
