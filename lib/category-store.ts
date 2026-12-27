import { CATEGORIES, type CategoryInfo } from './videos.ts';
import {
  formatSupabaseErrorMessage,
  getSupabaseAdmin,
  isMissingTableError,
  isSupabaseConfigured,
} from './supabase-admin.ts';
import { mirrorExternalThumbnailIfNeeded } from './thumbnail-mirror.ts';
import { toSlug } from './video-validation.ts';
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from './category-validation.ts';

const globalCatStore = globalThis as typeof globalThis & {
  __vidnestLocalCategories?: CategoryInfo[];
};

interface SupabaseCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  thumbnail_url: string;
  sort_order: number;
}

const DEFAULT_THUMBNAIL = '/images/travel-coast.jpg';

function rowToCategory(row: SupabaseCategoryRow): CategoryInfo {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? '',
    thumbnail: row.thumbnail_url || DEFAULT_THUMBNAIL,
    count: 0,
  };
}

function getLocalCategories(): CategoryInfo[] {
  if (!globalCatStore.__vidnestLocalCategories) {
    globalCatStore.__vidnestLocalCategories = CATEGORIES.map((c) => ({
      ...c,
      id: c.slug,
    }));
  }
  return globalCatStore.__vidnestLocalCategories;
}

export async function isCategoriesTableReady(): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return true;
  const { error } = await supabase
    .from('categories')
    .select('id', { head: true, count: 'exact' });
  return !error;
}

export async function listCategories(): Promise<{
  categories: CategoryInfo[];
  tableReady: boolean;
}> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, slug, description, thumbnail_url, sort_order')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        return {
          categories: CATEGORIES.map((c) => ({ ...c, id: c.slug })),
          tableReady: false,
        };
      }
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to load categories from Supabase.'),
        { cause: error }
      );
    }

    return {
      categories: (data as SupabaseCategoryRow[]).map(rowToCategory),
      tableReady: true,
    };
  }

  return {
    categories: getLocalCategories(),
    tableReady: true,
  };
}

export async function getCategoryBySlugFromStore(
  slug: string
): Promise<CategoryInfo | null> {
  const { categories } = await listCategories();
  return categories.find((c) => c.slug === slug) ?? null;
}

export async function createCategory(
  input: CreateCategoryInput
): Promise<CategoryInfo> {
  const name = input.name.trim();
  const slug = toSlug(input.slug || name);
  if (!slug) {
    throw new Error('Category name must produce a valid URL slug.');
  }

  const rawThumb = input.thumbnail?.trim() || DEFAULT_THUMBNAIL;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const resolvedThumb = await mirrorExternalThumbnailIfNeeded(rawThumb);
    const { data, error } = await supabase
      .from('categories')
      .insert({
        name,
        slug,
        description: input.description ?? '',
        thumbnail_url: resolvedThumb,
        sort_order: input.sortOrder ?? 100,
      })
      .select('id, name, slug, description, thumbnail_url, sort_order')
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new Error(
          'The "categories" table is missing in Supabase. Copy and run the latest schema.sql in Supabase Dashboard → SQL Editor.'
        );
      }
      if (error.code === '23505') {
        throw new Error('A category with this name or slug already exists.');
      }
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to create category in Supabase.'),
        { cause: error }
      );
    }

    return rowToCategory(data as SupabaseCategoryRow);
  }

  if (!isSupabaseConfigured()) {
    const local = getLocalCategories();
    if (local.some((c) => c.slug === slug || c.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('A category with this name or slug already exists.');
    }
    const created: CategoryInfo = {
      id: `cat-${globalThis.crypto.randomUUID().slice(0, 8)}`,
      name,
      slug,
      description: input.description ?? '',
      thumbnail: rawThumb,
      count: 0,
    };
    globalCatStore.__vidnestLocalCategories = [...local, created];
    return created;
  }

  throw new Error('Supabase client is unavailable.');
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput
): Promise<CategoryInfo | null> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data: existing, error: fetchError } = await supabase
      .from('categories')
      .select('id, name, slug, description, thumbnail_url, sort_order')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) {
      if (isMissingTableError(fetchError)) {
        throw new Error(
          'The "categories" table is missing in Supabase. Copy and run the latest schema.sql in Supabase Dashboard → SQL Editor.'
        );
      }
      throw new Error(
        formatSupabaseErrorMessage(fetchError, 'Failed to load category from Supabase.'),
        { cause: fetchError }
      );
    }

    if (!existing) return null;
    const prev = existing as SupabaseCategoryRow;

    const patch: Record<string, unknown> = {};
    const nextName = input.name !== undefined ? input.name.trim() : prev.name;
    const nextSlug =
      input.slug !== undefined
        ? toSlug(input.slug)
        : input.name !== undefined
          ? toSlug(nextName)
          : prev.slug;

    if (!nextSlug) {
      throw new Error('Category name must produce a valid URL slug.');
    }

    if (input.name !== undefined) patch.name = nextName;
    if (input.name !== undefined || input.slug !== undefined) patch.slug = nextSlug;
    if (input.description !== undefined) patch.description = input.description;
    if (input.thumbnail !== undefined) {
      const thumb = input.thumbnail.trim() || DEFAULT_THUMBNAIL;
      patch.thumbnail_url = await mirrorExternalThumbnailIfNeeded(thumb);
    }
    if (input.sortOrder !== undefined) patch.sort_order = input.sortOrder;

    const { data, error } = await supabase
      .from('categories')
      .update(patch)
      .eq('id', id)
      .select('id, name, slug, description, thumbnail_url, sort_order')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        throw new Error('Another category already uses this name or slug.');
      }
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to update category in Supabase.'),
        { cause: error }
      );
    }

    // Keep existing videos aligned if category name or slug changed
    if (nextName !== prev.name || nextSlug !== prev.slug) {
      await supabase
        .from('videos')
        .update({ category: nextName, category_slug: nextSlug })
        .eq('category_slug', prev.slug);
    }

    return data ? rowToCategory(data as SupabaseCategoryRow) : null;
  }

  const local = getLocalCategories();
  const idx = local.findIndex((c) => c.id === id || c.slug === id);
  if (idx === -1) return null;

  const existing = local[idx];
  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  const nextSlug =
    input.slug !== undefined
      ? toSlug(input.slug)
      : input.name !== undefined
        ? toSlug(nextName)
        : existing.slug;

  if (!nextSlug) {
    throw new Error('Category name must produce a valid URL slug.');
  }

  if (local.some((c, i) => i !== idx && c.slug === nextSlug)) {
    throw new Error('Another category already uses this name or slug.');
  }

  const updated: CategoryInfo = {
    ...existing,
    name: nextName,
    slug: nextSlug,
    description: input.description ?? existing.description,
    thumbnail:
      input.thumbnail !== undefined
        ? input.thumbnail.trim() || DEFAULT_THUMBNAIL
        : existing.thumbnail,
  };

  const nextList = [...local];
  nextList[idx] = updated;
  globalCatStore.__vidnestLocalCategories = nextList;
  return updated;
}

export async function deleteCategory(id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      if (isMissingTableError(error)) {
        throw new Error(
          'The "categories" table is missing in Supabase. Copy and run the latest schema.sql in Supabase Dashboard → SQL Editor.'
        );
      }
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to delete category from Supabase.'),
        { cause: error }
      );
    }
    return true;
  }

  const local = getLocalCategories();
  const next = local.filter((c) => c.id !== id && c.slug !== id);
  if (next.length === local.length) return false;
  globalCatStore.__vidnestLocalCategories = next;
  return true;
}
