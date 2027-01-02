import {AlertCircle, Check, FolderPlus, X} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {Collection, SavedItem, UnifiedMediaItem} from '../types';

interface SaveToCollectionModalProps {
  item: UnifiedMediaItem | null;
  collections: Collection[];
  savedItems: SavedItem[];
  onClose: () => void;
  onSaveToCollection: (collectionId: string, item: UnifiedMediaItem) => Promise<void>;
  onCreateCollection: (name: string) => Promise<Collection>;
}

export function SaveToCollectionModal({
  item,
  collections,
  savedItems,
  onClose,
  onSaveToCollection,
  onCreateCollection,
}: SaveToCollectionModalProps) {
  const [newName, setNewName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (!item) return null;

  const isInCollection = (collectionId: string) =>
    savedItems.some(
      (s) =>
        s.collectionId === collectionId &&
        s.mediaType === item.media_type &&
        s.pixabayId === item.pixabay_id,
    );

  const handleSelectCollection = async (collectionId: string) => {
    setErrorMsg(null);
    setBusyId(collectionId);
    try {
      await onSaveToCollection(collectionId, item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save this item. Retry in a moment.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateAndSave = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setErrorMsg('Enter a folder name between 1 and 80 characters.');
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const created = await onCreateCollection(trimmed);
      await onSaveToCollection(created.id, item);
      setNewName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to create collection folder.',
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-modal-tinted p-6 space-y-5 animate-group-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="save-modal-title"
              className="text-xl font-bold text-zinc-900"
            >
              Save to collection
            </h2>
            <p className="text-sm text-zinc-600 mt-1 truncate max-w-[34ch]">
              {item.title_tags}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save dialog"
            className="p-2 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {collections.map((collection) => {
            const saved = isInCollection(collection.id);
            const count = savedItems.filter(
              (s) => s.collectionId === collection.id,
            ).length;
            return (
              <button
                key={collection.id}
                type="button"
                disabled={busyId === collection.id}
                onClick={() => handleSelectCollection(collection.id)}
                className={`w-full px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer ${
                  saved
                    ? 'bg-blue-50 border-blue-200 text-zinc-900'
                    : 'bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-900'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-base font-medium truncate">
                    {collection.name}
                  </p>
                  <p className="text-xs text-zinc-600 tabular-slashed">
                    {String(count).padStart(2, '0')} items
                  </p>
                </div>
                {saved ? (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#1D4ED8] whitespace-nowrap shrink-0">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Saved</span>
                  </span>
                ) : (
                  <span className="text-sm font-medium text-zinc-700 whitespace-nowrap shrink-0">
                    {busyId === collection.id ? 'Saving...' : 'Add'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleCreateAndSave}
          className="pt-4 border-t border-zinc-200 flex gap-2"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New folder name..."
            aria-label="New collection folder name"
            maxLength={80}
            className="flex-1 min-w-0 h-10 px-3 text-base text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            disabled={creating}
            className="h-10 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
            <span>{creating ? 'Creating...' : 'Create & Save'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
