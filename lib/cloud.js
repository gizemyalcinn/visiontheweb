/* visiontheweb hesapları: Google ile giriş, buluttaki taslaklar ve özel fotoğraf deposu (Supabase).
   Güvenlik veritabanında zorunlu: her kullanıcı yalnızca kendi satırlarını ve kendi klasöründeki
   dosyaları görebilir (bkz. supabase/schema.sql). Buradaki denetimler ikinci bir kat.
   Ayar yoksa (adres ve anahtar boşsa) hesap özelliği tamamen kapalıdır ve site eskisi gibi çalışır. */

// İkisi de herkese açık olmak üzere tasarlanmış değerlerdir (yetki veritabanı kurallarında).
// Gizli "service_role" anahtarı ASLA buraya ya da sitenin herhangi bir yerine konmaz.
// Yayındaki değerler lib/cloud-config.js içinde; yerel denemede .env.local ile değiştirilebilir.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './cloud-config';
export const CLOUD_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL;
export const CLOUD_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_PUBLISHABLE_KEY;
export const cloudEnabled = /^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/.test(CLOUD_URL) && CLOUD_KEY.length > 20;

const BUCKET = 'photos';
const IMG_RE = /^data:image\/(png|jpeg|webp|gif);base64,/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let sbP = null;
function client() {
  if (!cloudEnabled) return Promise.reject(new Error('cloud off'));
  return sbP || (sbP = import('@supabase/supabase-js').then(({ createClient }) => createClient(CLOUD_URL, CLOUD_KEY, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'vtw-auth' },
  })));
}

const fail = (error) => { if (error) throw error; };
const toUser = (u) => (u ? { id: u.id, email: u.email || '', name: (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || '' } : null);

/** Oturumu hazırlar; Google'dan dönüldüyse adresteki tek kullanımlık kodu oturuma çevirir ve adresi temizler. */
export async function initAuth(onChange) {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  // ?code=… adreste kalmasın (geçmişte, paylaşılan linkte ya da ekran görüntüsünde görünmesin)
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('code') || u.searchParams.has('error') || u.searchParams.has('error_description')) {
      ['code', 'error', 'error_code', 'error_description', 'state'].forEach((k) => u.searchParams.delete(k));
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    }
  } catch (e) { /* */ }
  sb.auth.onAuthStateChange((ev, session) => { setTimeout(() => onChange(toUser(session && session.user), ev), 0); });
  return toUser(data.session && data.session.user);
}

/** Google'a yönlendirir. Dönüş adresi yalnızca bu sitenin aynı dil sayfası olabilir. */
export async function signInWithGoogle() {
  const sb = await client();
  const back = location.origin + (location.pathname.startsWith('/en') ? '/en/' : '/tr/');
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back, queryParams: { prompt: 'select_account' } } });
  fail(error);
}

export async function signOut() {
  const sb = await client();
  await sb.auth.signOut({ scope: 'local' });
}

async function me(sb) {
  const { data } = await sb.auth.getSession();
  const id = data.session && data.session.user && data.session.user.id;
  if (!id || !UUID_RE.test(id)) throw new Error('not signed in');
  return id;
}

/* ---------------- taslaklar ---------------- */
export async function listDrafts() {
  const sb = await client();
  const { data, error } = await sb.from('drafts').select('id,name,thumb,updated_at').order('updated_at', { ascending: false }).limit(50);
  fail(error);
  return (data || []).filter((d) => UUID_RE.test(d.id)).map((d) => ({
    id: d.id,
    name: String(d.name || '').slice(0, 60),
    thumb: typeof d.thumb === 'string' && d.thumb.startsWith('data:image/jpeg;base64,') ? d.thumb : '',
    updated: d.updated_at,
  }));
}

export async function getDraft(id) {
  if (!UUID_RE.test(id)) throw new Error('bad id');
  const sb = await client();
  const { data, error } = await sb.from('drafts').select('id,name,doc,updated_at').eq('id', id).maybeSingle();
  fail(error);
  return data;
}

export async function createDraft(name, doc, thumb) {
  const sb = await client();
  const { data, error } = await sb.from('drafts').insert({ name: String(name).slice(0, 60), doc, thumb }).select('id,updated_at').single();
  fail(error);
  return data;
}

export async function updateDraft(id, fields) {
  if (!UUID_RE.test(id)) throw new Error('bad id');
  const sb = await client();
  const patch = {};
  if ('name' in fields) patch.name = String(fields.name).slice(0, 60);
  if ('doc' in fields) patch.doc = fields.doc;
  if ('thumb' in fields) patch.thumb = fields.thumb;
  const { data, error } = await sb.from('drafts').update(patch).eq('id', id).select('id,updated_at').maybeSingle();
  fail(error);
  return data; // null: taslak artık yok (başka cihazda silinmiş)
}

export async function deleteDraft(id) {
  if (!UUID_RE.test(id)) throw new Error('bad id');
  const sb = await client();
  const { error } = await sb.from('drafts').delete().eq('id', id);
  fail(error);
  await collectGarbage().catch(() => {});
}

/* ---------------- fotoğraflar ---------------- */
async function listMyFiles(sb, uid) {
  const names = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    const { data, error } = await sb.storage.from(BUCKET).list(uid, { limit: 1000, offset });
    fail(error);
    (data || []).forEach((f) => { if (f && f.name && ID_RE.test(f.name)) names.push(f.name); });
    if (!data || data.length < 1000) break;
  }
  return names;
}

/** Buluttaki fotoğraf kimliklerini döndürür (yükleme yapmadan önce neyin zaten orada olduğunu bilmek için). */
export async function listPhotos() {
  const sb = await client();
  return new Set(await listMyFiles(sb, await me(sb)));
}

export async function uploadPhoto(assetId, dataURL) {
  if (!ID_RE.test(assetId) || typeof dataURL !== 'string' || !IMG_RE.test(dataURL)) throw new Error('bad photo');
  const sb = await client();
  const uid = await me(sb);
  const blob = await (await fetch(dataURL)).blob();
  const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${assetId}`, blob, { contentType: blob.type, upsert: true, cacheControl: '31536000' });
  fail(error);
}

export async function downloadPhoto(assetId) {
  if (!ID_RE.test(assetId)) return null;
  const sb = await client();
  const uid = await me(sb);
  const { data, error } = await sb.storage.from(BUCKET).download(`${uid}/${assetId}`);
  if (error || !data) return null;
  if (!/^image\/(png|jpeg|webp|gif)$/.test(data.type) || data.size > 8388608) return null;
  const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(data); });
  return typeof url === 'string' && IMG_RE.test(url) ? url : null;
}

/** Hiçbir taslağın kullanmadığı fotoğrafları buluttan siler. */
export async function collectGarbage() {
  const sb = await client();
  const uid = await me(sb);
  const { data, error } = await sb.from('drafts').select('doc').limit(50);
  fail(error);
  const used = new Set();
  (data || []).forEach((d) => {
    const doc = d && d.doc; if (!doc || typeof doc !== 'object') return;
    (Array.isArray(doc.items) ? doc.items : []).forEach((i) => { if (i && typeof i.asset === 'string') used.add(i.asset); });
    [doc.library, doc.stickers].forEach((a) => (Array.isArray(a) ? a : []).forEach((x) => { if (typeof x === 'string') used.add(x); }));
  });
  const drop = (await listMyFiles(sb, uid)).filter((n) => !used.has(n)).map((n) => `${uid}/${n}`);
  for (let i = 0; i < drop.length; i += 100) { const { error: e } = await sb.storage.from(BUCKET).remove(drop.slice(i, i + 100)); fail(e); }
}

/** Hesabı ve buluttaki her şeyi kalıcı olarak siler. */
export async function deleteAccount() {
  const sb = await client();
  const uid = await me(sb);
  const files = (await listMyFiles(sb, uid)).map((n) => `${uid}/${n}`);
  for (let i = 0; i < files.length; i += 100) { const { error } = await sb.storage.from(BUCKET).remove(files.slice(i, i + 100)); fail(error); }
  const { error } = await sb.rpc('delete_my_account');
  fail(error);
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  try { localStorage.removeItem('vtw-auth'); localStorage.removeItem('vtw-draft'); } catch (e) { /* */ }
}
