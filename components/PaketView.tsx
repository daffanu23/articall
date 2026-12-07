'use client';
import { useState } from 'react';

const COMPARISON_ROWS: { feature: string; free: string; pro: string }[] = [
  { feature: 'Mode 1 · Konversi Teks Asli (Verbatim 100%)', free: 'Tak terbatas', pro: 'Tak terbatas' },
  { feature: 'Mode 2 · Olah Narasi & Kutipan Gemini AI', free: '3 artikel / hari', pro: 'Unlimited + Prioritas Server' },
  { feature: 'Ekstraksi Kredit Redaksi Otomatis (Penulis/Editor/Layouter)', free: '✓ Termasuk', pro: '✓ Termasuk' },
  { feature: 'Pilihan Tata Letak Kanvas 4:5 (1080×1350)', free: '6 layout dasar', pro: 'Semua 15 layout + Paket Carousel' },
  { feature: 'Palet Warna & Eksplorasi Warna Kustom', free: 'Preset standar', pro: '10 Preset + Warna Kustom Bebas' },
  { feature: 'Tipografi & Upload Font Kustom (.ttf/.otf/.woff2 + Google Fonts)', free: 'Font bawaan', pro: '✓ Bebas upload & Google Fonts' },
  { feature: 'Logo Brand Media Terkunci di Semua Slide', free: '—', pro: '✓ 4 posisi presisi' },
  { feature: 'Format Ekspor Gambar', free: 'JPG per halaman', pro: 'JPG & PNG Lossless + Unduh ZIP' },
  { feature: 'Log Telemetri & Progress Streaming AI Real-Time', free: 'Ringkas', pro: '✓ Penuh + Riwayat Token' },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Apa perbedaan utama paket Gratis dan Pro Unlimited?',
    a: 'Paket Gratis dirancang untuk kebutuhan dasar menggunakan Mode 1 (teks asli tanpa perubahan kata) dan percobaan harian Mode 2 AI. Paket Pro Unlimited membuka kuota Gemini AI tanpa batas, seluruh 15 template & bundel carousel, kustomisasi font/logo brand penuh, serta unduhan serentak format ZIP.',
  },
  {
    q: 'Apakah ukuran gambar yang dihasilkan sudah sesuai standar Instagram terbaru?',
    a: 'Ya. Seluruh halaman diekspor dalam resolusi tinggi 1080 × 1350 piksel (rasio portrait 4:5), ukuran optimal feed Instagram agar ruang baca maksimal di layar ponsel.',
  },
  {
    q: 'Bagaimana sistem pembayaran untuk paket Pro Unlimited?',
    a: 'Saat ini Articall berada pada tahap rilis awal / mode demonstrasi sehingga gerbang pembayaran otomatis segera hadir. Selama masa evaluasi ini, Anda dapat mencoba langsung seluruh fitur editor dan AI secara penuh.',
  },
  {
    q: 'Apakah saya bisa mengganti siklus langganan dari Bulanan ke Tahunan?',
    a: 'Tentu. Saat fitur pembayaran resmi dibuka, pengguna dapat beralih ke paket Tahunan kapan saja untuk menghemat biaya berlangganan sebesar 20%.',
  },
];

export default function PaketView({ onStartFree }: { onStartFree: () => void }) {
  const [yearly, setYearly] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoNotice, setDemoNotice] = useState(false);

  const proPrice = yearly ? 'Rp 47.000' : 'Rp 59.000';

  return (
    <main className="subpage-wrap">
      {/* Banner Header Biru */}
      <section className="subpage-hero">
        <div className="subpage-hero-inner">
          <span className="subpage-kicker">PAKET LANGGANAN ARTICALL</span>
          <h1>Sederhanakan Produksi Konten Berita Redaksi Anda</h1>
          <p>
            Pilih paket yang sesuai dengan ritme publikasi tim Anda—mulai dari pemakaian mandiri gratis hingga akses penuh tanpa batas untuk ruang redaksi aktif.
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
            <span className="t-badge">Starter</span>
            <h2>Gratis</h2>
            <p className="pcard-desc">
              Cocok untuk jurnalis lepas, tugas kuliah, atau mencoba konversi cepat naskah berita ke carousel.
            </p>
            <div className="price-row">
              <strong>Rp 0</strong>
              <span>/ selamanya</span>
            </div>
          </div>

          <ul className="pcard-list">
            <li><span>✓</span> Mode 1 (Teks Asli Verbatim 100%) tanpa batas</li>
            <li><span>✓</span> Kuota percobaan Mode 2 Gemini AI (3 artikel/hari)</li>
            <li><span>✓</span> 6 tata letak dasar Cover, Isi Berita, &amp; Penutup</li>
            <li><span>✓</span> Deteksi otomatis baris Penulis, Editor, &amp; Layouter</li>
            <li><span>✓</span> Ekspor gambar resolusi 1080×1350 (JPG)</li>
          </ul>

          <button type="button" className="btn ghost-choice full-w" onClick={onStartFree}>
            <b>Mulai Gunakan Gratis →</b>
          </button>
        </article>

        {/* Paket 2: Pro Unlimited */}
        <article className="pcard featured">
          <div className="pcard-top">
            <div className="pcard-badges">
              <span className="t-badge pri">Direkomendasikan</span>
              {yearly && <span className="t-badge save">Tagihan Rp 564.000 / tahun</span>}
            </div>
            <h2>Pro Unlimited</h2>
            <p className="pcard-desc">
              Untuk pers mahasiswa, portal media digital, dan kreator berita yang membutuhkan otomasi AI &amp; identitas visual penuh.
            </p>
            <div className="price-row">
              <strong>{proPrice}</strong>
              <span>/ bulan</span>
            </div>
          </div>

          <ul className="pcard-list">
            <li><span>✦</span> <b>Mode 2 Gemini AI Unlimited</b> + prioritas server model</li>
            <li><span>✦</span> Akses penuh <b>15 Layout Kanvas</b> &amp; seluruh <b>Paket Carousel</b></li>
            <li><span>✦</span> Kustomisasi palet warna bebas + penyesuaian kontras otomatis</li>
            <li><span>✦</span> Upload file font kustom (<code>.ttf/.otf/.woff2</code>) &amp; Google Fonts</li>
            <li><span>✦</span> Penyematan logo brand media terkunci di semua halaman</li>
            <li><span>✦</span> Ekspor <b>PNG Lossless</b> &amp; <b>Download Semua (ZIP)</b> sekali klik</li>
          </ul>

          <button type="button" className="btn primary big-choice full-w" onClick={() => setDemoNotice(true)}>
            <b>Pilih Pro Unlimited</b>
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
            <p>Informasi seputar kuota pemrosesan AI, format ekspor, dan status berlangganan.</p>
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
                <h3>🚀 Segera Hadir · Mode Demo Aktif</h3>
                <p>Informasi paket Pro Unlimited ({proPrice} / bulan)</p>
              </div>
              <button type="button" className="close" onClick={() => setDemoNotice(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <div className="info-item">
                <b>Integrasi Pembayaran Segera Hadir</b>
                <p>
                  Sistem pembayaran berlangganan otomatis sedang disiapkan untuk peluncuran publik berikutnya.
                  Selama <b>Mode Demo</b> ini berlangsung, seluruh fitur unggulan <b>Pro Unlimited</b> (Gemini AI, 15 template, font kustom, logo, &amp; ekspor ZIP) sudah dibuka penuh agar dapat langsung Anda uji coba!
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
                Coba Fitur Sekarang →
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
