/**
 * Penyimpanan progres Mode Edit Manual di browser (IndexedDB sebagai ArrayBuffer agar stabil
 * di semua browser/WebView untuk foto/cutout/logo/QR + localStorage sebagai cadangan sinkron).
 */
import { Brand, Slide } from './types';
import { SerializedSlide, deserializeSlides, hydrateSlideImages, serializeSlides } from './slideSerializer';

export interface EditorProgressPayload {
  slides: Slide[];
  brand: Brand;
  cur: number;
  articleText: string;
  igHandle: string;
  currentProjectId: string | null;
  currentProjectTitle: string;
  updatedAt: number;
}

interface StoredMediaBuffer {
  data: ArrayBuffer;
  type: string;
}

interface SlideMediaBuffers {
  img: StoredMediaBuffer | null;
  img2: StoredMediaBuffer | null;
  img3: StoredMediaBuffer | null;
  origImg: StoredMediaBuffer | null;
  badgeImg: StoredMediaBuffer | null;
  qr: StoredMediaBuffer | null;
}

interface StoredProgressRecord {
  slides: SerializedSlide[];
  slideMedia: SlideMediaBuffers[];
  brandShow: boolean;
  brandLogo: StoredMediaBuffer | null;
  cur: number;
  articleText: string;
  igHandle: string;
  currentProjectId: string | null;
  currentProjectTitle: string;
  updatedAt: number;
}

interface LocalFallbackDraft {
  slides: SerializedSlide[];
  brandShow: boolean;
  cur: number;
  articleText: string;
  igHandle: string;
  currentProjectId: string | null;
  currentProjectTitle: string;
  updatedAt: number;
}

const LOCAL_DRAFT_KEY = 'articall_local_draft_v1';
const DB_NAME = 'articall_editor_db';
const DB_VERSION = 1;
const STORE_NAME = 'progress';
const RECORD_KEY = 'manual_editor_v1';

async function imageToStoredMedia(im: HTMLImageElement | null): Promise<StoredMediaBuffer | null> {
  if (typeof window === 'undefined' || !im || !im.src) return null;
  if (/^https?:\/\//i.test(im.src)) {
    // URL publik Supabase Storage sudah disimpan di field *Url & di-hydrate saat muat
    return null;
  }

  try {
    const res = await fetch(im.src);
    if (res.ok) {
      const blob = await res.blob();
      if (blob.size > 0) {
        return { data: await blob.arrayBuffer(), type: blob.type || 'image/png' };
      }
    }
  } catch {
    // Lanjut ke fallback canvas di bawah
  }

  try {
    const w = im.naturalWidth || im.width;
    const h = im.naturalHeight || im.height;
    if (!w || !h) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(im, 0, 0, w, h);
    const blob = await new Promise<Blob | null>(resolve => {
      canvas.toBlob(b => resolve(b), 'image/png');
    });
    if (!blob) return null;
    return { data: await blob.arrayBuffer(), type: 'image/png' };
  } catch {
    return null;
  }
}

function storedMediaToImage(media: StoredMediaBuffer | Blob | null | undefined): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || !media) return Promise.resolve(null);
  const blob =
    media instanceof Blob
      ? media
      : media.data
        ? new Blob([media.data], { type: media.type || 'image/png' })
        : null;
  if (!blob) return Promise.resolve(null);

  return new Promise(resolve => {
    const url = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    im.src = url;
  });
}

function openProgressDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise(resolve => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Simpan cepat secara sinkron ke localStorage (aman untuk pagehide / visibilitychange). */
export function saveEditorProgressSync(payload: EditorProgressPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const draft: LocalFallbackDraft = {
      slides: serializeSlides(payload.slides),
      brandShow: payload.brand.show,
      cur: payload.cur,
      articleText: payload.articleText,
      igHandle: payload.igHandle,
      currentProjectId: payload.currentProjectId,
      currentProjectTitle: payload.currentProjectTitle,
      updatedAt: payload.updatedAt,
    };
    window.localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Abaikan bila localStorage penuh atau diblokir
  }
}

/** Simpan progres lengkap ke localStorage (sinkron) dan IndexedDB (termasuk foto, cutout, logo, QR). */
export async function saveEditorProgress(payload: EditorProgressPayload): Promise<void> {
  if (typeof window === 'undefined') return;
  saveEditorProgressSync(payload);

  const db = await openProgressDb();
  if (!db) return;

  try {
    const [brandLogo, slideMedia] = await Promise.all([
      imageToStoredMedia(payload.brand.logo),
      Promise.all(
        payload.slides.map(async sl => ({
          img: await imageToStoredMedia(sl.img),
          img2: await imageToStoredMedia(sl.img2),
          img3: await imageToStoredMedia(sl.img3),
          origImg: await imageToStoredMedia(sl.origImg),
          badgeImg: await imageToStoredMedia(sl.badgeImg),
          qr: await imageToStoredMedia(sl.qr),
        })),
      ),
    ]);

    const record: StoredProgressRecord = {
      slides: serializeSlides(payload.slides),
      slideMedia,
      brandShow: payload.brand.show,
      brandLogo,
      cur: payload.cur,
      articleText: payload.articleText,
      igHandle: payload.igHandle,
      currentProjectId: payload.currentProjectId,
      currentProjectTitle: payload.currentProjectTitle,
      updatedAt: payload.updatedAt,
    };

    await new Promise<void>(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  } finally {
    db.close();
  }
}

/** Muat progres terakhir Mode Edit Manual (prioritas IndexedDB, fallback localStorage, plus hidrasi URL cloud). */
export async function loadEditorProgress(): Promise<EditorProgressPayload | null> {
  if (typeof window === 'undefined') return null;

  const db = await openProgressDb();
  if (db) {
    try {
      const record = await new Promise<StoredProgressRecord | null>(resolve => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
          req.onsuccess = () => resolve((req.result as StoredProgressRecord | undefined) ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });

      if (record && Array.isArray(record.slides) && record.slides.length > 0) {
        const baseSlides = deserializeSlides(record.slides);
        const [brandLogo, slidesWithMedia] = await Promise.all([
          storedMediaToImage(record.brandLogo),
          Promise.all(
            baseSlides.map(async (sl, idx) => {
              const media = record.slideMedia?.[idx];
              if (!media) return sl;
              const [img, img2, img3, origImg, badgeImg, qr] = await Promise.all([
                storedMediaToImage(media.img),
                storedMediaToImage(media.img2),
                storedMediaToImage(media.img3),
                storedMediaToImage(media.origImg),
                storedMediaToImage(media.badgeImg),
                storedMediaToImage(media.qr),
              ]);
              return { ...sl, img, img2, img3, origImg, badgeImg, qr };
            }),
          ),
        ]);

        const hydrated = await hydrateSlideImages(slidesWithMedia);
        const safeCur = Math.max(0, Math.min(hydrated.length - 1, Number(record.cur) || 0));
        return {
          slides: hydrated,
          brand: { show: typeof record.brandShow === 'boolean' ? record.brandShow : true, logo: brandLogo },
          cur: safeCur,
          articleText: typeof record.articleText === 'string' ? record.articleText : '',
          igHandle: typeof record.igHandle === 'string' && record.igHandle ? record.igHandle : '@akunmedia',
          currentProjectId: typeof record.currentProjectId === 'string' ? record.currentProjectId : null,
          currentProjectTitle: typeof record.currentProjectTitle === 'string' ? record.currentProjectTitle : '',
          updatedAt: typeof record.updatedAt === 'number' ? record.updatedAt : Date.now(),
        };
      }
    } catch {
      // Lanjut ke fallback localStorage
    } finally {
      db.close();
    }
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalFallbackDraft> & { title?: string };
    if (!Array.isArray(parsed?.slides) || parsed.slides.length === 0) return null;
    const slides = await hydrateSlideImages(deserializeSlides(parsed.slides));
    const safeCur = Math.max(0, Math.min(slides.length - 1, Number(parsed.cur) || 0));
    return {
      slides,
      brand: { show: typeof parsed.brandShow === 'boolean' ? parsed.brandShow : true, logo: null },
      cur: safeCur,
      articleText: typeof parsed.articleText === 'string' ? parsed.articleText : '',
      igHandle: typeof parsed.igHandle === 'string' && parsed.igHandle ? parsed.igHandle : '@akunmedia',
      currentProjectId: typeof parsed.currentProjectId === 'string' ? parsed.currentProjectId : null,
      currentProjectTitle:
        typeof parsed.currentProjectTitle === 'string'
          ? parsed.currentProjectTitle
          : typeof parsed.title === 'string'
            ? parsed.title
            : '',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

/** Hapus progres Mode Edit Manual dari IndexedDB dan localStorage. */
export async function clearEditorProgress(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_DRAFT_KEY);
  } catch {
    // Abaikan
  }

  const db = await openProgressDb();
  if (!db) return;
  try {
    await new Promise<void>(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  } finally {
    db.close();
  }
}
