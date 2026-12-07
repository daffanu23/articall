'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  GenerationLogEntry,
  SavedProject,
  UserPlan,
  UserProfile,
  UserRole,
  deleteProject,
  fetchAllProfilesAdmin,
  fetchMyGenerationLogs,
  fetchMyProjects,
  resetUserQuotaAdmin,
  saveProject,
  updateMyProfile,
  updateUserRolePlanAdmin,
} from '@/lib/db';
import { Brand } from '@/lib/types';
import { getPalette } from '@/lib/palettes';
import { formatIndonesianDate } from '@/lib/blogStore';
import { FREE_MAX_GENERATIONS, isProUser } from '@/lib/planLimits';
import SlideThumb from './SlideThumb';

const AVATAR_COLORS = ['#1877df', '#e63946', '#10b981', '#8b5cf6', '#f59e0b'];

export default function AccountView({
  profile,
  authLoading,
  usedGenerations,
  brand,
  rev,
  onQuotaReset,
  onOpenAuth,
  onSignOut,
  onProfileUpdated,
  onOpenProject,
  onProjectsChange,
  onToast,
}: {
  profile: UserProfile | null;
  authLoading: boolean;
  usedGenerations: number;
  brand: Brand;
  rev: number;
  onQuotaReset: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onProfileUpdated: (next: UserProfile) => void;
  onOpenProject: (proj: SavedProject) => void;
  onProjectsChange?: (projs: SavedProject[]) => void;
  onToast: (msg: string) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [igHandle, setIgHandle] = useState('@akunmedia');
  const [avatarColor, setAvatarColor] = useState('#1877df');
  const [savingProfile, setSavingProfile] = useState(false);

  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [logs, setLogs] = useState<GenerationLogEntry[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name);
    setIgHandle(profile.ig_handle);
    setAvatarColor(profile.avatar_color || '#1877df');
  }, [profile]);

  const loadAccountData = useCallback(async () => {
    if (!profile) return;
    setLoadingData(true);
    try {
      const [projs, genLogs] = await Promise.all([
        fetchMyProjects(profile.id),
        fetchMyGenerationLogs(profile.id),
      ]);
      setProjects(projs);
      onProjectsChange?.(projs);
      setLogs(genLogs);
      if (profile.role === 'admin') {
        const users = await fetchAllProfilesAdmin();
        setAdminUsers(users);
      } else {
        setAdminUsers([]);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat data akun.');
    } finally {
      setLoadingData(false);
    }
  }, [profile, onToast]);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    try {
      const updated = await updateMyProfile(profile.id, {
        full_name: fullName.trim() || profile.email.split('@')[0],
        ig_handle: igHandle.trim() || '@akunmedia',
        avatar_color: avatarColor,
      });
      onProfileUpdated(updated);
      onToast('Profil berhasil diperbarui');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDuplicateProject = async (proj: SavedProject) => {
    if (!profile) return;
    try {
      const copy = await saveProject({
        userId: profile.id,
        title: `${proj.title} (Salinan)`,
        articleText: proj.article_text,
        igHandle: proj.ig_handle,
        slides: proj.slides,
      });
      const next = [copy, ...projects];
      setProjects(next);
      onProjectsChange?.(next);
      onToast('Proyek berhasil diduplikasi');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menduplikasi proyek.');
    }
  };

  const handleDeleteProject = async (proj: SavedProject) => {
    try {
      await deleteProject(proj.id);
      const next = projects.filter(p => p.id !== proj.id);
      setProjects(next);
      onProjectsChange?.(next);
      onToast(`Proyek "${proj.title}" dihapus`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus proyek.');
    }
  };

  const handleAdminUpdateUser = async (
    target: UserProfile,
    patch: Partial<{ role: UserRole; plan: UserPlan }>,
  ) => {
    try {
      const updated = await updateUserRolePlanAdmin(target.id, patch);
      setAdminUsers(prev => prev.map(u => (u.id === target.id ? updated : u)));
      if (profile && target.id === profile.id) {
        onProfileUpdated(updated);
      }
      onToast(`Peran/paket ${updated.full_name || updated.email} diperbarui`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui pengguna.');
    }
  };

  const handleAdminResetQuota = async (target: UserProfile) => {
    try {
      await resetUserQuotaAdmin(target.id);
      if (profile && target.id === profile.id) {
        onQuotaReset();
        setLogs([]);
      }
      onToast(`Kuota generasi ${target.full_name || target.email} direset ke 3/3`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mereset kuota pengguna.');
    }
  };

  if (authLoading) {
    return (
      <main className="subpage-wrap">
        <div className="empty-catalog">
          <p>Memuat sesi akun Supabase…</p>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="subpage-wrap">
        <section className="subpage-hero">
          <div className="subpage-hero-inner">
            <span className="subpage-kicker">AKUN &amp; PENYIMPANAN CLOUD</span>
            <h1>Masuk untuk Menyimpan Proyek Carousel Anda</h1>
            <p>
              Simpan draf slide ke cloud Supabase, atur identitas akun redaksi, lihat riwayat generasi AI, dan kelola hak akses tim Anda.
            </p>
            <div style={{ marginTop: 22 }}>
              <button type="button" className="create-btn" onClick={onOpenAuth}>
                Masuk / Daftar Akun
              </button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const initials = (profile.full_name || profile.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <main className="subpage-wrap">
      <section className="subpage-hero">
        <div className="subpage-hero-inner">
          <span className="subpage-kicker">RUANG KERJA AKUN · SUPABASE</span>
          <h1>Halo, {profile.full_name || profile.email}!</h1>
          <p>
            Kelola profil, akses proyek carousel tersimpan kapan saja dari Web maupun APK Android, serta pantau riwayat pemrosesan AI.
          </p>
        </div>
      </section>

      <section className="catalog-sec account-grid">
        {/* Kartu Profil Saya */}
        <form className="acard" onSubmit={handleSaveProfile}>
          <div className="acard-head">
            <div className="avatar-circle" style={{ background: avatarColor }}>
              {initials}
            </div>
            <div>
              <div className="tcard-tags" style={{ marginBottom: 4 }}>
                <span className={`role-badge ${profile.role === 'admin' ? 'admin' : 'user'}`}>
                  {profile.role === 'admin' ? '👑 ADMIN' : 'USER'}
                </span>
                <span className={`t-badge ${profile.plan === 'pro' ? 'save' : ''}`}>
                  {profile.plan === 'pro' ? 'PRO UNLIMITED' : 'PAKET GRATIS'}
                </span>
              </div>
              <small className="muted">{profile.email}</small>
            </div>
          </div>

          <label className="f">
            <span className="field-label">Nama Lengkap</span>
            <input
              type="text"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
            />
          </label>

          <label className="f">
            <span className="field-label">Handle IG Default</span>
            <input
              type="text"
              value={igHandle}
              onChange={e => setIgHandle(e.target.value)}
            />
          </label>

          <div className="f">
            <span className="field-label">Warna Avatar</span>
            <div className="avatar-picks">
              {AVATAR_COLORS.map(hex => (
                <button
                  key={hex}
                  type="button"
                  className={avatarColor === hex ? 'av-dot on' : 'av-dot'}
                  style={{ background: hex }}
                  onClick={() => setAvatarColor(hex)}
                  aria-label={`Pilih warna ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="acct-quota-box">
            <div className="acct-quota-head">
              <span>Kuota Generasi</span>
              {isProUser(profile) ? (
                <b style={{ color: '#86efac' }}>✦ Unlimited (Pro)</b>
              ) : (
                <b>{Math.min(usedGenerations, FREE_MAX_GENERATIONS)} / {FREE_MAX_GENERATIONS} terpakai</b>
              )}
            </div>
            {!isProUser(profile) && (
              <div className="prog-track" style={{ height: 6 }}>
                <div
                  className="prog-fill"
                  style={{ width: `${Math.min(100, (usedGenerations / FREE_MAX_GENERATIONS) * 100)}%` }}
                />
              </div>
            )}
          </div>

          <div className="acard-actions">
            <button type="submit" className="btn primary pill-cta" disabled={savingProfile}>
              {savingProfile ? 'Menyimpan…' : 'Simpan Profil'}
            </button>
            <button type="button" className="btn ghost-pill danger" onClick={onSignOut}>
              Keluar
            </button>
          </div>
        </form>

        {/* Kolom Kanan: Proyek Tersimpan + Riwayat Generasi */}
        <div className="account-main-col">
          <div className="acard">
            <div className="acard-title-row">
              <div>
                <h2>Proyek Carousel Tersimpan ({projects.length})</h2>
                <p className="muted" style={{ margin: 0 }}>
                  Klik &ldquo;Buka di Editor&rdquo; untuk melanjutkan pengeditan slide.
                </p>
              </div>
              <button type="button" className="btn ghost-pill" onClick={loadAccountData} disabled={loadingData}>
                {loadingData ? 'Memuat…' : '↻ Segarkan'}
              </button>
            </div>

            {projects.length === 0 ? (
              <div className="empty-mini">
                Belum ada proyek tersimpan. Buat carousel lalu tekan tombol <b>💾 Simpan</b> di Editor!
              </div>
            ) : (
              <div className="proj-grid">
                {projects.map(proj => {
                  const pal = getPalette(proj.cover_palette);
                  return (
                    <article key={proj.id} className="proj-card">
                      <div className="proj-top">
                        {proj.slides[0] ? (
                          <div className="proj-thumb-box">
                            <SlideThumb slide={proj.slides[0]} brand={brand} w={68} rev={rev} />
                          </div>
                        ) : (
                          <span className="proj-pal" style={{ background: pal.bg, borderColor: pal.accent }}>
                            <i style={{ background: pal.accent }} />
                          </span>
                        )}
                        <div className="proj-meta">
                          <h3>{proj.title}</h3>
                          <small>
                            {proj.slide_count} slide · {proj.ig_handle} · Diperbarui {formatIndonesianDate(new Date(proj.updated_at))}
                          </small>
                        </div>
                      </div>
                      <div className="proj-actions">
                        <button type="button" className="btn primary small" onClick={() => onOpenProject(proj)}>
                          Buka di Editor
                        </button>
                        <button type="button" className="btn small" onClick={() => handleDuplicateProject(proj)}>
                          Duplikat
                        </button>
                        <button type="button" className="btn small danger" onClick={() => handleDeleteProject(proj)}>
                          Hapus
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <div className="acard">
            <h2>Riwayat Generasi Terakhir ({logs.length})</h2>
            {logs.length === 0 ? (
              <p className="muted">Belum ada riwayat pemrosesan artikel saat masuk akun ini.</p>
            ) : (
              <div className="log-history-list">
                {logs.map(l => {
                  const st = l.status || 'success';
                  return (
                    <div key={l.id} className="log-history-row">
                      <span className="t-badge pri">{l.mode.toUpperCase()}</span>
                      <span
                        className={`t-badge ${st === 'success' ? 'save' : ''}`}
                        style={st !== 'success' ? { background: 'rgba(239,68,68,0.16)', color: '#fca5a5' } : undefined}
                      >
                        {st === 'success'
                          ? '✓ Berhasil'
                          : st === 'cancelled'
                            ? '⊘ Dibatalkan · Kuota Utuh'
                            : '✗ Gagal · Kuota Utuh'}
                      </span>
                      <b>{l.model_used || l.mode}</b>
                      <span>{l.slide_count} slide</span>
                      <span>{(l.duration_ms / 1000).toFixed(2)} dtk</span>
                      <small className="muted">{formatIndonesianDate(new Date(l.created_at))}</small>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Panel Admin: Hanya muncul untuk role === 'admin' */}
      {profile.role === 'admin' && (
        <section className="catalog-sec">
          <div className="acard admin-panel">
            <div className="acard-title-row">
              <div>
                <div className="tcard-tags" style={{ marginBottom: 6 }}>
                  <span className="role-badge admin">👑 PANEL ADMIN</span>
                </div>
                <h2>Kelola Pengguna &amp; Role ({adminUsers.length})</h2>
                <p className="muted" style={{ margin: 0 }}>
                  Ubah hak akses Admin/User dan status Paket Langganan pengguna langsung di database Supabase.
                </p>
              </div>
            </div>

            <div className="compare-wrap" style={{ marginTop: 14 }}>
              <table className="compare-table admin-table">
                <thead>
                  <tr>
                    <th>Pengguna</th>
                    <th>Akun IG</th>
                    <th>Role</th>
                    <th>Paket</th>
                    <th>Kuota</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map(u => (
                    <tr key={u.id}>
                      <td>
                        <b>{u.full_name || 'Tanpa Nama'}</b>
                        <div className="muted">{u.email}</div>
                      </td>
                      <td>{u.ig_handle}</td>
                      <td>
                        <select
                          value={u.role}
                          onChange={e => handleAdminUpdateUser(u, { role: e.target.value as UserRole })}
                          aria-label={`Role untuk ${u.email}`}
                        >
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        <select
                          value={u.plan}
                          onChange={e => handleAdminUpdateUser(u, { plan: e.target.value as UserPlan })}
                          aria-label={`Paket untuk ${u.email}`}
                        >
                          <option value="free">Gratis</option>
                          <option value="pro">Pro Unlimited</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn small"
                          style={{ marginTop: 0 }}
                          onClick={() => handleAdminResetQuota(u)}
                        >
                          ↻ Reset Kuota
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
