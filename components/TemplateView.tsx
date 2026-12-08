'use client';
import { useMemo, useState } from 'react';
import { Brand, PAGE_TYPE_BADGE, PageType, Slide, TEMPLATES } from '@/lib/types';
import {
  ActiveTemplatePreset,
  CAROUSEL_BUNDLES,
  CarouselBundle,
  SINGLE_LAYOUT_ITEMS,
  SingleTemplateItem,
} from '@/lib/templateCatalog';
import { isBundlePro, isTemplatePro } from '@/lib/planLimits';
import SlideThumb from './SlideThumb';

type CategoryFilter = 'all' | 'bundle' | 'cover' | 'isi' | 'penutup';
type MoodFilter = 'all' | 'dark' | 'light';

type PreviewTarget =
  | { kind: 'bundle'; bundle: CarouselBundle }
  | { kind: 'single'; item: SingleTemplateItem };

export default function TemplateView({
  brand,
  rev,
  activePreset,
  isPro,
  onUseForArticle,
  onEditDirectly,
  onRequireUpgrade,
}: {
  brand: Brand;
  rev: number;
  activePreset: ActiveTemplatePreset | null;
  isPro: boolean;
  onUseForArticle: (preset: ActiveTemplatePreset) => void;
  onEditDirectly: (slides: Slide[], startIdx?: number) => void;
  onRequireUpgrade: (reason: string) => void;
}) {
  const [cat, setCat] = useState<CategoryFilter>('all');
  const [mood, setMood] = useState<MoodFilter>('all');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [singleMood, setSingleMood] = useState<'dark' | 'light'>('dark');

  const q = query.trim().toLowerCase();

  const filteredBundles = useMemo(() => {
    if (cat !== 'all' && cat !== 'bundle') return [];
    return CAROUSEL_BUNDLES.filter(b => {
      if (mood !== 'all' && b.mode !== mood) return false;
      if (q && !`${b.name} ${b.subtitle} ${b.paletteLabel} ${b.fontLabel}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cat, mood, q]);

  const filteredSingles = useMemo(() => {
    if (cat === 'bundle') return [];
    return SINGLE_LAYOUT_ITEMS.filter(it => {
      if (cat !== 'all' && it.pageType !== cat) return false;
      if (q && !`${it.name} ${it.subtitle} ${it.pageType}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cat, q]);

  const displayMoodForSingle: 'dark' | 'light' = mood === 'light' ? 'light' : 'dark';

  const openBundlePreview = (bundle: CarouselBundle) => {
    setPreview({ kind: 'bundle', bundle });
    setPreviewIdx(0);
  };

  const openSinglePreview = (item: SingleTemplateItem) => {
    setSingleMood(displayMoodForSingle);
    setPreview({ kind: 'single', item });
    setPreviewIdx(0);
  };

  const badgeForType = (pt: PageType) =>
    pt === 'cover' ? 'Cover' : pt === 'isi' ? 'Halaman Isi' : 'Penutup';

  const startIdxForType = (pt: PageType) => (pt === 'cover' ? 0 : pt === 'isi' ? 1 : 2);

  return (
    <main className="subpage-wrap">
      {/* Banner Header Biru Membulat */}
      <section className="subpage-hero">
        <div className="subpage-hero-inner">
          <span className="subpage-kicker">GALERI TEMPLATE 4:5</span>
          <h1>Cari Gaya Visual yang Pas Buat Ide Kamu</h1>
          <p>
            Pilih paket tema siap pakai dari pembuka sampai penutup, atau comot layout satuan yang paling cocok sama gaya ceritamu.
          </p>
        </div>

        {/* Baris Pencarian & Filter */}
        <div className="tpl-filter-bar">
          <div className="tpl-filter-cats" role="tablist" aria-label="Filter kategori template">
            {([
              ['all', 'Semua'],
              ['bundle', `Paket Tema (${CAROUSEL_BUNDLES.length})`],
              ['cover', `Cover (${TEMPLATES.cover.length})`],
              ['isi', `Halaman Isi (${TEMPLATES.isi.length})`],
              ['penutup', `Penutup (${TEMPLATES.penutup.length})`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={cat === id ? 'f-pill on' : 'f-pill'}
                onClick={() => setCat(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="tpl-filter-right">
            <div className="tpl-mood-group" aria-label="Filter nuansa warna">
              {([
                ['all', 'Semua Nuansa'],
                ['dark', '🌙 Gelap'],
                ['light', '☀️ Terang'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={mood === id ? 'm-pill on' : 'm-pill'}
                  onClick={() => setMood(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="tpl-search"
              value={query}
              placeholder="Cari template atau font…"
              onChange={e => setQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Seksi 1: Paket Tema Carousel */}
      {filteredBundles.length > 0 && (
        <section className="catalog-sec">
          <div className="catalog-head">
            <div>
              <h2>Paket Tema Siap Pakai</h2>
              <p>Satu set lengkap berisi warna, font, dan urutan layout dari slide pertama sampai terakhir.</p>
            </div>
          </div>

          <div className="bundle-grid">
            {filteredBundles.map(b => {
              const isSelected = activePreset?.id === b.preset.id;
              const bundlePro = isBundlePro(b.id);
              const locked = !isPro && bundlePro;
              return (
                <article key={b.id} className={`tcard bundle-card${isSelected ? ' selected' : ''}${locked ? ' pro-locked' : ''}`}>
                  <div className="bundle-fan" onClick={() => openBundlePreview(b)} role="button" tabIndex={0}
                    onKeyDown={e => { if (e.key === 'Enter') openBundlePreview(b); }}>
                    <div className="fan-main">
                      <SlideThumb slide={b.slides[0]} brand={brand} w={210} rev={rev} />
                    </div>
                    <div className="fan-side">
                      {b.slides.slice(1, 3).map((sl, idx) => (
                        <div key={sl.id} className="fan-mini">
                          <SlideThumb slide={sl} brand={brand} w={98} rev={rev} />
                          <span>Slide {idx + 2}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="tcard-body">
                    <div className="tcard-tags">
                      {bundlePro ? (
                        <span className="pro-tag">{locked ? '👑 PRO' : '✦ PRO'}</span>
                      ) : (
                        <span className="t-badge save">GRATIS</span>
                      )}
                      <span className="t-badge pri">{b.slides.length} Slide Utuh</span>
                      <span className="t-badge">{b.mode === 'dark' ? '🌙 Gelap' : '☀️ Terang'}</span>
                      <span className="t-badge">{b.fontLabel}</span>
                    </div>
                    <h3>{b.name}</h3>
                    <p>{b.subtitle}</p>
                    <div className="tcard-actions">
                      <button type="button" className="btn ghost-pill" onClick={() => openBundlePreview(b)}>
                        👁 Preview Slide
                      </button>
                      {locked ? (
                        <button
                          type="button"
                          className="btn pro-lock-btn pill-cta"
                          onClick={() => onRequireUpgrade(`Paket tema "${b.name}" tersedia khusus untuk pengguna Pro Unlimited.`)}
                        >
                          🔒 Khusus Pro
                        </button>
                      ) : (
                        <button type="button" className="btn primary pill-cta" onClick={() => onUseForArticle(b.preset)}>
                          Pakai Paket →
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Seksi 2: Layout Kanvas per Slide */}
      {filteredSingles.length > 0 && (
        <section className="catalog-sec">
          <div className="catalog-head">
            <div>
              <h2>Layout Satuan per Halaman</h2>
              <p>Mau atur per halaman? Pilih gaya tata letak Cover, Isi, atau Penutup favoritmu ({displayMoodForSingle === 'light' ? 'Nuansa Terang' : 'Nuansa Gelap'}).</p>
            </div>
          </div>

          <div className="single-grid">
            {filteredSingles.map(it => {
              const demoSlide = displayMoodForSingle === 'light' ? it.lightSlide : it.darkSlide;
              const tplPro = isTemplatePro(it.pageType, it.templateId);
              const locked = !isPro && tplPro;
              return (
                <article key={it.id} className={`tcard single-card${locked ? ' pro-locked' : ''}`}>
                  <div className="single-thumb" onClick={() => openSinglePreview(it)} role="button" tabIndex={0}
                    onKeyDown={e => { if (e.key === 'Enter') openSinglePreview(it); }}>
                    <SlideThumb slide={demoSlide} brand={brand} w={220} rev={rev} />
                    <span className={`type-pill tp-${it.pageType}`}>{badgeForType(it.pageType)}</span>
                    {tplPro && (
                      <span className="thumb-pro-pill">{locked ? '👑 PRO' : '✦ PRO'}</span>
                    )}
                  </div>
                  <div className="tcard-body">
                    <div className="tcard-tags">
                      {tplPro ? (
                        <span className="pro-tag">{locked ? '👑 PRO' : '✦ PRO'}</span>
                      ) : (
                        <span className="t-badge save">GRATIS</span>
                      )}
                      <span className="t-badge">{it.hasPhoto ? '📷 Foto' : '📝 Teks'}</span>
                    </div>
                    <h3>{it.name}</h3>
                    <p>{it.subtitle}</p>
                    <div className="tcard-actions">
                      <button type="button" className="btn ghost-pill" onClick={() => openSinglePreview(it)}>
                        {locked ? '👁 Preview (Pro)' : 'Preview & Pilih'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {filteredBundles.length === 0 && filteredSingles.length === 0 && (
        <div className="empty-catalog">
          <p>Tidak ada template yang cocok dengan kata kunci <b>&ldquo;{query}&rdquo;</b>.</p>
          <button type="button" className="btn ghost-pill" onClick={() => { setQuery(''); setCat('all'); setMood('all'); }}>
            Reset Filter
          </button>
        </div>
      )}

      {/* Modal Preview Besar Interaktif */}
      {preview && (
        <div className="modal-bg" onClick={() => setPreview(null)}>
          <div className="modal preview-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>{preview.kind === 'bundle' ? preview.bundle.name : `${badgeForType(preview.item.pageType)} · ${preview.item.name}`}</h3>
                <p>{preview.kind === 'bundle' ? preview.bundle.subtitle : preview.item.subtitle}</p>
              </div>
              <button type="button" className="close" onClick={() => setPreview(null)} aria-label="Tutup">×</button>
            </div>

            <div className="modal-body preview-modal-grid">
              <div className="preview-canvas-col">
                {preview.kind === 'bundle' ? (
                  <>
                    <div className="preview-big-frame">
                      <SlideThumb slide={preview.bundle.slides[previewIdx]} brand={brand} w={320} rev={rev} />
                    </div>
                    <div className="stage-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="sbtn"
                        disabled={previewIdx === 0}
                        onClick={() => setPreviewIdx(i => Math.max(0, i - 1))}
                      >
                        &lt; Prev
                      </button>
                      <span className="crumb">
                        Slide {previewIdx + 1} / {preview.bundle.slides.length} · {PAGE_TYPE_BADGE[preview.bundle.slides[previewIdx].type]}
                      </span>
                      <button
                        type="button"
                        className="sbtn"
                        disabled={previewIdx === preview.bundle.slides.length - 1}
                        onClick={() => setPreviewIdx(i => Math.min(preview.bundle.slides.length - 1, i + 1))}
                      >
                        Next &gt;
                      </button>
                    </div>
                    <div className="preview-mini-row">
                      {preview.bundle.slides.map((sl, idx) => (
                        <button
                          key={sl.id}
                          type="button"
                          className={idx === previewIdx ? 'pmini on' : 'pmini'}
                          onClick={() => setPreviewIdx(idx)}
                        >
                          <SlideThumb slide={sl} brand={brand} w={62} rev={rev} />
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="preview-big-frame">
                      <SlideThumb
                        slide={singleMood === 'light' ? preview.item.lightSlide : preview.item.darkSlide}
                        brand={brand}
                        w={320}
                        rev={rev}
                      />
                    </div>
                    <div className="stage-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className={singleMood === 'dark' ? 'sbtn' : 'sbtn ghost'}
                        onClick={() => setSingleMood('dark')}
                      >
                        🌙 Pratinjau Gelap
                      </button>
                      <button
                        type="button"
                        className={singleMood === 'light' ? 'sbtn' : 'sbtn ghost'}
                        onClick={() => setSingleMood('light')}
                      >
                        ☀️ Pratinjau Terang
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="preview-info-col">
                <div className="info-item">
                  <b>Spesifikasi Template</b>
                  {preview.kind === 'bundle' ? (
                    <ul className="spec-list">
                      <li><span>Jumlah Halaman</span><b>{preview.bundle.slides.length} Slide (Cover, Isi, Penutup)</b></li>
                      <li><span>Palet Warna</span><b>{preview.bundle.paletteLabel} ({preview.bundle.mode === 'dark' ? 'Gelap' : 'Terang'})</b></li>
                      <li><span>Pasangan Font</span><b>{preview.bundle.fontLabel}</b></li>
                      <li><span>Ukuran Kanvas</span><b>1080 × 1350 px (Portrait 4:5)</b></li>
                    </ul>
                  ) : (
                    <ul className="spec-list">
                      <li><span>Jenis Halaman</span><b>{badgeForType(preview.item.pageType)}</b></li>
                      <li><span>Dukungan Foto</span><b>{preview.item.hasPhoto ? 'Ya (Zoom & Geser)' : 'Fokus Tipografi Teks'}</b></li>
                      <li><span>Nuansa Dipilih</span><b>{singleMood === 'dark' ? 'Navy Gelap' : 'Snow Terang'}</b></li>
                      <li><span>Ukuran Kanvas</span><b>1080 × 1350 px (Portrait 4:5)</b></li>
                    </ul>
                  )}
                </div>

                {(() => {
                  const previewLocked =
                    !isPro &&
                    (preview.kind === 'bundle'
                      ? isBundlePro(preview.bundle.id)
                      : isTemplatePro(preview.item.pageType, preview.item.templateId));

                  const previewLabel =
                    preview.kind === 'bundle'
                      ? `Paket tema "${preview.bundle.name}"`
                      : `Layout "${preview.item.name}"`;

                  if (previewLocked) {
                    return (
                      <div className="preview-cta-stack">
                        <div className="pro-lock-callout">
                          <b>🔒 Khusus Paket Pro Unlimited</b>
                          <p>
                            {previewLabel} bisa Anda tinjau sekarang, namun penggunaannya (terapkan ke artikel &amp; edit di Editor) hanya terbuka untuk akun <b>Pro Unlimited</b>.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn primary big-choice"
                          onClick={() => {
                            setPreview(null);
                            onRequireUpgrade(`${previewLabel} tersedia khusus untuk pengguna Pro Unlimited.`);
                          }}
                        >
                          <b>👑 Upgrade ke Pro Unlimited</b>
                          <small>Buka semua {CAROUSEL_BUNDLES.length} Paket Tema, {SINGLE_LAYOUT_ITEMS.length} Layout, &amp; Generasi Tanpa Batas</small>
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="preview-cta-stack">
                      <button
                        type="button"
                        className="btn primary big-choice"
                        onClick={() => {
                          const preset = preview.kind === 'bundle'
                            ? preview.bundle.preset
                            : preview.item.makePreset(singleMood);
                          setPreview(null);
                          onUseForArticle(preset);
                        }}
                      >
                        <b>✨ Pakai untuk Artikel Baru</b>
                        <small>Buka Komposer dengan gaya template ini terkunci untuk naskah Anda</small>
                      </button>

                      <button
                        type="button"
                        className="btn ghost-choice"
                        onClick={() => {
                          if (preview.kind === 'bundle') {
                            const cloned = preview.bundle.slides.map(sl => ({
                              ...sl,
                              id: `${sl.id}_c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              custom: { ...sl.custom },
                              credits: sl.credits.map(c => ({ ...c })),
                              byType: {
                                cover: { ...sl.byType.cover },
                                isi: { ...sl.byType.isi },
                                penutup: { ...sl.byType.penutup },
                              },
                            }));
                            setPreview(null);
                            onEditDirectly(cloned, 0);
                          } else {
                            const slides = preview.item.makeEditorSlides(singleMood);
                            const startIdx = startIdxForType(preview.item.pageType);
                            setPreview(null);
                            onEditDirectly(slides, startIdx);
                          }
                        }}
                      >
                        <b>✏️ Edit Langsung di Editor</b>
                        <small>Langsung kustomisasi teks, foto, &amp; warna dari contoh template ini</small>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
