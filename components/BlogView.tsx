'use client';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BlogCategory,
  BlogPost,
  DEFAULT_BLOG_POSTS,
} from '@/lib/blogStore';
import {
  UserProfile,
  createBlogPostDb,
  deleteBlogPostDb,
  fetchBlogPostsDb,
} from '@/lib/db';

const CATEGORIES: ('Semua' | BlogCategory)[] = ['Semua', 'Update Fitur', 'Rilis Sistem', 'Pengumuman'];

export default function BlogView({
  profile,
  onOpenAuth,
  onToast,
}: {
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState<'Semua' | BlogCategory>('Semua');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [showWriteModal, setShowWriteModal] = useState(false);

  // State form artikel baru
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BlogCategory>('Update Fitur');
  const [author, setAuthor] = useState('Tim Pengembang Articall');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [formErr, setFormErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await fetchBlogPostsDb();
      setPosts(rows.length > 0 ? rows : DEFAULT_BLOG_POSTS);
    } catch {
      setPosts(DEFAULT_BLOG_POSTS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (profile?.full_name) {
      setAuthor(profile.full_name);
    }
  }, [profile]);

  const filteredPosts = useMemo(
    () => (catFilter === 'Semua' ? posts : posts.filter(p => p.category === catFilter)),
    [posts, catFilter],
  );

  const activePost = useMemo(
    () => (activePostId ? posts.find(p => p.id === activePostId) ?? null : null),
    [posts, activePostId],
  );

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !isAdmin) return;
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
    const autoSummary =
      summary.trim() ||
      (paragraphs[0]?.slice(0, 160) ?? '') + (paragraphs[0] && paragraphs[0].length > 160 ? '…' : '');

    setSubmitting(true);
    setFormErr('');
    try {
      const created = await createBlogPostDb({
        authorId: profile.id,
        title: title.trim(),
        category,
        authorName: author.trim() || profile.full_name || 'Admin Articall',
        readTime: `${readMin} mnt baca`,
        summary: autoSummary,
        paragraphs,
      });
      setPosts(prev => [created, ...prev]);
      setTitle('');
      setSummary('');
      setContent('');
      setShowWriteModal(false);
      setActivePostId(created.id);
      onToast('Artikel update tersimpan ke database Supabase!');
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Gagal menerbitkan artikel.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePost = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteBlogPostDb(id);
      setPosts(prev => prev.filter(p => p.id !== id));
      if (activePostId === id) setActivePostId(null);
      onToast('Artikel update dihapus dari database');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus artikel.');
    }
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
            {isAdmin && activePost.isCustom && (
              <button
                type="button"
                className="btn ghost-pill danger"
                onClick={() => handleDeletePost(activePost.id)}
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
            Ikuti perkembangan fitur terbaru, catatan rilis versi, dan pembaruan peningkatan mesin AI langsung dari database Supabase kami.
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
            {isAdmin ? (
              <button
                type="button"
                className="create-btn blog-write-btn"
                onClick={() => {
                  setFormErr('');
                  setShowWriteModal(true);
                }}
              >
                ＋ Tulis Update
              </button>
            ) : !profile ? (
              <button type="button" className="m-pill" onClick={onOpenAuth}>
                🔒 Masuk sebagai Admin
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="catalog-sec">
        {loading ? (
          <div className="empty-catalog"><p>Memuat artikel dari Supabase…</p></div>
        ) : (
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
                    {isAdmin && post.isCustom && (
                      <button
                        type="button"
                        className="btn small danger"
                        onClick={() => handleDeletePost(post.id)}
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
        )}
      </section>

      {/* Modal Tulis Artikel / Update Baru (Khusus Admin) */}
      {showWriteModal && isAdmin && (
        <div className="modal-bg" onClick={() => setShowWriteModal(false)}>
          <form className="modal" style={{ maxWidth: 660 }} onClick={e => e.stopPropagation()} onSubmit={handlePublish}>
            <div className="modal-head">
              <div>
                <h3>✍️ Tulis Artikel / Update Baru</h3>
                <p>Dipublikasikan langsung ke database Supabase untuk semua pengunjung Web &amp; APK</p>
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
              <button type="submit" className="btn primary pill-cta" disabled={submitting}>
                {submitting ? 'Menyimpan…' : 'Publikasikan Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
