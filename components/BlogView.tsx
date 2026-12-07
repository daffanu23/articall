'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BlogCategory,
  BlogPost,
  DEFAULT_BLOG_POSTS,
  formatIndonesianDate,
  loadCustomBlogPosts,
  saveCustomBlogPosts,
} from '@/lib/blogStore';

const ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN || '2026';
const CATEGORIES: ('Semua' | BlogCategory)[] = ['Semua', 'Update Fitur', 'Rilis Sistem', 'Pengumuman'];

export default function BlogView({ onToast }: { onToast: (msg: string) => void }) {
  const [customPosts, setCustomPosts] = useState<BlogPost[]>([]);
  const [catFilter, setCatFilter] = useState<'Semua' | BlogCategory>('Semua');
  const [activePostId, setActivePostId] = useState<string | null>(null);

  // State autentikasi PIN Admin & modal form kirim update
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showWriteModal, setShowWriteModal] = useState(false);

  // State form artikel baru
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BlogCategory>('Update Fitur');
  const [author, setAuthor] = useState('Tim Pengembang Articall');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [formErr, setFormErr] = useState('');

  useEffect(() => {
    setCustomPosts(loadCustomBlogPosts());
    if (typeof window !== 'undefined' && window.sessionStorage.getItem('articall_admin_ok') === '1') {
      setAdminUnlocked(true);
    }
  }, []);

  const allPosts = useMemo(() => [...customPosts, ...DEFAULT_BLOG_POSTS], [customPosts]);

  const filteredPosts = useMemo(
    () => (catFilter === 'Semua' ? allPosts : allPosts.filter(p => p.category === catFilter)),
    [allPosts, catFilter],
  );

  const activePost = useMemo(
    () => (activePostId ? allPosts.find(p => p.id === activePostId) ?? null : null),
    [allPosts, activePostId],
  );

  const handleClickWrite = () => {
    if (adminUnlocked) {
      setFormErr('');
      setShowWriteModal(true);
    } else {
      setPinInput('');
      setPinError('');
      setShowPinModal(true);
    }
  };

  const handleVerifyPin = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setAdminUnlocked(true);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('articall_admin_ok', '1');
      }
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
      setShowWriteModal(true);
      onToast('Mode Admin aktif — silakan tulis update baru');
    } else {
      setPinError('Kode PIN Admin tidak sesuai.');
    }
  };

  const handleLockAdmin = () => {
    setAdminUnlocked(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('articall_admin_ok');
    }
    onToast('Mode Admin dikunci kembali');
  };

  const handlePublish = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setFormErr('Judul dan isi artikel wajib diisi.');
      return;
    }

    const paragraphs = content
      .split(/\n\s*\n|\n/)
      .map(p => p.trim())
      .filter(Boolean);

    const wordTotal = content.trim().split(/\s+/).length;
    const readMin = Math.max(1, Math.round(wordTotal / 160));

    const newPost: BlogPost = {
      id: `post-${Date.now()}`,
      title: title.trim(),
      category,
      date: formatIndonesianDate(),
      author: author.trim() || 'Admin Articall',
      readTime: `${readMin} mnt baca`,
      summary: summary.trim() || (paragraphs[0]?.slice(0, 160) ?? '') + (paragraphs[0] && paragraphs[0].length > 160 ? '…' : ''),
      paragraphs,
      isCustom: true,
    };

    const nextCustom = [newPost, ...customPosts];
    setCustomPosts(nextCustom);
    saveCustomBlogPosts(nextCustom);

    setTitle('');
    setSummary('');
    setContent('');
    setFormErr('');
    setShowWriteModal(false);
    setActivePostId(newPost.id);
    onToast('Artikel update berhasil dipublikasikan!');
  };

  const handleDeleteCustom = (id: string) => {
    const nextCustom = customPosts.filter(p => p.id !== id);
    setCustomPosts(nextCustom);
    saveCustomBlogPosts(nextCustom);
    if (activePostId === id) setActivePostId(null);
    onToast('Artikel update dihapus');
  };

  // ===== Tampilan Baca Penuh Artikel =====
  if (activePost) {
    return (
      <main className="subpage-wrap">
        <article className="blog-reader">
          <div className="reader-topbar">
            <button type="button" className="btn ghost-pill" onClick={() => setActivePostId(null)}>
              ← Kembali ke Daftar Update
            </button>
            {adminUnlocked && activePost.isCustom && (
              <button
                type="button"
                className="btn ghost-pill danger"
                onClick={() => handleDeleteCustom(activePost.id)}
              >
                🗑 Hapus Artikel Ini
              </button>
            )}
          </div>

          <header className="reader-head">
            <div className="tcard-tags">
              <span className="t-badge pri">{activePost.category}</span>
              <span className="t-badge">{activePost.date}</span>
              <span className="t-badge">{activePost.readTime}</span>
            </div>
            <h1>{activePost.title}</h1>
            <p className="reader-author">Ditulis oleh <b>{activePost.author}</b></p>
          </header>

          <div className="reader-content">
            {activePost.paragraphs.map((par, idx) => (
              <p key={idx}>{par}</p>
            ))}
          </div>
        </article>
      </main>
    );
  }

  // ===== Tampilan Daftar Kartu Blog / Changelog =====
  return (
    <main className="subpage-wrap">
      <section className="subpage-hero">
        <div className="subpage-hero-inner">
          <span className="subpage-kicker">BLOG &amp; CATATAN PEMBARUAN</span>
          <h1>Kabar Terbaru &amp; Pembaruan Sistem Articall</h1>
          <p>
            Ikuti perkembangan fitur terbaru, catatan rilis versi, dan pembaruan peningkatan mesin AI dari tim pengembang kami.
          </p>
        </div>

        <div className="tpl-filter-bar">
          <div className="tpl-filter-cats" role="tablist" aria-label="Kategori blog">
            {CATEGORIES.map(c => (
              <button
                key={c}
                type="button"
                className={catFilter === c ? 'f-pill on' : 'f-pill'}
                onClick={() => setCatFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="tpl-filter-right">
            {adminUnlocked && (
              <button type="button" className="m-pill" onClick={handleLockAdmin} title="Kunci kembali sesi admin">
                🔓 Admin Aktif (Kunci)
              </button>
            )}
            <button type="button" className="create-btn blog-write-btn" onClick={handleClickWrite}>
              ＋ Tulis Update
            </button>
          </div>
        </div>
      </section>

      <section className="catalog-sec">
        <div className="blog-grid">
          {filteredPosts.map(post => (
            <article key={post.id} className="blog-card" onClick={() => setActivePostId(post.id)}>
              <div className="blog-card-top">
                <div className="tcard-tags">
                  <span className="t-badge pri">{post.category}</span>
                  <span className="t-badge">{post.date}</span>
                </div>
                <h3>{post.title}</h3>
                <p>{post.summary}</p>
              </div>

              <div className="blog-card-foot">
                <span className="blog-meta">{post.author} · {post.readTime}</span>
                <div className="blog-foot-btns" onClick={e => e.stopPropagation()}>
                  {adminUnlocked && post.isCustom && (
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => handleDeleteCustom(post.id)}
                    >
                      Hapus
                    </button>
                  )}
                  <button type="button" className="btn ghost-pill" onClick={() => setActivePostId(post.id)}>
                    Baca →
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Modal PIN Admin */}
      {showPinModal && (
        <div className="modal-bg" onClick={() => setShowPinModal(false)}>
          <form className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()} onSubmit={handleVerifyPin}>
            <div className="modal-head">
              <div>
                <h3>🔒 Verifikasi Admin Blog</h3>
                <p>Masukkan kode PIN Admin untuk mengirim pembaruan artikel</p>
              </div>
              <button type="button" className="close" onClick={() => setShowPinModal(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <label className="f">
                <span className="field-label">Kode PIN Admin</span>
                <input
                  type="password"
                  autoFocus
                  value={pinInput}
                  placeholder="Masukkan PIN…"
                  onChange={e => { setPinInput(e.target.value); setPinError(''); }}
                />
              </label>
              {pinError && <p className="warn" style={{ marginTop: 8 }}>⚠ {pinError}</p>}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn ghost-pill" onClick={() => setShowPinModal(false)}>Batal</button>
              <button type="submit" className="btn primary pill-cta">Buka Form Tulis →</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tulis Artikel / Update Baru */}
      {showWriteModal && (
        <div className="modal-bg" onClick={() => setShowWriteModal(false)}>
          <form className="modal" style={{ maxWidth: 660 }} onClick={e => e.stopPropagation()} onSubmit={handlePublish}>
            <div className="modal-head">
              <div>
                <h3>✍️ Tulis Artikel / Update Baru</h3>
                <p>Publikasikan pengumuman rilis atau pembaruan fitur ke halaman Blog</p>
              </div>
              <button type="button" className="close" onClick={() => setShowWriteModal(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <div className="write-grid-2">
                <label className="f">
                  <span className="field-label">Kategori</span>
                  <select value={category} onChange={e => setCategory(e.target.value as BlogCategory)}>
                    <option value="Update Fitur">Update Fitur</option>
                    <option value="Rilis Sistem">Rilis Sistem</option>
                    <option value="Pengumuman">Pengumuman</option>
                  </select>
                </label>
                <label className="f">
                  <span className="field-label">Penulis / Divisi</span>
                  <input
                    type="text"
                    value={author}
                    placeholder="Tim Pengembang Articall"
                    onChange={e => setAuthor(e.target.value)}
                  />
                </label>
              </div>

              <label className="f">
                <span className="field-label">Judul Pembaruan</span>
                <input
                  type="text"
                  value={title}
                  placeholder="Mis. Pembaruan Fitur Ekspor Kualitas Tinggi v1.2"
                  onChange={e => setTitle(e.target.value)}
                />
              </label>

              <label className="f">
                <span className="field-label">Ringkasan Singkat (Opsional)</span>
                <input
                  type="text"
                  value={summary}
                  placeholder="Satu kalimat ringkas yang tampil di kartu daftar blog…"
                  onChange={e => setSummary(e.target.value)}
                />
              </label>

              <label className="f" style={{ marginBottom: 0 }}>
                <span className="field-label">Isi Artikel Lengkap</span>
                <textarea
                  rows={8}
                  value={content}
                  placeholder="Tulis isi pembaruan di sini (pisahkan antarparagraf dengan baris baru)…"
                  onChange={e => setContent(e.target.value)}
                />
              </label>

              {formErr && <p className="warn" style={{ marginTop: 10 }}>⚠ {formErr}</p>}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn ghost-pill" onClick={() => setShowWriteModal(false)}>Batal</button>
              <button type="submit" className="btn primary pill-cta">Publikasikan Update</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
