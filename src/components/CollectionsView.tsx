import {
  AlertCircle,
  Download,
  FolderPlus,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {buildDownloadUrl} from '../api/client';
import {AuthUser, Collection, SavedItem, UnifiedMediaItem} from '../types';
import {formatDuration} from './MediaCard';

interface CollectionsViewProps {
  user: AuthUser | null;
  collections: Collection[];
  savedItems: SavedItem[];
  onOpenAuth: () => void;
  onCreateCollection: (name: string) => Promise<Collection>;
  onRenameCollection: (id: string, name: string) => Promise<void>;
  onDeleteCollection: (id: string) => Promise<void>;
  onRemoveSavedItem: (id: string) => Promise<void>;
  onPreview: (item: UnifiedMediaItem) => void;
  onBackToExplore: () => void;
}

export function CollectionsView({
  user,
  collections,
  savedItems,
  onOpenAuth,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  onRemoveSavedItem,
  onPreview,
  onBackToExplore,
}: CollectionsViewProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    collections[0]?.id || null,
  );
  const [newFolderName, setNewFolderName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (!user) {
    return (
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 animate-group-reveal">
        <div className="max-w-xl bg-zinc-50 border border-zinc-200 rounded-xl p-8 space-y-4">
          <h1 className="text-2xl font-bold text-zinc-900">My Collections</h1>
          <p className="text-base text-zinc-600 leading-[1.6]">
            Sign in or create an account to organize stock photography and video
            clips into custom project folders.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg shadow-accent-tinted whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in or Create Account
            </button>
            <button
              type="button"
              onClick={onBackToExplore}
              className="px-5 py-2.5 text-sm font-medium text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Stock Media
            </button>
          </div>
        </div>
      </section>
    );
  }

  const activeFolder =
    collections.find((c) => c.id === selectedFolderId) || collections[0] || null;
  const activeItems = activeFolder
    ? savedItems.filter((item) => item.collectionId === activeFolder.id)
    : [];

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setErrorMsg('Collection name cannot be empty. Enter up to 80 characters.');
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const created = await onCreateCollection(trimmed);
      setSelectedFolderId(created.id);
      setNewFolderName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not create collection folder.',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRenameSubmit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (!trimmed) {
      setErrorMsg('Folder name cannot be empty.');
      return;
    }
    setErrorMsg(null);
    try {
      await onRenameCollection(id, trimmed);
      setEditingId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to rename collection.',
      );
    }
  };

  const handleDeleteFolder = async (id: string) => {
    setErrorMsg(null);
    try {
      await onDeleteCollection(id);
      if (selectedFolderId === id) {
        const next = collections.find((c) => c.id !== id);
        setSelectedFolderId(next?.id || null);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to delete collection.',
      );
    }
  };

  const toUnified = (saved: SavedItem): UnifiedMediaItem => ({
    id: saved.id,
    pixabay_id: saved.pixabayId,
    media_type: saved.mediaType,
    title_tags: saved.titleTags,
    preview_url: saved.previewUrl,
    large_url: saved.largeUrl,
    download_url: saved.downloadUrl,
    width: saved.width,
    height: saved.height,
    duration: saved.duration,
    author_name: saved.authorName,
    author_avatar: null,
    page_url: saved.pageUrl,
    views: 0,
    downloads: 0,
    likes: 0,
  });

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-group-reveal">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
            My Collections
          </h1>
          <p className="text-base text-zinc-600">
            Signed in as <span className="font-medium text-zinc-900">{user.email}</span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-slashed">
              {String(collections.length).padStart(2, '0')} folders
            </span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-slashed">
              {String(savedItems.length).padStart(2, '0')} saved assets
            </span>
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="New collection name..."
            aria-label="New collection name"
            maxLength={80}
            className="flex-1 sm:w-60 min-w-0 h-10 px-3 text-base text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            disabled={creating}
            className="h-10 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
            <span>{creating ? 'Adding...' : 'New Folder'}</span>
          </button>
        </form>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#991B1B]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sidebar: Collection Folders */}
        <aside
          aria-label="Collection folders"
          className="lg:col-span-4 space-y-2"
        >
          {collections.length === 0 ? (
            <div className="p-5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm text-zinc-600">
              No collections yet. Create a folder above to start organizing clips
              and photography.
            </div>
          ) : (
            collections.map((folder) => {
              const count = savedItems.filter(
                (i) => i.collectionId === folder.id,
              ).length;
              const isSelected = activeFolder?.id === folder.id;

              return (
                <div
                  key={folder.id}
                  className={`p-3.5 rounded-xl border transition-colors duration-150 ${
                    isSelected
                      ? 'bg-blue-50/70 border-[#1D4ED8]'
                      : 'bg-white border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  {editingId === folder.id ? (
                    <form
                      onSubmit={(e) => handleRenameSubmit(e, folder.id)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        aria-label="Rename collection"
                        maxLength={80}
                        autoFocus
                        className="flex-1 min-w-0 h-9 px-2.5 text-sm text-zinc-900 bg-white border border-zinc-300 rounded-md"
                      />
                      <button
                        type="submit"
                        className="h-9 px-3 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-9 px-2.5 text-xs font-medium text-zinc-700 bg-zinc-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedFolderId(folder.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-base font-semibold text-zinc-900 truncate">
                          {folder.name}
                        </p>
                        <p className="text-xs text-zinc-600 tabular-slashed">
                          {String(count).padStart(2, '0')} saved
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Rename ${folder.name}`}
                          onClick={() => {
                            setEditingId(folder.id);
                            setEditingName(folder.name);
                          }}
                          className="p-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-md transition-colors duration-150 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${folder.name}`}
                          onClick={() => handleDeleteFolder(folder.id)}
                          className="p-2 text-zinc-600 hover:text-[#B91C1C] hover:bg-red-50 rounded-md transition-colors duration-150 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </aside>

        {/* Right Workspace: Saved Media in Selected Folder */}
        <div className="lg:col-span-8">
          {!activeFolder ? null : activeItems.length === 0 ? (
            <div className="p-10 bg-zinc-50 border border-zinc-200 rounded-xl text-center space-y-3">
              <h2 className="text-lg font-semibold text-zinc-900">
                “{activeFolder.name}” has no saved items yet
              </h2>
              <p className="text-base text-zinc-600 max-w-[48ch] mx-auto">
                Browse stock photos and video clips and select Save to add
                assets into this folder.
              </p>
              <button
                type="button"
                onClick={onBackToExplore}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Media
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {activeItems.map((saved) => {
                const unified = toUnified(saved);
                const downloadHref = buildDownloadUrl(unified);
                return (
                  <article
                    key={saved.id}
                    className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-tinted flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-zinc-100 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onPreview(unified)}
                        aria-label={`Preview ${saved.titleTags}`}
                        className="w-full h-full block cursor-pointer"
                      >
                        <img
                          src={saved.previewUrl}
                          alt={saved.titleTags}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>

                      {saved.mediaType === 'video' ? (
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-950/80 text-white text-xs font-medium tabular-slashed pointer-events-none">
                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>{formatDuration(saved.duration)}</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="p-4 flex flex-col gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onPreview(unified)}
                          className="text-left text-base font-semibold text-zinc-900 hover:text-[#1D4ED8] truncate w-full cursor-pointer"
                        >
                          {saved.titleTags}
                        </button>
                        <p className="text-sm text-zinc-600 flex items-center gap-2">
                          <span className="truncate">{saved.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-slashed whitespace-nowrap shrink-0">
                            {saved.width}×{saved.height}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                        <a
                          href={downloadHref}
                          className="px-3 py-1.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Download</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => onRemoveSavedItem(saved.id)}
                          className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-red-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
