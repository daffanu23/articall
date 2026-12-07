import { BUILTIN_FONTS, PageType, Slide, SlideTypeFields, newSlide } from './types';

export type SerializedSlide = Omit<Slide, 'img' | 'qr'>;

export function serializeSlides(slides: Slide[]): SerializedSlide[] {
  return slides.map(s => {
    const { img: _img, qr: _qr, ...rest } = s;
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
      byType: {
        cover: mergeFields('cover'),
        isi: mergeFields('isi'),
        penutup: mergeFields('penutup'),
      },
      img: null,
      qr: null,
    };
  });
}
