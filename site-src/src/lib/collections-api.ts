// "My Components" collections, stored in Supabase (tables ctm_collections and
// ctm_collection_items, protected by RLS: each user sees only their own rows).
// The `token` argument is kept so the original components work unchanged.
import type { Collection, CollectionItem } from './types';
import { sb } from './ctm-supabase';

const COLS = 'id,user_id,name,position,is_public,share_slug,created_at,updated_at,collection_items:ctm_collection_items(id,collection_id,component_type,component_path,component_name,component_category,added_at)';

function fail(error: { message?: string } | null): never {
  throw new Error(error?.message ?? 'Request failed');
}

function shape(row: any): Collection {
  return { ...row, clerk_user_id: row.user_id, collection_items: row.collection_items ?? [] };
}

export const collectionsApi = {
  async list(_token: string): Promise<Collection[]> {
    const { data, error } = await sb().from('ctm_collections').select(COLS).order('position').order('created_at');
    if (error) fail(error);
    return (data ?? []).map(shape);
  },

  async create(_token: string, name: string): Promise<Collection> {
    const { data, error } = await sb().from('ctm_collections').insert({ name }).select(COLS).single();
    if (error) fail(error);
    return shape(data);
  },

  async rename(_token: string, id: string, name: string): Promise<Collection> {
    const { data, error } = await sb().from('ctm_collections')
      .update({ name, updated_at: new Date().toISOString() }).eq('id', id).select(COLS).single();
    if (error) fail(error);
    return shape(data);
  },

  async delete(_token: string, id: string): Promise<void> {
    const { error } = await sb().from('ctm_collections').delete().eq('id', id);
    if (error) fail(error);
  },

  async addItem(
    _token: string,
    collectionId: string,
    component: { type: string; path: string; name: string; category?: string },
  ): Promise<CollectionItem> {
    const { data, error } = await sb().from('ctm_collection_items').insert({
      collection_id: collectionId,
      component_type: component.type,
      component_path: component.path,
      component_name: component.name,
      component_category: component.category ?? null,
    }).select('id,collection_id,component_type,component_path,component_name,component_category,added_at').single();
    if (error) fail(error);
    return data as CollectionItem;
  },

  async removeItem(_token: string, itemId: string, _collectionId: string): Promise<void> {
    const { error } = await sb().from('ctm_collection_items').delete().eq('id', itemId);
    if (error) fail(error);
  },

  async moveItem(_token: string, itemId: string, _from: string, toCollectionId: string): Promise<CollectionItem> {
    const { data, error } = await sb().from('ctm_collection_items')
      .update({ collection_id: toCollectionId }).eq('id', itemId)
      .select('id,collection_id,component_type,component_path,component_name,component_category,added_at').single();
    if (error) fail(error);
    return data as CollectionItem;
  },

  /** Turns public sharing on and returns the share slug. */
  async share(collectionId: string): Promise<{ share_slug: string; is_public: boolean }> {
    const slug = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const { data: cur } = await sb().from('ctm_collections').select('share_slug').eq('id', collectionId).single();
    const { data, error } = await sb().from('ctm_collections')
      .update({ is_public: true, share_slug: cur?.share_slug ?? slug }).eq('id', collectionId)
      .select('share_slug,is_public').single();
    if (error) fail(error);
    return data as { share_slug: string; is_public: boolean };
  },

  /** A shared collection, readable by anyone with the link. */
  async getShared(slug: string): Promise<Collection | null> {
    const { data, error } = await sb().from('ctm_collections').select(COLS)
      .eq('share_slug', slug).eq('is_public', true).maybeSingle();
    if (error || !data) return null;
    return shape(data);
  },
};
