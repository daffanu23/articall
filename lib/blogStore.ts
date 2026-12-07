export type BlogCategory = 'Rilis Sistem' | 'Update Fitur' | 'Pengumuman';

export interface BlogPost {
  id: string;
  title: string;
  category: BlogCategory;
  date: string;
  author: string;
  readTime: string;
  summary: string;
  paragraphs: string[];
  isCustom?: boolean;
}

const STORAGE_KEY = 'articall_blog_updates_v1';

export const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: 'update-ui-catalog-2026',
    title: 'Pembaruan Antarmuka Baru & Katalog 15 Template Live Canvas',
    category: 'Pengumuman',
    date: '25 November 2026',
    author: 'Tim Pengembang Articall',
    readTime: '3 mnt baca',
    summary:
      'Articall kini hadir dengan bahasa desain baru yang lebih fokus, galeri Paket Carousel interaktif, halaman Paket Langganan, serta kanal Blog resmi.',
    paragraphs: [
      'Kami merombak tampilan komposer utama dan ruang kerja editor Articall agar alur konversi dari naskah berita mentah menjadi slide visual terasa jauh lebih ringkas dan intuitif.',
      'Pada halaman Template yang baru, pengguna kini dapat menjelajahi Paket Carousel Utuh maupun ke-15 tata letak kanvas individual dalam nuansa gelap dan terang secara langsung menggunakan mesin render HTML5 Canvas 1080×1350 piksel.',
      'Setiap template yang dipilih dapat dikunci sebagai preset untuk memproses artikel baru di komposer, atau langsung dibuka di dalam Editor untuk penyuntingan manual.',
    ],
  },
  {
    id: 'update-streaming-progress-2026',
    title: 'Fitur Real-Time Streaming Progress & Telemetri Proses Gemini AI',
    category: 'Update Fitur',
    date: '24 November 2026',
    author: 'Divisi AI & Backend',
    readTime: '4 mnt baca',
    summary:
      'Transparansi penuh saat AI menyusun slide: pantau tahapan validasi, koneksi model, perumusan tiap slide secara live, hingga penggunaan token.',
    paragraphs: [
      'Pemrosesan artikel berita panjang menggunakan model bahasa besar membutuhkan waktu beberapa detik. Agar pengguna selalu mengetahui status kerja sistem, Articall kini dilengkapi pipa streaming NDJSON real-time.',
      'Selama proses berlangsung, indikator 5 tahap menampilkan progres aktual mulai dari ekstraksi kredit redaksi, koneksi ke model Gemini, kemunculan judul Cover dan subjudul tiap slide satu per satu, hingga verifikasi kapasitas kanvas.',
      'Selain itu, panel Log Proses Sistem mencatat waktu eksekusi presisi beserta rincian token input/output dan mekanisme perpindahan otomatis ke model cadangan apabila server utama sedang padat.',
    ],
  },
  {
    id: 'rilis-v1-articall-2026',
    title: 'Peluncuran Articall v1.0: Solusi Otomasi Berita ke Carousel Instagram 4:5',
    category: 'Rilis Sistem',
    date: '20 November 2026',
    author: 'Tim Produk Articall',
    readTime: '3 mnt baca',
    summary:
      'Memperkenalkan dua mode pemrosesan cerdas—Mode 1 Verbatim untuk keutuhan naskah 100% dan Mode 2 Gemini AI dengan deteksi kutipan akurat.',
    paragraphs: [
      'Articall dirancang khusus untuk membantu jurnalis, pers kampus, dan tim media sosial mengubah naskah berita tertulis menjadi rangkaian gambar carousel Instagram berasio 4:5 (1080×1350 piksel) tanpa perlu menata kotak teks satu per satu dari nol.',
      'Sistem secara otomatis mengenali baris kredit seperti Penulis, Penyunting, Editor, dan Layouter untuk ditempatkan rapi di slide Cover, serta membedakan antara kutipan ucapan langsung narasumber dan kalimat atribusi biasa.',
      'Seluruh hasil tata letak tetap dapat disesuaikan sepenuhnya di Editor—mulai dari palet warna, unggahan font kustom, penempatan foto dan kode QR, hingga unduhan bundel ZIP siap unggah.',
    ],
  },
];

export function loadCustomBlogPosts(): BlogPost[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomBlogPosts(posts: BlogPost[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
  } catch {
    // Abaikan jika storage penuh / mode privat terbatas
  }
}

export function formatIndonesianDate(d = new Date()): string {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
