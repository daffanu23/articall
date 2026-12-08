'use client';
import { useState } from 'react';
import type { UserProfile } from '@/lib/db';
import { FREE_BUNDLE_IDS, FREE_MAX_GENERATIONS, FREE_TEMPLATES, isProUser } from '@/lib/planLimits';
import { CAROUSEL_BUNDLES, SINGLE_LAYOUT_ITEMS } from '@/lib/templateCatalog';

const TOTAL_BUNDLES = CAROUSEL_BUNDLES.length;
const TOTAL_LAYOUTS = SINGLE_LAYOUT_ITEMS.length;
const FREE_BUNDLES_COUNT = FREE_BUNDLE_IDS.size;
const FREE_LAYOUTS_COUNT = FREE_TEMPLATES.cover.length + FREE_TEMPLATES.isi.length + FREE_TEMPLATES.penutup.length;

const COMPARISON_ROWS: { feature: string; free: string; pro: string }[] = [
  { feature: 'Kuota Generasi Carousel (Mode 1 & Mode 2 Gemini AI)', free: `Maks. ${FREE_MAX_GENERATIONS} generasi / akun`, pro: 'Unlimited (Tanpa Batas)' },
  { feature: 'Paket Tema Carousel Utuh (Cover – Penutup)', free: `${FREE_BUNDLES_COUNT} Paket Tema dasar`, pro: `Semua ${TOTAL_BUNDLES} Paket Tema` },
  { feature: 'Pilihan Tata Letak Kanvas 4:5 (1080×1350)', free: `${FREE_LAYOUTS_COUNT} layout dasar`, pro: `Semua ${TOTAL_LAYOUTS} layout lengkap` },
  { feature: 'AI Cutout (Hapus Background Foto di Browser)', free: '✓ Termasuk', pro: '✓ Termasuk' },
  { feature: 'Ekstraksi Kredit Redaksi Otomatis (Penulis/Editor/Layouter)', free: '✓ Termasuk', pro: '✓ Termasuk' },
  { feature: 'Palet Warna, Font Kustom, & Logo Brand', free: '✓ Termasuk', pro: '✓ Termasuk + Prioritas Server' },
  { feature: 'Format Ekspor Gambar', free: 'JPG/PNG per slide (Halaman Ini)', pro: '✓ Download Semua Sekaligus (ZIP)' },
  { feature: 'Auto-Save Otomatis & Simpan Proyek ke Cloud Supabase', free: '✓ Unlimited (Tanpa Batas)', pro: '✓ Unlimited (Tanpa Batas)' },
  { feature: 'Log Telemetri & Progress Streaming AI Real-Time', free: '✓ Termasuk', pro: '✓ Penuh + Riwayat Token' },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Apa perbedaan utama paket Gratis dan Pro Unlimited?',
    a: `Akun Gratis mendapat kuota ${FREE_MAX_GENERATIONS} kali generasi carousel, ${FREE_BUNDLES_COUNT} Paket Tema + ${FREE_LAYOUTS_COUNT} layout dasar, dan ekspor per halaman. Paket Pro Unlimited membuka generasi tanpa batas, seluruh ${TOTAL_BUNDLES} Paket Tema + ${TOTAL_LAYOUTS} layout kanvas, serta unduh serentak format ZIP.`,
  },
  {
    q: 'Apakah ukuran gambar yang dihasilkan sudah sesuai standar Instagram terbaru?',
    a: 'Ya. Seluruh halaman diekspor dalam resolusi tinggi 1080 × 1350 piksel (rasio portrait 4:5), ukuran optimal feed Instagram agar ruang baca maksimal di layar ponsel.',
  },
  {
    q: 'Bagaimana cara mengaktifkan / demo paket Pro Unlimited?',
    a: 'Gerbang pembayaran otomatis segera hadir. Untuk keperluan demo atau pengujian tim redaksi, Admin dapat mengaktifkan status Pro Unlimited pengguna secara instan melalui Panel Admin di halaman Akun.',
  },
  {
    q: 'Apakah saya bisa mengganti siklus langganan dari Bulanan ke Tahunan?',
    a: 'Tentu. Saat fitur pembayaran resmi dibuka, pengguna dapat beralih ke paket Tahunan kapan saja untuk menghemat biaya berlangganan sebesar 20%.',
  },
];

export default function PaketView({
  profile,
  onStartFree,
}: {
  profile: UserProfile | null;
  onStartFree: () => void;
}) {
  const [yearly, setYearly] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoNotice, setDemoNotice] = useState(false);

  const proPrice = yearly ? 'Rp 47.000' : 'Rp 59.000';
  const userIsPro = isProUser(profile);

  return (
    <main className="subpage-wrap">
      {/* Banner Header Biru */}
      <section className="subpage-hero">
        <div className="subpage-hero-inner">
          <span className="subpage-kicker">PAKET LANGGANAN ARTICALL</span>
          <h1>Sederhanakan Produksi Konten Berita Redaksi Anda</h1>
          <p>
            Pilih paket yang sesuai dengan ritme publikasi tim Anda—mulai dari akun Gratis (3 generasi) hingga akses Pro Unlimited untuk ruang redaksi aktif.
          </p>
        </div>

        <div className="billing-toggle" role="group" aria-label="Siklus penagihan">
          <button
            type="button"
            className={!yearly ? 'b-pill on' : 'b-pill'}
            onClick={() => setYearly(false)}
          >
            Bulanan
          </button>
          <button
            type="button"
            className={yearly ? 'b-pill on' : 'b-pill'}
            onClick={() => setYearly(true)}
          >
            Tahunan <em>Hemat 20%</em>
          </button>
        </div>
      </section>

      {/* Dua Kartu Paket */}
      <section className="pricing-grid">
        {/* Paket 1: Gratis */}
        <article className="pcard">
          <div className="pcard-top">
            <div className="pcard-badges">
              <span className="t-badge">Starter</span>
              {profile && !userIsPro && <span className="t-badge save">✓ Paket Aktif Anda</span>}
            </div>
            <h2>Gratis</h2>
            <p className="pcard-desc">
              Cocok untuk mencoba langsung alur kerja Articall, tugas kuliah, atau produksi konten sesekali.
            </p>
            <div className="price-row">
              <strong>Rp 0</strong>
              <span>/ selamanya</span>
            </div>
          </div>

          <ul className="pcard-list">
            <li><span>✓</span> <b>Maksimal {FREE_MAX_GENERATIONS} generasi</b> carousel per akun</li>
            <li><span>✓</span> Akses <b>{FREE_BUNDLES_COUNT} Paket Tema</b> &amp; <b>{FREE_LAYOUTS_COUNT} layout dasar</b> (Cover, Isi, Penutup)</li>
            <li><span>✓</span> Deteksi otomatis baris Penulis, Editor, &amp; Layouter</li>
            <li><span>✓</span> <b>Auto-Save &amp; Simpan proyek Unlimited</b> ke cloud Supabase</li>
            <li><span>✓</span> Unduh slide satu per satu (JPG / PNG 1080×1350)</li>
          </ul>

          <button type="button" className="btn ghost-choice full-w" onClick={onStartFree}>
            <b>{profile && !userIsPro ? 'Lanjutkan Buat Carousel →' : 'Mulai Gunakan Gratis →'}</b>
          </button>
        </article>

        {/* Paket 2: Pro Unlimited */}
        <article className="pcard featured">
          <div className="pcard-top">
            <div className="pcard-badges">
              <span className="t-badge pri">Direkomendasikan</span>
              {userIsPro && <span className="t-badge save">✓ Paket Aktif Anda</span>}
              {yearly && <span className="t-badge save">Tagihan Rp 564.000 / tahun</span>}
            </div>
            <h2>Pro Unlimited</h2>
            <p className="pcard-desc">
              Untuk pers mahasiswa, portal media digital, dan kreator berita yang membutuhkan generasi &amp; template penuh tanpa batas.
            </p>
            <div className="price-row">
              <strong>{proPrice}</strong>
              <span>/ bulan</span>
            </div>
          </div>

          <ul className="pcard-list">
            <li><span>✦</span> <b>Generasi Tanpa Batas (Unlimited)</b> untuk Mode 1 &amp; Mode 2 AI</li>
            <li><span>✦</span> Akses penuh <b>Semua {TOTAL_BUNDLES} Paket Tema</b> &amp; <b>{TOTAL_LAYOUTS} Layout Kanvas</b></li>
            <li><span>✦</span> Unduh seluruh slide sekaligus dalam bundel <b>ZIP</b></li>
            <li><span>✦</span> Kustomisasi palet warna, font kustom, &amp; logo brand penuh</li>
            <li><span>✦</span> Auto-Save &amp; Simpan proyek Unlimited + riwayat log sistem AI</li>
          </ul>

          <button
            type="button"
            className="btn primary big-choice full-w"
            onClick={() => (userIsPro ? onStartFree() : setDemoNotice(true))}
          >
            <b>{userIsPro ? '✓ Anda Sudah Pro Unlimited →' : 'Pilih Pro Unlimited'}</b>
          </button>
        </article>
      </section>

      {/* Tabel Perbandingan Fitur Lengkap */}
      <section className="catalog-sec">
        <div className="catalog-head">
          <div>
            <h2>Perbandingan Fitur Lengkap</h2>
            <p>Rincian cakupan fitur antara paket Gratis dan Pro Unlimited.</p>
          </div>
        </div>

        <div className="compare-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Fitur &amp; Kapabilitas</th>
                <th>Gratis</th>
                <th className="pro-col">Pro Unlimited</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row, idx) => (
                <tr key={idx}>
                  <td>{row.feature}</td>
                  <td>{row.free}</td>
                  <td className="pro-col">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ Singkat */}
      <section className="catalog-sec faq-sec">
        <div className="catalog-head">
          <div>
            <h2>Pertanyaan Umum (FAQ)</h2>
            <p>Informasi seputar kuota generasi, batasan template, dan status langganan.</p>
          </div>
        </div>

        <div className="faq-list">
          {FAQS.map((item, i) => {
            const isOpen = openFaq === i;
            return (
              <div key={i} className={`faq-item${isOpen ? ' open' : ''}`}>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : i)}
                >
                  <span>{item.q}</span>
                  <i>{isOpen ? '−' : '+'}</i>
                </button>
                {isOpen && <p className="faq-a">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal Info "Segera Hadir / Mode Demo" */}
      {demoNotice && (
        <div className="modal-bg" onClick={() => setDemoNotice(false)}>
          <div className="modal" role="dialog" aria-modal="true" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>🚀 Segera Hadir · Aktivasi Pro Unlimited</h3>
                <p>Informasi paket Pro Unlimited ({proPrice} / bulan)</p>
              </div>
              <button type="button" className="close" onClick={() => setDemoNotice(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <div className="info-item">
                <b>Integrasi Pembayaran Otomatis Segera Hadir</b>
                <p>
                  Gerbang pembayaran otomatis sedang disiapkan untuk rilis publik berikutnya.
                  Untuk keperluan pengujian &amp; presentasi, <b>Admin redaksi</b> dapat mengaktifkan paket <b>Pro Unlimited</b> secara langsung melalui <b>Panel Admin</b> di halaman <b>Akun</b>!
                </p>
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn ghost-pill" onClick={() => setDemoNotice(false)}>
                Tutup
              </button>
              <button
                type="button"
                className="btn primary pill-cta"
                onClick={() => {
                  setDemoNotice(false);
                  onStartFree();
                }}
              >
                Kembali ke Komposer →
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
