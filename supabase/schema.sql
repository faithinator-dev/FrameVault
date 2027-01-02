-- ============================================================================
-- FrameVault — Complete Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================================
-- Run this script in the Supabase SQL Editor (or via Supabase CLI migrations).

-- Enable UUID generation if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. collections: User-owned curation folders
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_collections_user_id
  ON public.collections (user_id, created_at DESC);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own collections" ON public.collections;
CREATE POLICY "Users can view own collections"
  ON public.collections
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own collections" ON public.collections;
CREATE POLICY "Users can create own collections"
  ON public.collections
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own collections" ON public.collections;
CREATE POLICY "Users can update own collections"
  ON public.collections
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own collections" ON public.collections;
CREATE POLICY "Users can delete own collections"
  ON public.collections
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 2. saved_items: Photos & video clips saved into user collections
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  pixabay_id text NOT NULL,
  title_tags text,
  preview_url text NOT NULL,
  download_url text NOT NULL,
  duration integer,
  author_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_saved_items_unique_per_collection
  ON public.saved_items (user_id, collection_id, media_type, pixabay_id);

CREATE INDEX IF NOT EXISTS idx_saved_items_collection_id
  ON public.saved_items (collection_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_items_user_id
  ON public.saved_items (user_id);

ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own saved items" ON public.saved_items;
CREATE POLICY "Users can view own saved items"
  ON public.saved_items
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own saved items" ON public.saved_items;
CREATE POLICY "Users can insert own saved items"
  ON public.saved_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.collections c
      WHERE c.id = collection_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own saved items" ON public.saved_items;
CREATE POLICY "Users can update own saved items"
  ON public.saved_items
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.collections c
      WHERE c.id = collection_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own saved items" ON public.saved_items;
CREATE POLICY "Users can delete own saved items"
  ON public.saved_items
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. search_cache: 24-hour Pixabay API cache (service_role access only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.search_cache (
  cache_key text PRIMARY KEY,
  response_data jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_search_cache_expires_at
  ON public.search_cache (expires_at);

ALTER TABLE public.search_cache ENABLE ROW LEVEL SECURITY;

-- Restrict search_cache solely to backend service_role (no anon/authenticated policies)
DROP POLICY IF EXISTS "Service role full access to search_cache" ON public.search_cache;
CREATE POLICY "Service role full access to search_cache"
  ON public.search_cache
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
