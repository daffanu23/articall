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
    id: 'bundle-layar-malam',
    name: 'Layar Malam',
    subtitle: 'Hitam pekat dengan aksen merah menyala. Pas buat bahasan panas, opini tajam, atau info yang harus langsung kebaca.',
    mode: 'dark',
    palette: 'midnight',
    paletteLabel: 'Midnight Red',
    fontLabel: 'Montserrat + Inter',
    titleFont: fontById('montserrat'),
    bodyFont: fontById('inter'),
    metaFont: fontById('inter'),
    slides: [
      styledSlide('cover', {
        template: 'foto-bawah',
        kicker: 'OPINI & IDE',
        title: 'KENAPA BANYAK IDE BAGUS BERAKHIR CUMA JADI WACANA DI GRUP CHAT?',
        credits: [
          { role: 'Penulis', name: 'Raka Pratama' },
          { role: 'Editor', name: 'Nadia Putri' },
        ],
        palette: 'midnight',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'foto-atas',
        title: 'Kebanyakan Nunggu Momen Sempurna',
        body: 'Sering kali ide keren batal jalan bukan karena kurang matang, tapi karena kita terlalu sibuk memikirkan hasil akhir sebelum mulai mencoba langkah paling kecil.',
        palette: 'midnight',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'kutipan',
        title: 'Raka Pratama — Kreator Konten',
        body: 'Ide yang biasa saja tapi benar-benar dieksekusi selalu menang jauh dibanding rencana sempurna yang cuma disimpan di kepala.',
        palette: 'midnight',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('penutup', {
        template: 'qr-tengah',
        title: 'Punya Pendapat Lain?',
        body: 'Tulis obrolanmu di kolom komentar atau scan QR ini buat baca cerita lengkapnya.',
        handle: '@articall.id',
        palette: 'midnight',
        titleFont: fontById('montserrat'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
    ],
    preset: {
      id: 'bundle-layar-malam',
      name: 'Layar Malam',
      badge: 'Paket Carousel',
      palette: 'midnight',
      titleFont: fontById('montserrat'),
      bodyFont: fontById('inter'),
      metaFont: fontById('inter'),
      coverTemplate: 'foto-bawah',
      bodyTemplates: ['foto-atas', 'panel', 'teks'],
      penutupTemplate: 'qr-tengah',
    },
  },
  {
    id: 'bundle-dongker-modern',
    name: 'Dongker Modern',
    subtitle: 'Biru tua elegan dengan sentuhan kuning hangat. Enak dipakai buat ngulik cerita, utas pengetahuan, atau bahasan santai.',
    mode: 'dark',
    palette: 'navy',
    paletteLabel: 'Navy Gold',
    fontLabel: 'Plus Jakarta Sans',
    titleFont: fontById('jakarta'),
    bodyFont: fontById('jakarta'),
    metaFont: fontById('jakarta'),
    slides: [
      styledSlide('cover', {
        template: 'poster',
        kicker: 'TIPS KREATOR',
        title: 'CARA BIKIN TULISAN PANJANG TETAP ASYIK DIBACA SAMPAI SLIDE AKHIR',
        credits: [
          { role: 'Penulis', name: 'Aulia Rahma' },
          { role: 'Layouter', name: 'Fajar Nugroho' },
        ],
        palette: 'navy',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
      styledSlide('isi', {
        template: 'panel',
        title: 'Satu Slide Cukup Satu Gagasan',
        body: 'Jangan menumpuk semua argumen di satu halaman. Pecah poin utamamu jadi potongan pendek supaya mata pembaca punya ruang bernapas saat menggeser layar.',
        palette: 'navy',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
      styledSlide('isi', {
        template: 'dua-kolom',
        title: 'Jaga Ritme Antar Halaman',
        body: 'Buka dengan kalimat pancingan yang bikin penasaran di halaman pertama, lalu masuk ke contoh nyata yang dekat dengan keseharian pembaca.\n\nSetelah itu, tutup dengan kesimpulan singkat yang gampang diingat atau dibagikan ulang ke teman mereka.',
        palette: 'navy',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
      styledSlide('penutup', {
        template: 'cta-foto',
        title: 'Simpan Buat Nanti!',
        body: 'Bagikan ke teman satu timmu biar makin gampang menyusun konten bareng.',
        handle: '@studio.cerita',
        palette: 'navy',
        titleFont: fontById('jakarta'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
    ],
    preset: {
      id: 'bundle-dongker-modern',
      name: 'Dongker Modern',
      badge: 'Paket Carousel',
      palette: 'navy',
      titleFont: fontById('jakarta'),
      bodyFont: fontById('jakarta'),
      metaFont: fontById('jakarta'),
      coverTemplate: 'poster',
      bodyTemplates: ['panel', 'foto-atas', 'dua-kolom'],
      penutupTemplate: 'cta-foto',
    },
  },
  {
    id: 'bundle-catatan-kertas',
    name: 'Catatan Kertas',
    subtitle: 'Warna krem hangat ala halaman buku dan zine. Cocok banget buat bercerita pelan, ulasan film/buku, atau esai ringan.',
    mode: 'light',
    palette: 'paper',
    paletteLabel: 'Paper Warm',
    fontLabel: 'Playfair + Merriweather',
    titleFont: fontById('playfair'),
    bodyFont: fontById('merriweather'),
    metaFont: fontById('inter'),
    slides: [
      styledSlide('cover', {
        template: 'bingkai',
        kicker: 'CERITA & ESAI',
        title: 'SENI MENIKMATI WAKTU LUANG DI TENGAH TIMELINE YANG SERBA CEPAT',
        credits: [
          { role: 'Penulis', name: 'Saraswati Dewi' },
          { role: 'Foto', name: 'Bagas Pramono' },
        ],
        palette: 'paper',
        titleFont: fontById('playfair'),
        bodyFont: fontById('merriweather'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'teks',
        title: 'Berhenti Sebentar dari Layar',
        body: 'Menyisihkan dua puluh menit di pagi hari tanpa membuka notifikasi ternyata cukup ampuh membuat pikiran jauh lebih jernih sebelum memulai aktivitas.',
        palette: 'paper',
        titleFont: fontById('playfair'),
        bodyFont: fontById('merriweather'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'kutipan',
        title: 'Saraswati Dewi — Penulis Esai',
        body: 'Kita tidak selalu harus menjadi orang paling cepat tahu segalanya; kadang yang kita butuhkan cuma jeda yang tenang.',
        palette: 'paper',
        titleFont: fontById('playfair'),
        bodyFont: fontById('merriweather'),
        metaFont: fontById('inter'),
      }),
      styledSlide('penutup', {
        template: 'minimal',
        title: 'Baca Tulisan Lainnya',
        body: 'Mampir ke halaman profil kami buat cerita akhir pekan berikutnya.',
        handle: '@catatan.sore',
        palette: 'paper',
        titleFont: fontById('playfair'),
        bodyFont: fontById('merriweather'),
        metaFont: fontById('inter'),
      }),
    ],
    preset: {
      id: 'bundle-catatan-kertas',
      name: 'Catatan Kertas',
      badge: 'Paket Carousel',
      palette: 'paper',
      titleFont: fontById('playfair'),
      bodyFont: fontById('merriweather'),
      metaFont: fontById('inter'),
      coverTemplate: 'bingkai',
      bodyTemplates: ['teks', 'foto-atas', 'dua-kolom'],
      penutupTemplate: 'minimal',
    },
  },
  {
    id: 'bundle-hijau-kalem',
    name: 'Hijau Kalem',
    subtitle: 'Paduan hijau gelap teduh dan font geometris rapi. Bikin bahasan tren, teknologi, atau finansial terasa segar.',
    mode: 'dark',
    palette: 'forest',
    paletteLabel: 'Forest Mint',
    fontLabel: 'Space Grotesk + Inter',
    titleFont: fontById('space-grotesk'),
    bodyFont: fontById('inter'),
    metaFont: fontById('space-grotesk'),
    slides: [
      styledSlide('cover', {
        template: 'blok-warna',
        kicker: 'SOROTAN TREN',
        title: 'KERJA DARI MANA SAJA: BIKIN LEBIH PRODUKTIF ATAU MALAH SUSAH REHAT?',
        credits: [
          { role: 'Penulis', name: 'Kevin Mahendra' },
          { role: 'Editor', name: 'Sinta Maharani' },
        ],
        palette: 'forest',
        titleFont: fontById('space-grotesk'),
        bodyFont: fontById('inter'),
        metaFont: fontById('space-grotesk'),
      }),
      styledSlide('isi', {
        template: 'foto-atas',
        title: 'Batas Jam Kerja yang Mulai Kabur',
        body: 'Tanpa perjalanan pulang kantor, banyak pekerja justru tetap membalas pesan pekerjaan sampai larut malam karena laptop selalu berada di dekat meja makan.',
        palette: 'forest',
        titleFont: fontById('space-grotesk'),
        bodyFont: fontById('inter'),
        metaFont: fontById('space-grotesk'),
      }),
      styledSlide('isi', {
        template: 'panel',
        title: 'Bikin Ritual Selesai Kerja',
        body: 'Menutup aplikasi kerja pada jam yang konsisten dan menggantinya dengan jalan sore singkat membantu otak mengenali kapan waktunya benar-benar beristirahat.',
        palette: 'forest',
        titleFont: fontById('space-grotesk'),
        bodyFont: fontById('inter'),
        metaFont: fontById('space-grotesk'),
      }),
      styledSlide('penutup', {
        template: 'banner',
        title: 'Tim Kerja Kafe atau Rumah?',
        body: 'Ceritain gaya kerja favoritmu dan ikuti terus ulasan seru tiap minggunya.',
        handle: '@ruang.tumbuh',
        palette: 'forest',
        titleFont: fontById('space-grotesk'),
        bodyFont: fontById('inter'),
        metaFont: fontById('space-grotesk'),
      }),
    ],
    preset: {
      id: 'bundle-hijau-kalem',
      name: 'Hijau Kalem',
      badge: 'Paket Carousel',
      palette: 'forest',
      titleFont: fontById('space-grotesk'),
      bodyFont: fontById('inter'),
      metaFont: fontById('space-grotesk'),
      coverTemplate: 'blok-warna',
      bodyTemplates: ['foto-atas', 'panel', 'teks'],
      penutupTemplate: 'banner',
    },
  },
  {
    id: 'bundle-bersih-minimalis',
    name: 'Bersih Minimalis',
    subtitle: 'Putih terang tanpa banyak distraksi. Pilihan paling aman buat rangkuman poin praktis, tutorial singkat, dan info harian.',
    mode: 'light',
    palette: 'snow',
    paletteLabel: 'Snow Blue',
    fontLabel: 'Poppins + Inter',
    titleFont: fontById('poppins'),
    bodyFont: fontById('inter'),
    metaFont: fontById('inter'),
    slides: [
      styledSlide('cover', {
        template: 'foto-tengah',
        kicker: 'PANDUAN SINGKAT',
        title: 'LIMA KEBIASAAN KECIL YANG BIKIN KERJAAN TIM JAUH LEBIH RAPI',
        credits: [
          { role: 'Penulis', name: 'Daffa Nugraha' },
          { role: 'Layouter', name: 'Tari Kusuma' },
        ],
        palette: 'snow',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('isi', {
        template: 'foto-bawah',
        title: 'Catat Keputusan, Bukan Cuma Obrolan',
        body: 'Setiap selesai diskusi singkat, tulis tiga baris kesimpulan siapa mengerjakan apa supaya tidak ada tugas yang saling lempar di tengah jalan.',
        palette: 'snow',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
      styledSlide('penutup', {
        template: 'qr-tengah',
        title: 'Mau Template Catatannya?',
        body: 'Scan kode QR di atas buat mengunduh format catatan rapat gratis.',
        handle: '@produktif.bareng',
        palette: 'snow',
        titleFont: fontById('poppins'),
        bodyFont: fontById('inter'),
        metaFont: fontById('inter'),
      }),
    ],
    preset: {
      id: 'bundle-bersih-minimalis',
      name: 'Bersih Minimalis',
      badge: 'Paket Carousel',
      palette: 'snow',
      titleFont: fontById('poppins'),
      bodyFont: fontById('inter'),
      metaFont: fontById('inter'),
      coverTemplate: 'foto-tengah',
      bodyTemplates: ['foto-bawah', 'foto-atas', 'teks'],
      penutupTemplate: 'qr-tengah',
    },
  },
  {
    id: 'bundle-kuning-nyentrik',
    name: 'Kuning Nyentrik',
    subtitle: 'Kuning cerah bergaya poster jalanan yang langsung nyangkut di mata waktu orang lagi asyik scroll feed.',
    mode: 'light',
    palette: 'sun',
    paletteLabel: 'Sun Pop',
    fontLabel: 'Oswald + Plus Jakarta Sans',
    titleFont: fontById('oswald'),
    bodyFont: fontById('jakarta'),
    metaFont: fontById('jakarta'),
    slides: [
      styledSlide('cover', {
        template: 'blok-warna',
        kicker: 'INFO AKHIR PEKAN',
        title: 'PASAR KREATIF AKHIR PEKAN INI HADIRKAN PULUHAN KOMUNITAS LOKAL!',
        credits: [
          { role: 'Penulis', name: 'Gilang Ramadhan' },
          { role: 'Foto', name: 'Nabila Zahra' },
        ],
        palette: 'sun',
        titleFont: fontById('oswald'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
      styledSlide('isi', {
        template: 'teks',
        title: 'Banyak Kelas Seru & Musik Sore',
        body: 'Dari pagi sampai malam kamu bisa mampir ke pameran ilustrasi independen, nyobain kelas cetak sablon manual, sampai nongkrong santai ditemani panggung akustik.',
        palette: 'sun',
        titleFont: fontById('oswald'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
      styledSlide('penutup', {
        template: 'banner',
        title: 'Jangan Sampai Kelewat!',
        body: 'Ajak teman nongkrongmu dan cek jadwal lengkap tiap sesinya lewat QR ini.',
        handle: '@akhirpekan.seru',
        palette: 'sun',
        titleFont: fontById('oswald'),
        bodyFont: fontById('jakarta'),
        metaFont: fontById('jakarta'),
      }),
    ],
    preset: {
      id: 'bundle-kuning-nyentrik',
      name: 'Kuning Nyentrik',
      badge: 'Paket Carousel',
      palette: 'sun',
      titleFont: fontById('oswald'),
      bodyFont: fontById('jakarta'),
      metaFont: fontById('jakarta'),
      coverTemplate: 'blok-warna',
      bodyTemplates: ['teks', 'foto-atas', 'panel'],
      penutupTemplate: 'banner',
    },
  },
];

const SINGLE_TITLES: Record<string, string> = {
  'cover:foto-bawah': 'Headline Bawah',
  'cover:foto-tengah': 'Fokus Tengah',
  'cover:blok-warna': 'Split Blok Warna',
  'cover:bingkai': 'Bingkai Zine',
  'cover:poster': 'Poster Besar',
  'isi:foto-atas': 'Foto + Cerita',
  'isi:teks': 'Fokus Tulisan',
  'isi:foto-bawah': 'Cerita + Foto Bawah',
  'isi:panel': 'Kartu Mengambang',
  'isi:kutipan': 'Sorot Kutipan',
  'isi:dua-kolom': 'Gaya Dua Kolom',
  'penutup:qr-tengah': 'Fokus Kode QR',
  'penutup:cta-foto': 'Ajakan Visual',
  'penutup:minimal': 'Penutup Simpel',
  'penutup:banner': 'Pita Penutup',
};

const SINGLE_DESCRIPTIONS: Record<string, string> = {
  'cover:foto-bawah': 'Foto penuh di atas dengan sapuan gradasi lembut dan judul tegas di bawah.',
  'cover:foto-tengah': 'Judul tepat di tengah kanvas 4:5 buat kesan sinematik dan seimbang.',
  'cover:blok-warna': 'Potongan rapi antara foto di atas dan blok warna solid di bawah.',
  'cover:bingkai': 'Gaya majalah berbingkai yang manis buat menonjolkan visual utama.',
  'cover:poster': 'Huruf ukuran ekstra besar biar halaman pembuka langsung mencuri perhatian.',
  'isi:foto-atas': 'Layout andalan dengan foto pendukung di atas dan penjelasan ringkas di bawah.',
  'isi:teks': 'Ruang lega khusus tulisan tanpa foto, pas buat poin penjelasan agak panjang.',
  'isi:foto-bawah': 'Teks pembuka di atas yang ditemani foto dokumentasi di paruh bawah.',
  'isi:panel': 'Foto latar penuh dengan kotak teks mengambang yang kelihatan modern.',
  'isi:kutipan': 'Khusus buat menonjolkan kalimat kutipan seseorang biar makin berkesan.',
  'isi:dua-kolom': 'Muat teks paling banyak dengan susunan dua bagian ala halaman majalah.',
  'penutup:qr-tengah': 'Halaman akhir dengan kode QR mencolok di tengah buat mengarahkan pembaca.',
  'penutup:cta-foto': 'Penutup berlatar foto dengan kalimat ajakan ngobrol dan nama akun.',
  'penutup:minimal': 'Penutup simpel nan rapi dengan warna solid dan identitas akun.',
  'penutup:banner': 'Pesan penutup singkat di atas dengan pita QR informatif di bawah.',
};

function buildDemoSlide(type: PageType, templateId: string, mode: 'dark' | 'light'): Slide {
  const palette = mode === 'dark' ? 'navy' : 'snow';
  const fTitle = fontById('jakarta');
  const fBody = fontById('inter');

  if (type === 'cover') {
    return styledSlide('cover', {
      template: templateId,
      kicker: 'SOROTAN CERITA',
      title: 'PUNYA IDE SERU? BIKIN JADI VISUAL BIAR MAKIN BANYAK YANG BACA',
      credits: [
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
        title: 'Nadia Putri — Desainer Visual',
        body: 'Tampilan yang rapi bikin orang betah membaca ide kita sampai halaman terakhir tanpa merasa lelah.',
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
        palette,
        titleFont: fTitle,
        bodyFont: fBody,
        metaFont: fBody,
      });
    }
    return styledSlide('isi', {
      template: templateId,
      title: 'Bikin Poinmu Langsung Nyantol',
      body: 'Susunan ruang teks dan gambar yang pas bikin pesan utamamu kelihatan jelas begitu slide digeser.',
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
          template: chosen as 'foto-atas' | 'teks' | 'foto-bawah' | 'panel' | 'kutipan' | 'dua-kolom',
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
