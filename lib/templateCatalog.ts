import { BUILTIN_FONTS, PageType, Slide, TEMPLATES, newSlide } from './types';
import { getPalette } from './palettes';
import { ensureSlideFitsTemplate } from './autoLayout';

export interface ActiveTemplatePreset {
  id: string;
  name: string;
  badge: string;
  palette: string;
  titleFont: string;
  bodyFont: string;
  metaFont: string;
  titleItalic?: boolean;
  coverTemplate?: string;
  bodyTemplates?: string[];
  penutupTemplate?: string;
}

export interface CarouselBundle {
  id: string;
  name: string;
  subtitle: string;
  mode: 'dark' | 'light';
  palette: string;
  paletteLabel: string;
  fontLabel: string;
  titleFont: string;
  bodyFont: string;
  metaFont: string;
  slides: Slide[];
  preset: ActiveTemplatePreset;
}

export interface SingleTemplateItem {
  id: string;
  pageType: PageType;
  templateId: string;
  name: string;
  subtitle: string;
  hasPhoto: boolean;
  darkSlide: Slide;
  lightSlide: Slide;
  makePreset: (mode: 'dark' | 'light') => ActiveTemplatePreset;
  makeEditorSlides: (mode: 'dark' | 'light') => Slide[];
}

const fontById = (id: string) =>
  BUILTIN_FONTS.find(f => f.id === id)?.family ?? BUILTIN_FONTS[0].family;

function styledSlide(
  type: PageType,
  over: Partial<Slide> & { palette: string; titleFont: string; bodyFont: string; metaFont: string },
): Slide {
  const pal = getPalette(over.palette);
  return newSlide(type, {
    ...over,
    pageFont: over.titleFont,
    custom: { bg: pal.bg, fg: pal.fg, sub: pal.sub, accent: pal.accent },
  });
}

export const CAROUSEL_BUNDLES: CarouselBundle[] = [
  {
    id: 'bundle-modern-gradient',
    name: 'Modern Gradient',
    subtitle: 'Vibe visual utama Articall: foto penuh melebur mulus ke maroon pekat dengan gradasi modern dan judul Bold Italic tegas.',
    mode: 'dark',
    palette: 'maroon',
    paletteLabel: 'Maroon Gradient',
    fontLabel: 'Montserrat Italic + Inter',
    titleFont: fontById('montserrat'),
    bodyFont: fontById('inter'),
    metaFont: fontById('inter'),
    slides: [
      styledSlide('cover', {
        template: 'foto-bawah',
        kicker: '',
        title: 'Aksi Kamisan di Balai Kota Malang Sebagai Bentuk Penghormatan Korban Tragedi Kanjuruhan',
        titleItalic: true,
        logoPos: 'bl',
        handle: '@mediacivitas',
        credits: [
          { role: 'Penulis', name: 'Tim Liputan Civitas' },
          { role: 'Foto', name: 'Redaksi Civitas' },
        ],
        palette: 'maroon',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'foto-bawah-fade',
        title: '',
        body: 'Seruan tersebut juga mengajak masyarakat di berbagai daerah untuk turut mengenang korban Tragedi Kanjuruhan dan merawat ingatan bersama publik.',
        handle: '@mediacivitas',
        palette: 'maroon',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'berita-penuh',
        title: '',
        body: 'MALANG — Aksi Kamisan untuk memperingati Tragedi Kanjuruhan digelar di Balai Kota Malang sejak pukul 15.00 WIB. Peserta mengenakan pakaian hitam sebagai bentuk penghormatan kepada para korban.',
        handle: '@mediacivitas',
        palette: 'maroon',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('penutup', {
        template: 'cta-foto',
        title: 'Baca Laporan Lengkapnya',
        body: 'Bagikan kabar ini dan ikuti liputan lapangan terbaru dari tim redaksi kami.',
        handle: '@mediacivitas',
        palette: 'maroon',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
    ],
    preset: {
      id: 'bundle-modern-gradient',
      name: 'Modern Gradient',
      badge: 'Paket Carousel',
      palette: 'maroon',
      titleFont: fontById('montserrat'),
      bodyFont: fontById('inter'),
      metaFont: fontById('inter'),
      titleItalic: true,
      coverTemplate: 'foto-bawah',
      bodyTemplates: ['foto-bawah-fade', 'berita-penuh'],
      penutupTemplate: 'cta-foto',
    },
  },
  {
    id: 'bundle-formal-news',
    name: 'Formal News',
    subtitle: 'Gaya portal berita resmi ala CNN Indonesia: latar sage bersih, foto asimetris tajam tanpa kabut, kredit vertikal 90°, dan kutipan menggantung.',
    mode: 'light',
    palette: 'sage-red',
    paletteLabel: 'Redaksi Sage',
    fontLabel: 'Plus Jakarta Sans + Inter',
    titleFont: fontById('jakarta'),
    bodyFont: fontById('inter'),
    metaFont: fontById('inter'),
    slides: [
      styledSlide('cover', {
        template: 'formal-cover',
        kicker: 'EKONOMI & PASAR',
        title: 'IMPORTIR KOMITMEN JAGA HARGA KEDELAI TETAP STABIL DI TINGKAT GUDANG',
        handle: '@redaksi.id',
        photoCredit: 'CNBC Indonesia / Tri Susilo',
        credits: [
          { role: 'Naskah', name: 'Tim Ekonomi' },
          { role: 'Editor', name: 'Raka Pratama' },
        ],
        palette: 'sage-red',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'redaksi-asimetris',
        title: '',
        body: 'Asosiasi Kedelai Indonesia menyatakan importir berkomitmen menjaga harga kedelai di tingkat gudang pada kisaran Rp11.300 hingga Rp11.400 per kilogram.\n\nKomitmen tersebut disampaikan di tengah ancaman mogok produksi perajin tahu dan tempe akibat kenaikan bahan baku.',
        photoCredit: 'CNBC Indonesia / Tri Susilo',
        handle: '@redaksi.id',
        palette: 'sage-red',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'kutipan',
        title: 'ujar Ketua Umum Akindo Hidayatullah dalam konferensi pers di Kementerian Pertanian, Senin (7/12).',
        body: 'Kami dari Akindo mewakili para importir anggota berusaha menjaga agar harga kedelai berada pada kisaran Rp11.300 sampai Rp11.400 per kg.',
        photoCredit: 'CNBC Indonesia / Tri Susilo',
        handle: '@redaksi.id',
        palette: 'sage-red',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('penutup', {
        template: 'banner',
        title: 'Ikuti Kabar Ekonomi Harian',
        body: 'Simpan ringkasan data ini dan pindai kode QR untuk membaca laporan selengkapnya.',
        handle: '@redaksi.id',
        palette: 'sage-red',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
    ],
    preset: {
      id: 'bundle-formal-news',
      name: 'Formal News',
      badge: 'Paket Carousel',
      palette: 'sage-red',
      titleFont: fontById('jakarta'),
      bodyFont: fontById('inter'),
      metaFont: fontById('inter'),
      titleItalic: false,
      coverTemplate: 'formal-cover',
      bodyTemplates: ['redaksi-asimetris', 'kutipan'],
      penutupTemplate: 'banner',
    },
  },
  {
    id: 'bundle-santai-civitas',
    name: 'Santai & Liputan',
    subtitle: 'Gaya akun komunitas & pers kampus ala @mediacivitas: cover kolase 3 foto kegiatan, kartu foto bersih tanpa kabut, dan alur cerita kasual.',
    mode: 'dark',
    palette: 'maroon',
    paletteLabel: 'Maroon Civitas',
    fontLabel: 'Poppins + Inter',
    titleFont: fontById('poppins'),
    bodyFont: fontById('inter'),
    metaFont: fontById('inter'),
    slides: [
      styledSlide('cover', {
        template: 'kolase-tiga',
        kicker: 'LIPUTAN KHUSUS',
        title: 'Workshop Jurnalistik Gelombang Warta UKPM Civitas & Radio Bhiga',
        handle: '@mediacivitas',
        credits: [],
        palette: 'maroon',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'santai-foto',
        title: 'Serunya Diskusi & Praktik Lapangan',
        body: 'Puluhan peserta mengikuti sesi penulisan berita langsung, teknik wawancara lapangan, serta praktik produksi siaran audio bersama praktisi media.',
        handle: '@mediacivitas',
        photoCredit: 'Dok. Civitas',
        palette: 'maroon',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'foto-bawah',
        title: 'Dari Ruang Diskusi ke Konten Visual',
        body: 'Kegiatan ditutup dengan simulasi ruang redaksi serta penyusunan liputan visual berformat carousel untuk publikasi media sosial.',
        handle: '@mediacivitas',
        photoCredit: 'Dok. Civitas',
        palette: 'maroon',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('penutup', {
        template: 'qr-tengah',
        title: 'Lihat Galeri Dokumentasi',
        body: 'Pindai QR untuk melihat dokumentasi lengkap dan jadwal kegiatan berikutnya.',
        handle: '@mediacivitas',
        palette: 'maroon',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
    ],
    preset: {
      id: 'bundle-santai-civitas',
      name: 'Santai & Liputan',
      badge: 'Paket Carousel',
      palette: 'maroon',
      titleFont: fontById('poppins'),
      bodyFont: fontById('inter'),
      metaFont: fontById('inter'),
      titleItalic: false,
      coverTemplate: 'kolase-tiga',
      bodyTemplates: ['santai-foto', 'foto-bawah'],
      penutupTemplate: 'qr-tengah',
    },
  },
];

const SINGLE_TITLES: Record<string, string> = {
  'cover:foto-bawah': 'Editorial Fade',
  'cover:formal-cover': 'Formal News (CNN)',
  'cover:kolase-tiga': 'Kolase 3 Foto',
  'cover:arena-sport': 'Arena Sport Cutout',
  'cover:foto-tengah': 'Fokus Tengah',
  'cover:blok-warna': 'Split Blok Warna',
  'cover:bingkai': 'Bingkai Editorial',
  'cover:poster': 'Poster Besar',
  'isi:foto-bawah-fade': 'Split Tinted Editorial',
  'isi:berita-penuh': 'Foto Penuh Berita',
  'isi:redaksi-asimetris': 'Redaksi Minimalis (CNN)',
  'isi:kutipan': 'Kutipan Editorial',
  'isi:arena-isi': 'Sport Graphic + Cutout',
  'isi:foto-atas': 'Foto + Cerita',
  'isi:santai-foto': 'Foto Kartu Santai',
  'isi:foto-bawah': 'Cerita + Foto Bawah',
  'isi:panel': 'Kartu Mengambang',
  'isi:teks': 'Fokus Tulisan',
  'isi:dua-kolom': 'Gaya Dua Kolom',
  'penutup:qr-tengah': 'Fokus Kode QR',
  'penutup:cta-foto': 'Ajakan Visual',
  'penutup:minimal': 'Penutup Simpel',
  'penutup:banner': 'Pita Penutup',
};

const SINGLE_DESCRIPTIONS: Record<string, string> = {
  'cover:foto-bawah': 'Foto penuh di atas yang melebur mulus ke warna brand dengan badge @handle rapi dan judul tegas.',
  'cover:formal-cover': 'Gaya portal berita resmi: garis atas tegas, foto asimetris berkredit vertikal 90°, dan headline tajam.',
  'cover:kolase-tiga': 'Susun 3 foto liputan sekaligus (1 lebar di atas, 2 sejajar di bawah) dengan blok judul di dasar.',
  'cover:arena-sport': 'Latar gradien diagonal modern, pill logo kanan atas, dan area subjek bawah siap AI Cutout.',
  'cover:foto-tengah': 'Judul tepat di tengah kanvas 4:5 buat kesan sinematik dan seimbang.',
  'cover:blok-warna': 'Potongan lembut antara foto di atas dan blok warna aksen modern di bawah.',
  'cover:bingkai': 'Bingkai foto membulat halus dengan soft shadow dan garis atas editorial yang bersih.',
  'cover:poster': 'Huruf ukuran ekstra besar biar halaman pembuka langsung mencuri perhatian.',
  'isi:foto-bawah-fade': 'Paruh atas blok warna solid berisi narasi yang melebur mulus ke foto bernuansa senada di bawah.',
  'isi:berita-penuh': 'Foto dokumentasi satu layar penuh dengan gradasi lembut ke bawah untuk paragraf berita lengkap.',
  'isi:redaksi-asimetris': 'Gaya portal berita modern: foto menempel ke kanan, kredit foto vertikal 90°, dan panah swipe tipis.',
  'isi:kutipan': 'Tanda kutip menggantung di margin kiri, atribusi rapi, plus foto asimetris berkredit vertikal di bawah.',
  'isi:arena-isi': 'Halaman isi bergaya grafis sport dengan headline kapital, body ringkas, dan subjek AI Cutout.',
  'isi:foto-atas': 'Layout andalan dengan foto pendukung di atas yang melebur halus ke penjelasan di bawah.',
  'isi:santai-foto': 'Foto berbingkai membulat halus tanpa gradasi kabut di atas dengan ruang cerita kasual yang lega di bawah.',
  'isi:foto-bawah': 'Teks pembuka di atas yang ditemani foto dokumentasi bergradasi halus di paruh bawah.',
  'isi:panel': 'Foto latar penuh dengan kartu teks membulat mengambang yang modern.',
  'isi:teks': 'Ruang lega khusus tulisan tanpa foto, pas buat poin penjelasan agak panjang.',
  'isi:dua-kolom': 'Muat teks paling banyak dengan susunan dua kolom ala majalah modern.',
  'penutup:qr-tengah': 'Halaman akhir dengan kode QR mencolok di tengah buat mengarahkan pembaca.',
  'penutup:cta-foto': 'Penutup berlatar foto dengan gradasi warna brand, ajakan ngobrol, dan tombol pill akun.',
  'penutup:minimal': 'Penutup simpel nan rapi dengan warna solid dan tombol pill identitas akun.',
  'penutup:banner': 'Pesan penutup singkat di atas dengan pita QR informatif di bawah.',
};

function buildDemoSlide(type: PageType, templateId: string, mode: 'dark' | 'light'): Slide {
  const palette =
    templateId === 'arena-sport' || templateId === 'arena-isi'
      ? 'arena'
      : mode === 'light' && (templateId === 'formal-cover' || templateId === 'redaksi-asimetris' || templateId === 'kutipan')
        ? 'sage-red'
        : mode === 'dark'
          ? 'maroon'
          : 'snow';
  const fTitle = fontById('montserrat');
  const fBody = fontById('inter');

  if (type === 'cover') {
    return styledSlide('cover', {
      template: templateId,
      kicker: templateId === 'arena-sport' ? 'BREAKING' : '',
      title:
        templateId === 'kolase-tiga'
          ? 'Workshop Jurnalistik Gelombang Warta & Liputan Lapangan'
          : 'PUNYA IDE SERU? BIKIN JADI VISUAL BIAR MAKIN BANYAK YANG BACA',
      titleItalic: templateId === 'foto-bawah',
      handle: '@articall.id',
      photoCredit: 'Dok. Redaksi',
      credits:
        templateId === 'kolase-tiga' || templateId === 'arena-sport'
          ? []
          : [
              { role: 'Penulis', name: 'Daffa' },
              { role: 'Layouter', name: 'Studio Articall' },
            ],
      palette,
      titleFont: fTitle,
      bodyFont: fBody,
      metaFont: fBody,
    });
  }

  if (type === 'isi') {
    if (templateId === 'kutipan') {
      return styledSlide('isi', {
        template: 'kutipan',
        title: 'ujar Nadia Putri — Desainer Visual dalam sesi diskusi media, Senin (7/12).',
        body: 'Tampilan yang rapi bikin orang betah membaca ide kita sampai halaman terakhir tanpa merasa lelah.',
        photoCredit: 'Dok. Redaksi',
        handle: '@articall.id',
        palette,
        titleFont: fTitle,
        bodyFont: fBody,
        metaFont: fBody,
      });
    }
    if (templateId === 'redaksi-asimetris') {
      return styledSlide('isi', {
        template: 'redaksi-asimetris',
        title: '',
        body: 'Susunan foto menempel ke tepi kanan dengan kredit vertikal 90° memberi napas editorial yang bersih dan mudah dibaca.\n\nCocok untuk rangkuman berita ekonomi, kebijakan publik, maupun laporan investigasi.',
        photoCredit: 'Dok. Redaksi / Pewarta',
        handle: '@articall.id',
        palette,
        titleFont: fTitle,
        bodyFont: fBody,
        metaFont: fBody,
      });
    }
    if (templateId === 'dua-kolom') {
      return styledSlide('isi', {
        template: 'dua-kolom',
        title: 'Lebih Enak Dibaca Pelan-Pelan',
        body: 'Memecah tulisan panjang menjadi beberapa bagian pendek membuat pembaca lebih gampang menangkap inti obrolanmu.\n\nApalagi kalau dipadukan dengan pilihan warna dan huruf yang pas dengan suasana ceritanya.',
        handle: '@articall.id',
        palette,
        titleFont: fTitle,
        bodyFont: fBody,
        metaFont: fBody,
      });
    }
    return styledSlide('isi', {
      template: templateId,
      title: templateId === 'berita-penuh' || templateId === 'foto-bawah-fade' ? '' : 'Bikin Poinmu Langsung Nyantol',
      body: 'Susunan ruang teks dan gambar yang melebur lembut bikin pesan utamamu kelihatan jelas begitu slide digeser.',
      photoCredit: 'Dok. Redaksi',
      handle: '@articall.id',
      palette,
      titleFont: fTitle,
      bodyFont: fBody,
      metaFont: fBody,
    });
  }

  return styledSlide('penutup', {
    template: templateId,
    title: 'Lanjut Ngobrol Yuk!',
    body: 'Cek tautan di profil kami atau pindai QR buat melihat cerita selengkapnya.',
    handle: '@articall.id',
    palette,
    titleFont: fTitle,
    bodyFont: fBody,
    metaFont: fBody,
  });
}

export const SINGLE_LAYOUT_ITEMS: SingleTemplateItem[] = (['cover', 'isi', 'penutup'] as PageType[]).flatMap(
  pageType =>
    TEMPLATES[pageType].map(t => {
      const key = `${pageType}:${t.id}`;
      const badgeLabel = pageType === 'cover' ? 'Cover' : pageType === 'isi' ? 'Isi' : 'Penutup';
      const friendlyName = SINGLE_TITLES[key] ?? t.label;
      return {
        id: `single-${pageType}-${t.id}`,
        pageType,
        templateId: t.id,
        name: friendlyName,
        subtitle: SINGLE_DESCRIPTIONS[key] ?? `Layout ${badgeLabel} siap pakai untuk rasio Instagram 4:5.`,
        hasPhoto: t.image,
        darkSlide: buildDemoSlide(pageType, t.id, 'dark'),
        lightSlide: buildDemoSlide(pageType, t.id, 'light'),
        makePreset: (mode: 'dark' | 'light'): ActiveTemplatePreset => ({
          id: `single-${pageType}-${t.id}-${mode}`,
          name: `${friendlyName} (${mode === 'dark' ? 'Gelap' : 'Terang'})`,
          badge: `Layout ${badgeLabel}`,
          palette: mode === 'dark' ? 'navy' : 'snow',
          titleFont: fontById('jakarta'),
          bodyFont: fontById('inter'),
          metaFont: fontById('inter'),
          coverTemplate: pageType === 'cover' ? t.id : undefined,
          bodyTemplates: pageType === 'isi' ? [t.id] : undefined,
          penutupTemplate: pageType === 'penutup' ? t.id : undefined,
        }),
        makeEditorSlides: (mode: 'dark' | 'light'): Slide[] => {
          const c = buildDemoSlide('cover', pageType === 'cover' ? t.id : 'foto-bawah', mode);
          const b = buildDemoSlide('isi', pageType === 'isi' ? t.id : 'foto-atas', mode);
          const p = buildDemoSlide('penutup', pageType === 'penutup' ? t.id : 'qr-tengah', mode);
          return [c, b, p];
        },
      };
    }),
);

/** Terapkan preset pilihan user ke hasil generate slide tanpa merusak kapasitas kanvas. */
export function applyPresetToSlides(slides: Slide[], preset: ActiveTemplatePreset | null): Slide[] {
  if (!preset) return slides;
  const pal = getPalette(preset.palette);
  let isiCounter = 0;

  return slides.map(sl => {
    let nextTemplate = sl.template;

    if (sl.type === 'cover' && preset.coverTemplate) {
      nextTemplate = preset.coverTemplate;
    } else if (sl.type === 'penutup' && preset.penutupTemplate) {
      nextTemplate = preset.penutupTemplate;
    } else if (sl.type === 'isi' && preset.bodyTemplates && preset.bodyTemplates.length > 0) {
      const chosen = preset.bodyTemplates[isiCounter % preset.bodyTemplates.length];
      isiCounter++;
      if (sl.template !== 'kutipan') {
        const fitted = ensureSlideFitsTemplate({
          title: sl.title,
          body: sl.body,
          template: chosen,
        });
        nextTemplate = fitted.template;
      }
    }

    return {
      ...sl,
      template: nextTemplate,
      palette: preset.palette,
      custom: { bg: pal.bg, fg: pal.fg, sub: pal.sub, accent: pal.accent },
      pageFont: preset.titleFont,
      titleFont: preset.titleFont,
      bodyFont: preset.bodyFont,
      metaFont: preset.metaFont,
      titleItalic: sl.type === 'cover' ? Boolean(preset.titleItalic) : sl.titleItalic,
      byType: {
        ...sl.byType,
        [sl.type]: {
          ...sl.byType[sl.type],
          template: nextTemplate,
        },
      },
    };
  });
}
