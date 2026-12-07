'use client';
import { FormEvent, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase/client';

export default function AuthModal({
  reason,
  onClose,
  onSuccess,
}: {
  reason?: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [igHandle, setIgHandle] = useState('@akunmedia');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setInfo('');

    const sb = getSupabaseClient();
    if (!sb) {
      setErr('Koneksi Supabase belum aktif. Periksa NEXT_PUBLIC_SUPABASE_URL & KEY.');
      return;
    }

    if (!email.trim() || !password) {
      setErr('Email dan kata sandi wajib diisi.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setErr('Kata sandi minimal 6 karakter.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        onSuccess('Berhasil masuk ke akun Articall!');
        onClose();
      } else {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.trim().split('@')[0],
              ig_handle: igHandle.trim() || '@akunmedia',
            },
          },
        });
        if (error) throw error;

        if (!data.session) {
          setInfo(
            'Akun terdaftar! Cek kotak masuk email Anda untuk verifikasi sebelum masuk.',
          );
          setMode('login');
        } else {
          onSuccess('Akun berhasil dibuat & langsung masuk!');
          onClose();
        }
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Autentikasi gagal.';
      if (/invalid login credentials/i.test(msg)) {
        setErr('Email atau kata sandi salah.');
      } else if (/user already registered/i.test(msg)) {
        setErr('Email ini sudah terdaftar. Silakan masuk.');
      } else {
        setErr(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <form className="modal auth-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <div>
            <h3>{mode === 'login' ? 'Masuk ke Articall' : 'Buat Akun Articall'}</h3>
            <p>
              {reason ||
                (mode === 'login'
                  ? 'Simpan proyek carousel, kelola profil, & sinkron antarperangkat'
                  : 'Akun pertama otomatis mendapat role Admin redaksi')}
            </p>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Tutup">×</button>
        </div>

        <div className="modal-body">
          <div className="seg" style={{ marginBottom: 16 }}>
            <button
              type="button"
              className={mode === 'login' ? 'on' : ''}
              onClick={() => { setMode('login'); setErr(''); setInfo(''); }}
            >
              Masuk
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'on' : ''}
              onClick={() => { setMode('register'); setErr(''); setInfo(''); }}
            >
              Daftar Baru
            </button>
          </div>

          {mode === 'register' && (
            <div className="write-grid-2">
              <label className="f">
                <span className="field-label">Nama Lengkap</span>
                <input
                  type="text"
                  value={fullName}
                  placeholder="Daffa Nugraha"
                  onChange={e => setFullName(e.target.value)}
                />
              </label>
              <label className="f">
                <span className="field-label">Akun IG Default</span>
                <input
                  type="text"
                  value={igHandle}
                  placeholder="@akunmedia"
                  onChange={e => setIgHandle(e.target.value)}
                />
              </label>
            </div>
          )}

          <label className="f">
            <span className="field-label">Email</span>
            <input
              type="email"
              autoFocus
              required
              value={email}
              placeholder="nama@email.com"
              onChange={e => setEmail(e.target.value)}
            />
          </label>

          <label className="f" style={{ marginBottom: 0 }}>
            <span className="field-label">Kata Sandi</span>
            <input
              type="password"
              required
              value={password}
              placeholder="Minimal 6 karakter"
              onChange={e => setPassword(e.target.value)}
            />
          </label>

          {info && <p className="tip" style={{ marginTop: 12, marginBottom: 0 }}>📩 {info}</p>}
          {err && <p className="warn" style={{ marginTop: 12 }}>⚠ {err}</p>}
        </div>

        <div className="modal-foot">
          <button type="button" className="btn ghost-pill" onClick={onClose}>Batal</button>
          <button type="submit" className="btn primary pill-cta" disabled={busy}>
            {busy ? 'Memproses…' : mode === 'login' ? 'Masuk Sekarang' : 'Daftar & Masuk'}
          </button>
        </div>
      </form>
    </div>
  );
}
