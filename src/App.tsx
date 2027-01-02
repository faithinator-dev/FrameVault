import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  createCollection,
  deleteCollection,
  fetchCollections,
  removeSavedItem,
  renameCollection,
  RequestError,
  saveMediaItem,
  searchMedia,
} from './api/client';
import {AuthModal} from './components/AuthModal';
import {CollectionsView} from './components/CollectionsView';
import {FilterBar} from './components/FilterBar';
import {Footer} from './components/Footer';
import {ActiveView, Header} from './components/Header';
import {HeroSearch} from './components/HeroSearch';
import {MediaGrid} from './components/MediaGrid';
import {PreviewModal} from './components/PreviewModal';
import {SaveToCollectionModal} from './components/SaveToCollectionModal';
import {
  AuthUser,
  Collection,
  MediaType,
  Orientation,
  SavedItem,
  UnifiedMediaItem,
} from './types';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('explore');
  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('nature architecture');
  const [mediaType, setMediaType] = useState<MediaType>('all');
  const [orientation, setOrientation] = useState<Orientation>('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<UnifiedMediaItem[]>([]);
  const [totalHits, setTotalHits] = useState<number | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [cached, setCached] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchError, setSearchError] = useState<{
    message: string;
    remediation?: string;
    code?: string;
  } | null>(null);

  const [previewItem, setPreviewItem] = useState<UnifiedMediaItem | null>(null);
  const [saveTargetItem, setSaveTargetItem] =
    useState<UnifiedMediaItem | null>(null);

  // Auth state held strictly in memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingSaveItem, setPendingSaveItem] =
    useState<UnifiedMediaItem | null>(null);

  const [collections, setCollections] = useState<Collection[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);

  // Update page title & meta description dynamically per route/view
  useEffect(() => {
    const title =
      activeView === 'collections'
        ? 'My Collections — FrameVault'
        : mediaType === 'image'
          ? 'Stock Photos — FrameVault'
          : mediaType === 'video'
            ? 'Stock Video Clips — FrameVault'
            : 'FrameVault — Stock Photos & Video Clips';
    document.title = title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute(
        'content',
        activeView === 'collections'
          ? 'Manage your curated stock photography and video clip folders in FrameVault.'
          : 'Search, preview, curate into collections, and download royalty-free stock photos and video clips via the Pixabay API.',
      );
    }
  }, [activeView, mediaType]);

  const runSearch = useCallback(async () => {
    setIsLoading(true);
    setSearchError(null);
    try {
      const data = await searchMedia({
        q: activeQuery,
        media_type: mediaType,
        orientation,
        category,
        page,
        per_page: 24,
      });
      setItems(data.items);
      setTotalHits(data.total_hits);
      setTotalPages(data.total_pages);
      setCached(data.cached);
    } catch (err) {
      setItems([]);
      setTotalHits(null);
      if (err instanceof RequestError) {
        setSearchError({
          code: err.code,
          message: err.message,
          remediation: err.remediation,
        });
      } else {
        setSearchError({
          message: 'Unable to reach the search server.',
          remediation:
            'Verify the backend server is running and retry your search.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeQuery, mediaType, orientation, category, page]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const refreshCollections = useCallback(async (token: string) => {
    try {
      const res = await fetchCollections(token);
      setCollections(res.collections);
      setSavedItems(res.savedItems);
    } catch {
      // Handled gracefully if token expires
    }
  }, []);

  const handleAuthenticated = async (token: string, nextUser: AuthUser) => {
    setAuthToken(token);
    setUser(nextUser);
    await refreshCollections(token);
    if (pendingSaveItem) {
      setSaveTargetItem(pendingSaveItem);
      setPendingSaveItem(null);
    }
  };

  const handleLogOut = () => {
    setAuthToken(null);
    setUser(null);
    setCollections([]);
    setSavedItems([]);
    if (activeView === 'collections') {
      setActiveView('explore');
    }
  };

  const handleRequestSave = (item: UnifiedMediaItem) => {
    if (!authToken || !user) {
      setPendingSaveItem(item);
      setAuthModalOpen(true);
      return;
    }
    setSaveTargetItem(item);
  };

  const handleCreateCollection = async (name: string): Promise<Collection> => {
    if (!authToken) throw new Error('Sign in to create a collection.');
    const res = await createCollection(authToken, name);
    setCollections((prev) => [res.collection, ...prev]);
    return res.collection;
  };

  const handleRenameCollection = async (id: string, name: string) => {
    if (!authToken) throw new Error('Sign in to rename a collection.');
    const res = await renameCollection(authToken, id, name);
    setCollections((prev) =>
      prev.map((c) => (c.id === id ? res.collection : c)),
    );
  };

  const handleDeleteCollection = async (id: string) => {
    if (!authToken) throw new Error('Sign in to delete a collection.');
    await deleteCollection(authToken, id);
    setCollections((prev) => prev.filter((c) => c.id !== id));
    setSavedItems((prev) => prev.filter((i) => i.collectionId !== id));
  };

  const handleSaveToCollection = async (
    collectionId: string,
    item: UnifiedMediaItem,
  ) => {
    if (!authToken) throw new Error('Sign in to save media items.');
    const res = await saveMediaItem(authToken, collectionId, item);
    if (!res.alreadySaved) {
      setSavedItems((prev) => [res.savedItem, ...prev]);
    }
  };

  const handleRemoveSavedItem = async (savedItemId: string) => {
    if (!authToken) throw new Error('Sign in to modify saved items.');
    await removeSavedItem(authToken, savedItemId);
    setSavedItems((prev) => prev.filter((i) => i.id !== savedItemId));
  };

  const savedPixabayIds = useMemo(
    () =>
      new Set(savedItems.map((item) => `${item.mediaType}:${item.pixabayId}`)),
    [savedItems],
  );

  const handleSubmitSearch = (queryOverride?: string) => {
    const nextQuery =
      queryOverride !== undefined ? queryOverride : queryInput.trim();
    setActiveQuery(nextQuery);
    setPage(1);
    setActiveView('explore');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      <Header
        activeView={activeView}
        mediaType={mediaType}
        user={user}
        collectionCount={collections.length}
        onNavigateExplore={(type) => {
          if (type) {
            setMediaType(type);
            setPage(1);
          }
          setActiveView('explore');
        }}
        onNavigateCollections={() => setActiveView('collections')}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogOut={handleLogOut}
      />

      <main className="flex-1">
        {activeView === 'explore' ? (
          <>
            <HeroSearch
              queryInput={queryInput}
              onQueryInputChange={setQueryInput}
              onSubmitSearch={handleSubmitSearch}
              isLoading={isLoading}
            />

            <FilterBar
              mediaType={mediaType}
              orientation={orientation}
              category={category}
              totalHits={totalHits}
              page={page}
              totalPages={totalPages}
              cached={cached}
              onMediaTypeChange={(next) => {
                setMediaType(next);
                setPage(1);
              }}
              onOrientationChange={(next) => {
                setOrientation(next);
                setPage(1);
              }}
              onCategoryChange={(next) => {
                setCategory(next);
                setPage(1);
              }}
            />

            <MediaGrid
              items={items}
              isLoading={isLoading}
              error={searchError}
              page={page}
              totalPages={totalPages}
              savedPixabayIds={savedPixabayIds}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              onPreview={(item) => setPreviewItem(item)}
              onSave={handleRequestSave}
              onRetry={runSearch}
            />
          </>
        ) : (
          <CollectionsView
            user={user}
            collections={collections}
            savedItems={savedItems}
            onOpenAuth={() => setAuthModalOpen(true)}
            onCreateCollection={handleCreateCollection}
            onRenameCollection={handleRenameCollection}
            onDeleteCollection={handleDeleteCollection}
            onRemoveSavedItem={handleRemoveSavedItem}
            onPreview={(item) => setPreviewItem(item)}
            onBackToExplore={() => setActiveView('explore')}
          />
        )}
      </main>

      <Footer />

      <PreviewModal
        item={previewItem}
        isSaved={
          previewItem
            ? savedPixabayIds.has(
                `${previewItem.media_type}:${previewItem.pixabay_id}`,
              )
            : false
        }
        onClose={() => setPreviewItem(null)}
        onSave={handleRequestSave}
      />

      <SaveToCollectionModal
        item={saveTargetItem}
        collections={collections}
        savedItems={savedItems}
        onClose={() => setSaveTargetItem(null)}
        onSaveToCollection={handleSaveToCollection}
        onCreateCollection={handleCreateCollection}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingSaveItem(null);
        }}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
