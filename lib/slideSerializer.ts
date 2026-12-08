import { BUILTIN_FONTS, PageType, Slide, SlideTypeFields, newSlide } from './types';

export type SerializedSlide = Omit<Slide, 'img' | 'img2' | 'img3' | 'origImg' | 'badgeImg' | 'qr'>;

export function serializeSlides(slides: Slide[]): SerializedSlide[] {
  return slides.map(s => {
    const {
      img: _img,
      img2: _img2,
      img3: _img3,
      origImg: _origImg,
      badgeImg: _badgeImg,
      qr: _qr,
      ...rest
    } = s;
    return {
      ...rest,
      credits: rest.credits.map(c => ({ role: c.role, name: c.name })),
      custom: { ...rest.custom },
      byType: {
        cover: { ...rest.byType.cover },
        isi: { ...rest.byType.isi },
        penutup: { ...rest.byType.penutup },
      },
    };
  });
}

export function deserializeSlides(raw: unknown): Slide[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [newSlide('cover'), newSlide('isi'), newSlide('penutup')];
  }

  return raw.map((item, idx) => {
    const r = (item && typeof item === 'object' ? item : {}) as Partial<SerializedSlide>;
    const type: PageType =
      r.type === 'cover' || r.type === 'isi' || r.type === 'penutup'
        ? r.type
        : idx === 0
          ? 'cover'
          : 'isi';
    const base = newSlide(type);
    const defFont = r.pageFont || BUILTIN_FONTS[0].family;

    const mergeFields = (pt: PageType): SlideTypeFields => ({
      ...base.byType[pt],
      ...(r.byType?.[pt] ?? {}),
    });

    return {
      ...base,
      ...r,
      type,
      id: typeof r.id === 'string' && r.id ? r.id : base.id,
      template: typeof r.template === 'string' && r.template ? r.template : base.template,
      kicker: typeof r.kicker === 'string' ? r.kicker : base.kicker,
      title: typeof r.title === 'string' ? r.title : base.title,
      body: typeof r.body === 'string' ? r.body : base.body,
      handle: typeof r.handle === 'string' ? r.handle : base.handle,
      credits: Array.isArray(r.credits)
        ? r.credits.map(c => ({ role: String(c?.role ?? 'Penulis'), name: String(c?.name ?? '') }))
        : base.credits,
      custom: r.custom && typeof r.custom === 'object' ? { ...base.custom, ...r.custom } : base.custom,
      pageFont: defFont,
      titleFont: r.titleFont || defFont,
      bodyFont: r.bodyFont || defFont,
      metaFont: r.metaFont || defFont,
      isCutout: typeof r.isCutout === 'boolean' ? r.isCutout : base.isCutout,
      photoCredit: typeof r.photoCredit === 'string' ? r.photoCredit : base.photoCredit,
      showHandleBadge: typeof r.showHandleBadge === 'boolean' ? r.showHandleBadge : base.showHandleBadge,
      titleItalic: typeof r.titleItalic === 'boolean' ? r.titleItalic : base.titleItalic,
      byType: {
        cover: mergeFields('cover'),
        isi: mergeFields('isi'),
        penutup: mergeFields('penutup'),
      },
      imgUrl: typeof r.imgUrl === 'string' && r.imgUrl ? r.imgUrl : undefined,
      img2Url: typeof r.img2Url === 'string' && r.img2Url ? r.img2Url : undefined,
      img3Url: typeof r.img3Url === 'string' && r.img3Url ? r.img3Url : undefined,
      badgeImgUrl: typeof r.badgeImgUrl === 'string' && r.badgeImgUrl ? r.badgeImgUrl : undefined,
      qrUrl: typeof r.qrUrl === 'string' && r.qrUrl ? r.qrUrl : undefined,
      img: null,
      img2: null,
      img3: null,
      origImg: null,
      badgeImg: null,
      qr: null,
    };
  });
}

export const MEDIA_SLOTS = [
  ['img', 'imgUrl'],
  ['img2', 'img2Url'],
  ['img3', 'img3Url'],
  ['badgeImg', 'badgeImgUrl'],
  ['qr', 'qrUrl'],
] as const;

function loadRemoteImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}

/** Muat ulang gambar dari URL Supabase Storage untuk slot yang masih kosong. */
export async function hydrateSlideImages(slides: Slide[]): Promise<Slide[]> {
  if (typeof window === 'undefined') return slides;
  return Promise.all(
    slides.map(async sl => {
      const next: Slide = { ...sl };
      await Promise.all(
        MEDIA_SLOTS.map(async ([imgKey, urlKey]) => {
          const url = sl[urlKey];
          if (!sl[imgKey] && url) {
            next[imgKey] = await loadRemoteImage(url);
          }
        }),
      );
      return next;
    }),
  );
}
