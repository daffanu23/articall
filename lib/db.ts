import { getSupabaseClient } from './supabase/client';
import { Slide } from './types';
import { MEDIA_SLOTS, deserializeSlides, serializeSlides } from './slideSerializer';
import { BlogCategory, BlogPost, formatIndonesianDate } from './blogStore';

export type UserRole = 'user' | 'admin';
export type UserPlan = 'free' | 'pro';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  ig_handle: string;
  role: UserRole;
  plan: UserPlan;
  avatar_color: string;
  created_at: string;
  updated_at: string;
}

export interface SavedProject {
  id: string;
  user_id: string;
  title: string;
  article_text: string;
  ig_handle: string;
  slides: Slide[];
  slide_count: number;
  cover_palette: string;
  created_at: string;
  updated_at: string;
}

export type GenerationStatus = 'success' | 'failed' | 'cancelled';

export interface GenerationLogEntry {
  id: string;
  user_id: string;
  mode: 'verbatim' | 'ai' | 'fallback';
  model_used: string;
  slide_count: number;
  duration_ms: number;
  status: GenerationStatus;
  created_at: string;
}

function mustClient() {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Koneksi Supabase belum dikonfigurasi.');
  return sb;
}

/* ==================== PROFIL & ROLE ==================== */

export async function fetchMyProfile(userId: string): Promise<UserProfile | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as UserProfile | null) ?? null;
}

export async function updateMyProfile(
  userId: string,
  patch: Partial<Pick<UserProfile, 'full_name' | 'ig_handle' | 'avatar_color'>>,
): Promise<UserProfile> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as UserProfile;
}

export async function fetchAllProfilesAdmin(): Promise<UserProfile[]> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as UserProfile[]) ?? [];
}

export async function updateUserRolePlanAdmin(
  targetUserId: string,
  patch: Partial<Pick<UserProfile, 'role' | 'plan'>>,
): Promise<UserProfile> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('profiles')
    .update(patch)
    .eq('id', targetUserId)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as UserProfile;
}

/* ==================== PROYEK CAROUSEL ==================== */

interface ProjectRow {
  id: string;
  user_id: string;
  title: string;
  article_text: string;
  ig_handle: string;
  slides_json: unknown;
  slide_count: number;
  cover_palette: string;
  created_at: string;
  updated_at: string;
}

function mapProjectRow(row: ProjectRow): SavedProject {
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    article_text: row.article_text,
    ig_handle: row.ig_handle,
    slides: deserializeSlides(row.slides_json),
    slide_count: row.slide_count,
    cover_palette: row.cover_palette,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function fetchMyProjects(userId: string): Promise<SavedProject[]> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data as ProjectRow[]) ?? []).map(mapProjectRow);
}

const PROJECT_MEDIA_BUCKET = 'project-media';
const MAX_UPLOAD_DIM = 1400;

async function imageElementToUploadBlob(
  im: HTMLImageElement,
  preferPng: boolean,
): Promise<{ blob: Blob; ext: string; contentType: string } | null> {
  if (typeof window === 'undefined') return null;
  const w = im.naturalWidth || im.width;
  const h = im.naturalHeight || im.height;
  if (!w || !h) return null;

  const scale = Math.min(1, MAX_UPLOAD_DIM / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(im, 0, 0, tw, th);

  const contentType = preferPng ? 'image/png' : 'image/jpeg';
  const ext = preferPng ? 'png' : 'jpg';
  const quality = preferPng ? undefined : 0.86;

  const blob = await new Promise<Blob | null>(resolve => {
    canvas.toBlob(b => resolve(b), contentType, quality);
  });
  return blob ? { blob, ext, contentType } : null;
}

async function uploadSlideMedia(userId: string, slides: Slide[]): Promise<Slide[]> {
  if (typeof window === 'undefined') return slides;
  const sb = getSupabaseClient();
  if (!sb) return slides;

  return Promise.all(
    slides.map(async sl => {
      const next: Slide = { ...sl };
      for (const [imgKey, urlKey] of MEDIA_SLOTS) {
        const im = sl[imgKey];
        if (!im || sl[urlKey]) continue;
        try {
          const preferPng = Boolean(sl.isCutout || imgKey === 'badgeImg' || imgKey === 'qr');
          const encoded = await imageElementToUploadBlob(im, preferPng);
          if (!encoded) continue;
          const filePath = `${userId}/${sl.id}_${imgKey}_${Date.now()}.${encoded.ext}`;
          const { error: upErr } = await sb.storage
            .from(PROJECT_MEDIA_BUCKET)
            .upload(filePath, encoded.blob, { upsert: true, contentType: encoded.contentType });
          if (upErr) continue;
          const { data: pub } = sb.storage.from(PROJECT_MEDIA_BUCKET).getPublicUrl(filePath);
          if (pub?.publicUrl) {
            next[urlKey] = pub.publicUrl;
          }
        } catch {
          // Jangan gagalkan simpan teks/layout bila upload gambar sementara gagal
        }
      }
      return next;
    }),
  );
}

export async function saveProject(input: {
  id?: string | null;
  userId: string;
  title: string;
  articleText: string;
  igHandle: string;
  slides: Slide[];
}): Promise<SavedProject> {
  const sb = mustClient();
  const slidesWithUrls = await uploadSlideMedia(input.userId, input.slides);
  const serialized = serializeSlides(slidesWithUrls);
  const coverPalette = slidesWithUrls[0]?.palette || 'midnight';
  const payload = {
    user_id: input.userId,
    title: input.title.trim() || 'Carousel Tanpa Judul',
    article_text: input.articleText,
    ig_handle: input.igHandle || '@akunmedia',
    slides_json: serialized,
    slide_count: slidesWithUrls.length,
    cover_palette: coverPalette,
  };

  if (input.id) {
    const { data, error } = await sb
      .from('projects')
      .update(payload)
      .eq('id', input.id)
      .eq('user_id', input.userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapProjectRow(data as ProjectRow);
  }

  const { data, error } = await sb
    .from('projects')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return mapProjectRow(data as ProjectRow);
}

export async function deleteProject(projectId: string): Promise<void> {
  const sb = mustClient();
  const { error } = await sb.from('projects').delete().eq('id', projectId);
  if (error) throw new Error(error.message);
}

/* ==================== BLOG & UPDATE ==================== */

interface BlogRow {
  id: string;
  author_id: string | null;
  title: string;
  category: BlogCategory;
  author_name: string;
  read_time: string;
  summary: string;
  paragraphs: unknown;
  published: boolean;
  created_at: string;
}

function mapBlogRow(row: BlogRow): BlogPost {
  const paragraphs = Array.isArray(row.paragraphs)
    ? row.paragraphs.map(p => String(p))
    : [];
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    date: formatIndonesianDate(new Date(row.created_at)),
    author: row.author_name,
    readTime: row.read_time,
    summary: row.summary,
    paragraphs,
    isCustom: true,
  };
}

export async function fetchBlogPostsDb(): Promise<BlogPost[]> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('blog_posts')
    .select('id, author_id, title, category, author_name, read_time, summary, paragraphs, published, created_at')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data as BlogRow[]) ?? []).map(mapBlogRow);
}

export async function createBlogPostDb(input: {
  authorId: string;
  title: string;
  category: BlogCategory;
  authorName: string;
  readTime: string;
  summary: string;
  paragraphs: string[];
}): Promise<BlogPost> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('blog_posts')
    .insert({
      author_id: input.authorId,
      title: input.title,
      category: input.category,
      author_name: input.authorName,
      read_time: input.readTime,
      summary: input.summary,
      paragraphs: input.paragraphs,
      published: true,
    })
    .select('id, author_id, title, category, author_name, read_time, summary, paragraphs, published, created_at')
    .single();
  if (error) throw new Error(error.message);
  return mapBlogRow(data as BlogRow);
}

export async function deleteBlogPostDb(postId: string): Promise<void> {
  const sb = mustClient();
  const { error } = await sb.from('blog_posts').delete().eq('id', postId);
  if (error) throw new Error(error.message);
}

/* ==================== LOG GENERASI ==================== */

export async function logGenerationDb(input: {
  userId: string;
  mode: 'verbatim' | 'ai' | 'fallback';
  modelUsed: string;
  slideCount: number;
  durationMs: number;
  status?: GenerationStatus;
}): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.from('generation_logs').insert({
      user_id: input.userId,
      mode: input.mode,
      model_used: input.modelUsed,
      slide_count: input.slideCount,
      duration_ms: Math.round(input.durationMs),
      status: input.status ?? 'success',
    });
  } catch {
    // Logging bersifat best-effort, jangan ganggu alur utama editor
  }
}

export async function fetchMyGenerationLogs(userId: string): Promise<GenerationLogEntry[]> {
  const sb = mustClient();
  const { data, error } = await sb
    .from('generation_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(12);
  if (error) throw new Error(error.message);
  return (data as GenerationLogEntry[]) ?? [];
}

export async function fetchMyGenerationCount(userId: string): Promise<number> {
  const sb = getSupabaseClient();
  if (!sb) return 0;
  const { count, error } = await sb
    .from('generation_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'success');
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function resetUserQuotaAdmin(targetUserId: string): Promise<void> {
  const sb = mustClient();
  const { error } = await sb
    .from('generation_logs')
    .delete()
    .eq('user_id', targetUserId);
  if (error) throw new Error(error.message);
}
