'use client';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  BUILTIN_FONTS, Brand, CREDIT_ROLES, FontOption, H, LogoPos, PAGE_TYPES, PAGE_TYPE_BADGE, PageType, Slide, SlideTypeFields, TEMPLATES, W, getTemplate, newSlide,
} from '@/lib/types';
import { CustomPaletteColors, PALETTES, autoTextForBg, getPalette } from '@/lib/palettes';
import { renderSlide } from '@/lib/render';
import { Fmt, downloadAll, downloadOne } from '@/lib/export';
import {
  AiMode,
  GenerateStreamEvent,
  ProgressStepId,
  SAMPLE_NEWS_ARTICLE,
  SlideCountMode,
  StreamPreviewState,
  VerbatimLayoutStyle,
  WordCountMode,
  buildLocalAiPlan,
  buildVerbatimPlan,
  extractArticleCredits,
  planToSlides,
} from '@/lib/autoLayout';
import { ActiveTemplatePreset, CAROUSEL_BUNDLES, SINGLE_LAYOUT_ITEMS, applyPresetToSlides } from '@/lib/templateCatalog';
import { hydrateSlideImages, serializeSlides } from '@/lib/slideSerializer';
import { clearEditorProgress, loadEditorProgress, saveEditorProgress, saveEditorProgressSync } from '@/lib/draftStore';
import { removeImageBackground } from '@/lib/cutout';
import {
  FREE_MAX_GENERATIONS,
  enforceFreePlanSlides,
  isBundlePro,
  isProUser,
  isTemplatePro,
} from '@/lib/planLimits';
import { getSupabaseClient } from '@/lib/supabase/client';
import { UserProfile, SavedProject, deleteProject, fetchMyGenerationCount, fetchMyProfile, fetchMyProjects, logGenerationDb, saveProject } from '@/lib/db';
import { formatIndonesianDate } from '@/lib/blogStore';
import SlideThumb from './SlideThumb';
import TemplateView from './TemplateView';
import PaketView from './PaketView';
import BlogView from './BlogView';
import AuthModal from './AuthModal';
import AccountView from './AccountView';

export type AppStage = 'chatbox' | 'editor' | 'template' | 'paket' | 'blog' | 'akun';

type AutoSaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'local' | 'error';

const buildSnapshotSig = (sl: Slide[], art: string, handle: string, title: string) =>
  JSON.stringify({
    s: serializeSlides(sl),
    m: sl.map(x => [
      x.img?.src || x.imgUrl || '',
      x.img2?.src || x.img2Url || '',
      x.img3?.src || x.img3Url || '',
      x.badgeImg?.src || x.badgeImgUrl || '',
      x.qr?.src || x.qrUrl || '',
    ]),
    a: art,
    h: handle,
    t: title,
  });

const mergeUploadedMediaUrls = (current: Slide[], savedSlides: Slide[]): Slide[] => {
  const byId = new Map(savedSlides.map(x => [x.id, x]));
  return current.map(sl => {
    const matched = byId.get(sl.id);
    if (!matched) return sl;
    return {
      ...sl,
      imgUrl: sl.imgUrl || matched.imgUrl,
      img2Url: sl.img2Url || matched.img2Url,
      img3Url: sl.img3Url || matched.img3Url,
      badgeImgUrl: sl.badgeImgUrl || matched.badgeImgUrl,
      qrUrl: sl.qrUrl || matched.qrUrl,
    };
  });
};

const formatTimeHHMM = (d = new Date()) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const DEFAULT_MOBILE_API_BASE = 'https://articall-silk.vercel.app';

const STAGE_PATH: Record<AppStage, string> = {
  chatbox: '/',
  editor: '/editor',
  template: '/template',
  paket: '/paket',
  blog: '/blog',
  akun: '/akun',
};

function pathToStage(pathname: string): AppStage {
  if (pathname.startsWith('/template')) return 'template';
  if (pathname.startsWith('/paket')) return 'paket';
  if (pathname.startsWith('/blog')) return 'blog';
  if (pathname.startsWith('/editor')) return 'editor';
  if (pathname.startsWith('/akun')) return 'akun';
  return 'chatbox';
}

const PIPELINE_STEPS: { id: ProgressStepId; label: string }[] = [
  { id: 'validate', label: 'Validasi & Kredit' },
  { id: 'connect', label: 'Koneksi Model' },
  { id: 'streaming', label: 'Generasi Slide' },
  { id: 'layout', label: 'Uji Kanvas' },
  { id: 'done', label: 'Selesai' },
];
const STEP_ORDER: Record<ProgressStepId, number> = {
  validate: 0,
  connect: 1,
  streaming: 2,
  layout: 3,
  done: 4,
};

type Tab = 'template' | 'isi' | 'gaya';
const TABS: { id: Tab; n: number; label: string }[] = [
  { id: 'template', n: 1, label: 'Template' },
  { id: 'isi', n: 2, label: 'Isi' },
  { id: 'gaya', n: 3, label: 'Gaya' },
];

function loadImg(file: File | undefined, cb: (im: HTMLImageElement) => void) {
  if (!file) return;
  const im = new Image();
  im.onload = () => cb(im);
  im.src = URL.createObjectURL(file);
}

/** Unggah / Ganti / Hapus gambar. Input di-reset agar file yang sama bisa dipilih ulang. */
function ImagePicker({ label, hint, value, onFile, onClear }: {
  label: string; hint: string; value: HTMLImageElement | null;
  onFile: (im: HTMLImageElement) => void; onClear: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const pick = (f?: File) => loadImg(f, onFile);
  return (
    <div className="picker">
      <div className="field-label">{label}</div>
      {value ? (
        <div className="picker-has">
          <img src={value.src} alt="" />
          <div className="picker-btns">
            <button className="btn small" onClick={() => ref.current?.click()}>Ganti</button>
            <button className="btn small danger" onClick={onClear}>Hapus</button>
          </div>
        </div>
      ) : (
        <button className="drop"
          onClick={() => ref.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
          <b>＋ Unggah</b><span>{hint}</span>
        </button>
      )}
      <input ref={ref} type="file" accept="image/*" hidden
        onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

function Range({ label, value, min, max, step = 1, suffix = '', onChange }: {
  label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void;
}) {
  return (
    <label className="range">
      <span className="field-label">{label}<output>{step < 1 ? value.toFixed(2) : value}{suffix}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} />
    </label>
  );
}

const LOGO_POS: { id: LogoPos; label: string }[] = [
  { id: 'tl', label: 'Kiri atas' }, { id: 'tr', label: 'Kanan atas' },
  { id: 'bl', label: 'Kiri bawah' }, { id: 'br', label: 'Kanan bawah' },
];

/** Logo A✦ sesuai identitas desain Articall */
function ArticallMark() {
  return (
    <svg width="38" height="36" viewBox="0 0 44 42" fill="none" aria-hidden="true">
      <path d="M21 5L7 37H12.2L21 16.2L29.8 37H35L21 5Z" fill="#FFFFFF" />
      <path d="M23.6 15.5L31.8 35H27.4L21.3 20.6L23.6 15.5Z" fill="#1877DF" />
      <rect x="13" y="25.5" width="14.5" height="3.6" rx="1.2" fill="#FFFFFF" />
      <path d="M34.5 4L35.9 8.1L40 9.5L35.9 10.9L34.5 15L33.1 10.9L29 9.5L33.1 8.1L34.5 4Z" fill="#FFFFFF" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

const initial = (): Slide[] => [
  newSlide('cover', { palette: 'maroon', template: 'foto-bawah', titleItalic: true, logoPos: 'bl' }),
  newSlide('isi', { palette: 'maroon', template: 'foto-bawah-fade' }),
  newSlide('penutup', { palette: 'maroon', template: 'cta-foto' }),
];

export default function Editor({ initialStage = 'chatbox' }: { initialStage?: AppStage } = {}) {
  const [slides, setSlides] = useState<Slide[]>(initial);
  const [cur, setCur] = useState(0);
  const [tab, setTab] = useState<Tab>('template');
  const [brand, setBrand] = useState<Brand>({ show: true, logo: null });
  const [fonts, setFonts] = useState<FontOption[]>(BUILTIN_FONTS);
  const [showCustomFont, setShowCustomFont] = useState(false);
  const [fontNameInput, setFontNameInput] = useState('');
  const [fmt, setFmt] = useState<Fmt>('jpeg');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [over, setOver] = useState(false);
  const [rev, setRev] = useState(0);

  // Navigasi halaman utama: Komposer ('chatbox'), Editor, Template, Paket, & Blog
  const [stage, setStage] = useState<AppStage>(initialStage);
  const [activePreset, setActivePreset] = useState<ActiveTemplatePreset | null>(null);
  const [aiMode, setAiMode] = useState<AiMode>('verbatim');
  const [articleText, setArticleText] = useState('');
  const [aiSlideCount, setAiSlideCount] = useState<SlideCountMode>('auto');
  const [aiWordCount, setAiWordCount] = useState<WordCountMode>('sedang');
  const [aiInstruction, setAiInstruction] = useState('');
  const [layoutStyle, setLayoutStyle] = useState<VerbatimLayoutStyle>('varied');
  const [igHandle, setIgHandle] = useState('@akunmedia');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNeedsKey, setAiNeedsKey] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [isNative, setIsNative] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState(() => (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim());
  const [apiUrlDraft, setApiUrlDraft] = useState(() => (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim());
  const [needsApiUrl, setNeedsApiUrl] = useState(false);

  // State progress real-time & log sistem (untuk user & presentasi dev)
  const [progStep, setProgStep] = useState<ProgressStepId>('validate');
  const [progPercent, setProgPercent] = useState(0);
  const [progMsg, setProgMsg] = useState('');
  const [progLogs, setProgLogs] = useState<{ time: string; text: string }[]>([]);
  const [progPreview, setProgPreview] = useState<StreamPreviewState | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showDevLog, setShowDevLog] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);
  const [lastRunSummary, setLastRunSummary] = useState<{
    modelUsed: string;
    durationSec: string;
    slideTotal: number;
  } | null>(null);

  // State Auth, Profil/Role, & Simpan Proyek Supabase
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [currentProjectTitle, setCurrentProjectTitle] = useState('');
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveTitleDraft, setSaveTitleDraft] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [usedGenerations, setUsedGenerations] = useState(0);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);
  const [cutoutBusy, setCutoutBusy] = useState(false);
  const [cutoutStatus, setCutoutStatus] = useState('');
  const [autoSaveState, setAutoSaveState] = useState<AutoSaveState>('idle');
  const [lastSavedAt, setLastSavedAt] = useState('');
  const [hasManualDraft, setHasManualDraft] = useState(false);

  const isPro = isProUser(profile);
  const remainingGens = Math.max(0, FREE_MAX_GENERATIONS - usedGenerations);

  const goStage = useCallback((next: AppStage) => {
    if (stage === 'editor' && next !== 'editor' && hasUserEditedRef.current) {
      void saveEditorProgress({
        ...latestProgressRef.current,
        updatedAt: Date.now(),
      });
    }
    setStage(next);
    if (typeof window !== 'undefined') {
      const targetPath = STAGE_PATH[next];
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [stage]);

  useEffect(() => {
    const onPop = () => setStage(pathToStage(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('articall_api_base_url') : null;
    if (saved && saved.trim()) {
      setApiBaseUrl(saved.trim());
      setApiUrlDraft(saved.trim());
    } else if (native && !(process.env.NEXT_PUBLIC_API_BASE_URL || '').trim()) {
      setApiBaseUrl(DEFAULT_MOBILE_API_BASE);
      setApiUrlDraft(DEFAULT_MOBILE_API_BASE);
    }
    if (native) {
      StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#1e1e1e' }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (upgradeReason) {
        setUpgradeReason(null);
      } else if (showAuthModal) {
        setShowAuthModal(false);
      } else if (showSaveModal) {
        setShowSaveModal(false);
      } else if (showProjectsModal) {
        setShowProjectsModal(false);
      } else if (showLogModal) {
        setShowLogModal(false);
      } else if (stage !== 'chatbox') {
        goStage('chatbox');
      } else {
        CapApp.exitApp();
      }
    });
    return () => {
      listenerPromise.then(handle => handle.remove()).catch(() => {});
    };
  }, [stage, showLogModal, showAuthModal, showSaveModal, showProjectsModal, upgradeReason, goStage]);

  // Sinkronisasi sesi Supabase Auth, profil user, & kuota generasi
  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    const syncUser = async (user: User | null) => {
      if (!mounted) return;
      setAuthUser(user);
      if (!user) {
        setProfile(null);
        setUsedGenerations(0);
        setSavedProjects([]);
        setAuthLoading(false);
        return;
      }
      try {
        const [p, genCount, projs] = await Promise.all([
          fetchMyProfile(user.id),
          fetchMyGenerationCount(user.id),
          fetchMyProjects(user.id),
        ]);
        if (!mounted) return;
        setProfile(p);
        setUsedGenerations(genCount);
        setSavedProjects(projs);
        if (p?.ig_handle && p.ig_handle !== '@akunmedia') {
          setIgHandle(prev => (prev === '@akunmedia' ? p.ig_handle : prev));
        }
      } catch {
        // Abaikan error sementara saat mengambil profil
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };

    sb.auth.getSession().then(({ data }) => {
      syncUser(data.session?.user ?? null);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const cvRef = useRef<HTMLCanvasElement>(null);
  const logBoxRef = useRef<HTMLDivElement>(null);
  const fontFileRef = useRef<HTMLInputElement>(null);
  const rafRef = useRef<number | null>(null);
  const pendingColorRef = useRef<{ idx: number; patch: Partial<CustomPaletteColors> } | null>(null);
  const genAbortRef = useRef<AbortController | null>(null);
  const lastSavedSigRef = useRef<string>('');
  const hasUserEditedRef = useRef(false);
  const autoSavingRef = useRef(false);
  const currentProjectIdRef = useRef<string | null>(null);
  const currentProjectTitleRef = useRef<string>('');
  const draftHydratedRef = useRef(false);
  const latestProgressRef = useRef({
    slides,
    brand,
    cur,
    articleText,
    igHandle,
    currentProjectId,
    currentProjectTitle,
  });
  latestProgressRef.current = {
    slides,
    brand,
    cur,
    articleText,
    igHandle,
    currentProjectId,
    currentProjectTitle,
  };

  useEffect(() => {
    currentProjectIdRef.current = currentProjectId;
    currentProjectTitleRef.current = currentProjectTitle;
  }, [currentProjectId, currentProjectTitle]);

  // Pulihkan progres Mode Edit Manual (termasuk foto, AI Cutout, logo, QR, & slide aktif) di semua rute
  useEffect(() => {
    let active = true;
    loadEditorProgress()
      .then(restored => {
        if (!active || !restored || currentProjectIdRef.current || hasUserEditedRef.current) return;
        setSlides(restored.slides);
        setBrand(restored.brand);
        setCur(restored.cur);
        setArticleText(restored.articleText);
        if (restored.igHandle) setIgHandle(restored.igHandle);
        setCurrentProjectId(restored.currentProjectId);
        setCurrentProjectTitle(restored.currentProjectTitle);
        currentProjectIdRef.current = restored.currentProjectId;
        currentProjectTitleRef.current = restored.currentProjectTitle;
        if (restored.currentProjectId) {
          lastSavedSigRef.current = buildSnapshotSig(
            restored.slides,
            restored.articleText,
            restored.igHandle,
            restored.currentProjectTitle,
          );
        }
        hasUserEditedRef.current = true;
        setHasManualDraft(true);
        setLastSavedAt(formatTimeHHMM(new Date(restored.updatedAt)));
        setAutoSaveState(restored.currentProjectId ? 'saved' : 'local');
        setRev(r => r + 1);
      })
      .catch(() => {
        // Abaikan error membaca progres
      })
      .finally(() => {
        if (active) draftHydratedRef.current = true;
      });
    return () => {
      active = false;
    };
  }, []);

  const s = slides[cur];
  const tpl = getTemplate(s.type, s.template);
  const has = (f: string) => tpl.fields.includes(f as never);
  const curPal = getPalette(s.palette, s.custom);
  const mixedFonts = !(s.titleFont === s.bodyFont && s.titleFont === s.metaFont);

  const patch = useCallback((p: Partial<Slide>) => {
    hasUserEditedRef.current = true;
    setSlides(a => a.map((x, i) => {
      if (i !== cur) return x;
      const curFields = x.byType[x.type];
      const nextFields: SlideTypeFields = {
        template: p.template ?? curFields.template,
        kicker: p.kicker ?? curFields.kicker,
        title: p.title ?? curFields.title,
        body: p.body ?? curFields.body,
        handle: p.handle ?? curFields.handle,
      };
      return { ...x, ...p, byType: { ...x.byType, [x.type]: nextFields } };
    }));
  }, [cur]);
  const patchBrand = (p: Partial<Brand>) => {
    hasUserEditedRef.current = true;
    setBrand(b => ({ ...b, ...p }));
  };
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(''), 2800); }, []);

  const setCustomColor = (patchColors: Partial<CustomPaletteColors>, immediate = false) => {
    if (pendingColorRef.current && pendingColorRef.current.idx === cur) {
      pendingColorRef.current = { idx: cur, patch: { ...pendingColorRef.current.patch, ...patchColors } };
    } else {
      pendingColorRef.current = { idx: cur, patch: patchColors };
    }
    const flush = () => {
      const item = pendingColorRef.current;
      pendingColorRef.current = null;
      if (!item) return;
      hasUserEditedRef.current = true;
      setSlides(prev => {
        const sl = prev[item.idx];
        if (!sl) return prev;
        const base = getPalette(sl.palette, sl.custom);
        const next: CustomPaletteColors = { bg: base.bg, fg: base.fg, sub: base.sub, accent: base.accent, ...item.patch };
        if (
          sl.palette === 'custom' &&
          sl.custom.bg === next.bg &&
          sl.custom.fg === next.fg &&
          sl.custom.sub === next.sub &&
          sl.custom.accent === next.accent
        ) {
          return prev;
        }
        return prev.map((x, i) => (i === item.idx ? { ...x, palette: 'custom', custom: next } : x));
      });
    };
    if (immediate) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      flush();
      return;
    }
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        flush();
      });
    }
  };

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => {
    if (stage !== 'editor' || !cvRef.current) return;
    setOver(renderSlide(cvRef.current.getContext('2d')!, s, brand).over);
  }, [s, brand, rev, stage]);
  useEffect(() => { document.fonts?.ready.then(() => setRev(r => r + 1)); }, []);

  // Panah kiri/kanan = pindah halaman (kecuali sedang mengetik atau di chatbox/modal)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stage !== 'editor' || showLogModal || showAuthModal || showSaveModal || showProjectsModal || Boolean(upgradeReason)) return;
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === 'ArrowLeft') setCur(c => Math.max(0, c - 1));
      if (e.key === 'ArrowRight') setCur(c => Math.min(slides.length - 1, c + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, stage, showLogModal, showAuthModal, showSaveModal, showProjectsModal, upgradeReason]);

  // Stopwatch waktu berjalan saat proses AI berlangsung
  useEffect(() => {
    if (!aiBusy) return;
    const t0 = Date.now();
    setElapsedSec(0);
    const id = setInterval(() => setElapsedSec((Date.now() - t0) / 1000), 100);
    return () => clearInterval(id);
  }, [aiBusy]);

  // Auto-scroll kotak log teknis setiap ada baris log baru
  useEffect(() => {
    if (logBoxRef.current) {
      logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
    }
  }, [progLogs]);

  const changeType = (type: PageType) => {
    if (s.type === type) return;
    hasUserEditedRef.current = true;
    setSlides(a => a.map((x, i) => {
      if (i !== cur) return x;
      const savedCurrent: SlideTypeFields = {
        template: x.template,
        kicker: x.kicker,
        title: x.title,
        body: x.body,
        handle: x.handle,
      };
      const nextByType = { ...x.byType, [x.type]: savedCurrent };
      const restored = nextByType[type];
      return {
        ...x,
        type,
        ...restored,
        byType: nextByType,
        credits: type === 'cover' && x.credits.length === 0
          ? [{ role: 'Penulis', name: 'Nama Penulis' }, { role: 'Foto', name: 'Nama Fotografer' }]
          : x.credits,
      };
    }));
  };
  const setCredit = (i: number, p: Partial<{ role: string; name: string }>) =>
    patch({ credits: s.credits.map((c, j) => (j === i ? { ...c, ...p } : c)) });

  const applyPageFont = (family: string) =>
    patch({ pageFont: family, titleFont: family, bodyFont: family, metaFont: family });

  const addFontOption = (label: string, family: string) => {
    setFonts(prev => (prev.some(f => f.family === family) ? prev : [...prev, { id: `custom_${Date.now()}`, label, family }]));
    applyPageFont(family);
    setRev(r => r + 1);
    setShowCustomFont(false);
  };

  const onUploadFont = async (file?: File) => {
    if (!file) return;
    const rawName = file.name.replace(/\.[^.]+$/, '').replace(/["']/g, '').trim() || 'Custom Font';
    const faceName = `${rawName} Custom`;
    try {
      const buf = await file.arrayBuffer();
      const face = new FontFace(faceName, buf);
      const loaded = await face.load();
      document.fonts.add(loaded);
      addFontOption(`${rawName} (Custom)`, `"${faceName}", system-ui, sans-serif`);
      say(`Font "${rawName}" ditambahkan`);
    } catch {
      say('Gagal memuat font. Gunakan file .ttf, .otf, .woff, atau .woff2.');
    }
  };

  const onAddGoogleFont = async () => {
    const raw = fontNameInput.trim().replace(/["']/g, '');
    if (!raw) return;
    const key = raw.toLowerCase();
    if (!document.querySelector(`link[data-gfont="${key}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(raw).replace(/%20/g, '+')}:ital,wght@0,400;0,600;0,700;0,800;1,600&display=swap`;
      link.dataset.gfont = key;
      document.head.appendChild(link);
    }
    try { await document.fonts.load(`700 36px "${raw}"`); } catch { /* fallback ke font lokal/sistem */ }
    document.fonts?.ready.then(() => setRev(r => r + 1));
    addFontOption(`${raw} (Custom)`, `"${raw}", system-ui, sans-serif`);
    setFontNameInput('');
    say(`Font "${raw}" ditambahkan`);
  };

  const move = (d: number) => {
    const j = cur + d;
    if (j < 0 || j >= slides.length) return;
    hasUserEditedRef.current = true;
    setSlides(a => { const b = [...a]; [b[cur], b[j]] = [b[j], b[cur]]; return b; });
    setCur(j);
  };
  const add = () => {
    const insertAt = s.type === 'penutup' ? cur : cur + 1;
    hasUserEditedRef.current = true;
    setSlides(a => [...a.slice(0, insertAt), newSlide('isi', { logoPos: s.logoPos }), ...a.slice(insertAt)]);
    setCur(insertAt);
  };

  const handleRunCutout = async () => {
    const source = s.origImg || s.img;
    if (!source || cutoutBusy) return;
    const targetSlideId = s.id;
    setCutoutBusy(true);
    setCutoutStatus('Menyiapkan AI Cutout…');
    try {
      const cutoutImg = await removeImageBackground(source, (label, pct) => {
        setCutoutStatus(`${label} ${pct}%`);
      });
      hasUserEditedRef.current = true;
      setSlides(a =>
        a.map(x =>
          x.id === targetSlideId
            ? { ...x, origImg: source, img: cutoutImg, imgUrl: undefined, isCutout: true, zoom: 1, px: 0, py: 0 }
            : x,
        ),
      );
      say('Background berhasil dihapus (Mode Cutout aktif)!');
    } catch (err) {
      say(err instanceof Error ? err.message : 'Gagal menjalankan AI Cutout pada foto.');
    } finally {
      setCutoutBusy(false);
      setCutoutStatus('');
    }
  };
  const dup = () => {
    const src = slides[cur];
    const cloned: Slide = {
      ...src,
      id: newSlide().id,
      custom: { ...src.custom },
      credits: src.credits.map(c => ({ ...c })),
      byType: {
        cover: { ...src.byType.cover },
        isi: { ...src.byType.isi },
        penutup: { ...src.byType.penutup },
      },
    };
    hasUserEditedRef.current = true;
    setSlides(a => [...a.slice(0, cur + 1), cloned, ...a.slice(cur + 1)]);
    setCur(cur + 1);
  };
  const del = () => {
    if (slides.length < 2) return;
    hasUserEditedRef.current = true;
    setSlides(a => a.filter((_, i) => i !== cur)); setCur(Math.max(0, cur - 1));
  };
  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); say(ok); } catch { say('Gagal mengunduh, coba lagi.'); } finally { setBusy(false); }
  };

  const generateFromArticle = async (useFallback = false, overrideApiBase?: string) => {
    if (!articleText.trim()) {
      setAiError('Tempelkan atau ketik artikel terlebih dahulu.');
      return;
    }
    if (!authUser) {
      openAuthModal('Masuk atau daftar akun gratis terlebih dahulu untuk menggunakan kuota 3 generasi per akun.');
      return;
    }
    if (!isPro && usedGenerations >= FREE_MAX_GENERATIONS) {
      setUpgradeReason(
        `Kuota ${FREE_MAX_GENERATIONS} generasi gratis untuk akun Anda telah habis (${usedGenerations}/${FREE_MAX_GENERATIONS} terpakai). Upgrade ke Pro Unlimited untuk membuat carousel tanpa batas!`,
      );
      return;
    }
    setAiError('');
    setAiNeedsKey(false);
    setNeedsApiUrl(false);
    setAiNote('');
    setProgStep('validate');
    setProgPercent(5);
    setProgMsg('Menyiapkan permintaan pemrosesan artikel…');
    setProgPreview(null);
    setProgLogs([{ time: '+0.00d', text: `Memulai pipeline (${aiMode === 'verbatim' ? 'Mode 1 · Verbatim' : useFallback ? 'Simulasi Lokal' : 'Mode 2 · Gemini AI'})…` }]);
    setAiBusy(true);
    const genStartedAt = Date.now();

    try {
      const penutupHandle = igHandle.trim() || slides.find(x => x.type === 'penutup')?.handle || '@akunmedia';

      // Mode 1 (Verbatim) dan Simulasi Lokal di Android berjalan 100% langsung di perangkat tanpa bergantung pada stream jaringan
      if (aiMode === 'verbatim' || (Capacitor.isNativePlatform() && useFallback)) {
        const t0 = Date.now();
        const words = articleText.trim().split(/\s+/).filter(Boolean).length;
        const paras = articleText.trim().split(/\n+/).filter(p => p.trim()).length;
        const { credits: detectedCredits } = extractArticleCredits(articleText);

        setProgStep('validate');
        setProgPercent(18);
        setProgMsg('Memvalidasi naskah & mengekstrak kredit redaksi…');
        setProgLogs(prev => [
          ...prev,
          {
            time: '+0.05d',
            text: `Naskah diterima: ${words} kata (${paras} paragraf). Kredit: ${
              detectedCredits.length > 0 ? detectedCredits.map(c => `${c.role} (${c.name})`).join(', ') : 'tidak ada'
            }.`,
          },
        ]);
        await new Promise(r => setTimeout(r, 120));

        setProgStep('connect');
        setProgPercent(52);
        setProgMsg(aiMode === 'verbatim' ? 'Memecah paragraf verbatim tanpa mengubah kata…' : 'Menjalankan perangkum lokal offline…');
        const plan =
          aiMode === 'verbatim'
            ? buildVerbatimPlan(articleText, layoutStyle, penutupHandle, aiSlideCount)
            : buildLocalAiPlan(articleText, aiInstruction, penutupHandle, aiSlideCount, aiWordCount);

        setProgPreview({
          kicker: plan.cover.kicker,
          cover: plan.cover.title.replace(/\n/g, ' '),
          slides: plan.slides.map(sl => ({ title: sl.title, template: sl.template ?? 'teks' })),
          hasOutro: true,
        });
        await new Promise(r => setTimeout(r, 140));

        setProgStep('layout');
        setProgPercent(88);
        setProgMsg('Memverifikasi kapasitas kanvas 1080×1350…');
        await new Promise(r => setTimeout(r, 100));

        const durationMs = Math.max(120, Date.now() - t0);
        const durationSec = (durationMs / 1000).toFixed(2);
        const rawSlides = applyPresetToSlides(planToSlides(plan, s), activePreset);
        const nextSlides = isPro ? rawSlides : enforceFreePlanSlides(rawSlides);
        const engineLabel = aiMode === 'verbatim' ? 'verbatim-offline' : 'local-offline';

        if (nextSlides.length < 2 || !nextSlides[0]?.title?.trim()) {
          throw new Error('Hasil layout tidak valid.');
        }

        setProgStep('done');
        setProgPercent(100);
        setProgMsg('Layout selesai dibuat!');
        setProgLogs(prev => [
          ...prev,
          { time: `+${durationSec}d`, text: `✓ Selesai offline (${engineLabel}): 1 Cover + ${plan.slides.length} Slide Isi + 1 Penutup.` },
        ]);
        setLastRunSummary({ modelUsed: engineLabel, durationSec, slideTotal: nextSlides.length });
        setElapsedSec(durationMs / 1000);
        await logGenerationDb({
          userId: authUser.id,
          mode: aiMode === 'verbatim' ? 'verbatim' : 'fallback',
          modelUsed: engineLabel,
          slideCount: nextSlides.length,
          durationMs,
          status: 'success',
        });
        try {
          setUsedGenerations(await fetchMyGenerationCount(authUser.id));
        } catch {
          setUsedGenerations(n => n + 1);
        }

        await new Promise(r => setTimeout(r, 380));
        await commitGeneratedSlides(nextSlides, plan.cover.title, penutupHandle);
        say(`${nextSlides.length} halaman selesai di-layout offline (${durationSec}d)`);
        return;
      }

      const rawBase = (overrideApiBase ?? apiBaseUrl).trim().replace(/\/+$/, '');
      const cleanBase = rawBase || (Capacitor.isNativePlatform() ? DEFAULT_MOBILE_API_BASE : '');
      if (Capacitor.isNativePlatform() && !cleanBase) {
        setNeedsApiUrl(true);
        setAiNeedsKey(true);
        throw new Error(
          'Mode 2 (Gemini AI) di APK membutuhkan URL backend Vercel Anda. Masukkan URL Vercel di bawah atau gunakan Mode 1 / Simulasi Lokal (Offline).',
        );
      }

      const endpoint = cleanBase ? `${cleanBase}/api/generate` : '/api/generate';
      const fetchAc = new AbortController();
      genAbortRef.current = fetchAc;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: fetchAc.signal,
        body: JSON.stringify({
          prompt: articleText,
          article: articleText,
          mode: aiMode,
          slideCount: aiSlideCount,
          wordCount: aiWordCount,
          context: aiInstruction,
          instruction: aiInstruction,
          layoutStyle,
          handle: penutupHandle,
          useFallback,
          stream: true,
        }),
      });

      if (!res.ok && !res.headers.get('content-type')?.includes('ndjson')) {
        const data = await res.json().catch(() => ({}));
        if (data?.needsKey) setAiNeedsKey(true);
        throw new Error(data?.error || 'Gagal memproses artikel.');
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Streaming respons tidak tersedia di browser ini.');

      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult: Extract<GenerateStreamEvent, { type: 'result' }> | null = null;

      const handleStreamLine = (rawLine: string): Extract<GenerateStreamEvent, { type: 'result' }> | null => {
        const line = rawLine.trim();
        if (!line) return null;
        const ev = JSON.parse(line) as GenerateStreamEvent;
        if (ev.type === 'progress') {
          setProgStep(ev.step);
          setProgPercent(ev.percent);
          setProgMsg(ev.message);
          if (ev.preview) setProgPreview(ev.preview);
          if (ev.log) {
            const sec = (ev.elapsedMs / 1000).toFixed(2);
            setProgLogs(prev => [...prev, { time: `+${sec}d`, text: ev.log! }]);
          }
          return null;
        }
        if (ev.type === 'error') {
          if (ev.needsKey) setAiNeedsKey(true);
          const sec = (ev.elapsedMs / 1000).toFixed(2);
          setProgLogs(prev => [...prev, { time: `+${sec}d`, text: `✗ Gagal: ${ev.error}` }]);
          throw new Error(ev.error);
        }
        return ev;
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          for (const tailLine of buffer.split('\n')) {
            const resEv = handleStreamLine(tailLine);
            if (resEv) finalResult = resEv;
          }
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const resEv = handleStreamLine(rawLine);
          if (resEv) finalResult = resEv;
        }
      }

      if (!finalResult) {
        throw new Error('Aliran respons selesai tanpa data hasil layout.');
      }

      const rawSlides = applyPresetToSlides(planToSlides(finalResult.plan, s), activePreset);
      const nextSlides = isPro ? rawSlides : enforceFreePlanSlides(rawSlides);
      if (nextSlides.length < 2 || !finalResult.plan.cover.title.trim()) {
        throw new Error('Hasil layout AI tidak lengkap.');
      }
      const durationSec = (finalResult.durationMs / 1000).toFixed(2);
      setLastRunSummary({
        modelUsed: finalResult.modelUsed || finalResult.source,
        durationSec,
        slideTotal: nextSlides.length,
      });
      setElapsedSec(finalResult.durationMs / 1000);
      await logGenerationDb({
        userId: authUser.id,
        mode: finalResult.source === 'gemini' ? 'ai' : finalResult.source,
        modelUsed: finalResult.modelUsed || finalResult.source,
        slideCount: nextSlides.length,
        durationMs: finalResult.durationMs,
        status: 'success',
      });
      try {
        setUsedGenerations(await fetchMyGenerationCount(authUser.id));
      } catch {
        setUsedGenerations(n => n + 1);
      }

      // Jeda singkat di 100% agar user/audiens melihat status tuntas sebelum pindah ke editor
      await new Promise(r => setTimeout(r, 450));

      await commitGeneratedSlides(nextSlides, finalResult.plan.cover.title, penutupHandle);
      say(
        finalResult.source === 'fallback'
          ? `${nextSlides.length} halaman dibuat (${durationSec}d · simulasi lokal)`
          : `${nextSlides.length} halaman selesai di-layout dalam ${durationSec}d`,
      );
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (isAbort) {
        setProgMsg('Proses dibatalkan.');
        setAiError('Proses AI dibatalkan. Anda dapat mencoba lagi atau langsung memakai Simulasi Lokal.');
      } else {
        setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses artikel.');
      }
      if (aiMode === 'ai' && !useFallback) {
        setAiNeedsKey(true);
      }
      if (authUser) {
        await logGenerationDb({
          userId: authUser.id,
          mode: aiMode === 'verbatim' ? 'verbatim' : useFallback ? 'fallback' : 'ai',
          modelUsed: isAbort ? 'cancelled-by-user' : 'failed',
          slideCount: 0,
          durationMs: Date.now() - genStartedAt,
          status: isAbort ? 'cancelled' : 'failed',
        });
        try {
          setUsedGenerations(await fetchMyGenerationCount(authUser.id));
        } catch {
          // Biarkan hitungan kuota sebelumnya tetap utuh
        }
      }
    } finally {
      genAbortRef.current = null;
      setAiBusy(false);
    }
  };

  const handleNewManualProject = () => {
    if (hasUserEditedRef.current && !confirm('Mulai draf editor baru dari awal? Progres lokal saat ini akan diganti kanvas kosong.')) {
      return;
    }
    const fresh = initial();
    setSlides(fresh);
    setCur(0);
    setCurrentProjectId(null);
    setCurrentProjectTitle('');
    currentProjectIdRef.current = null;
    currentProjectTitleRef.current = '';
    lastSavedSigRef.current = '';
    hasUserEditedRef.current = false;
    setHasManualDraft(false);
    setAutoSaveState('idle');
    setLastSavedAt('');
    void clearEditorProgress();
    say('Kanvas editor baru siap digunakan');
  };

  const commitGeneratedSlides = async (nextSlides: Slide[], rawTitle: string, handleUsed: string) => {
    const autoTitle = rawTitle.replace(/\n/g, ' ').trim().slice(0, 60) || 'Carousel Berita Baru';
    setSlides(nextSlides);
    setCurrentProjectId(null);
    setCurrentProjectTitle(autoTitle);
    currentProjectIdRef.current = null;
    currentProjectTitleRef.current = autoTitle;
    setCur(0);
    hasUserEditedRef.current = true;
    setHasManualDraft(true);
    goStage('editor');

    if (authUser) {
      try {
        setAutoSaveState('saving');
        const saved = await saveProject({
          id: null,
          userId: authUser.id,
          title: autoTitle,
          articleText,
          igHandle: handleUsed,
          slides: nextSlides,
        });
        currentProjectIdRef.current = saved.id;
        currentProjectTitleRef.current = saved.title;
        lastSavedSigRef.current = buildSnapshotSig(nextSlides, articleText, handleUsed, saved.title);
        setCurrentProjectId(saved.id);
        setCurrentProjectTitle(saved.title);
        setSavedProjects(prev => [saved, ...prev.filter(p => p.id !== saved.id)]);
        setAutoSaveState('saved');
        setLastSavedAt(formatTimeHHMM(new Date(saved.updated_at)));
      } catch {
        setAutoSaveState('error');
      }
    }
  };

  // Simpan progres Mode Edit Manual otomatis (IndexedDB foto/cutout/logo + localStorage cadangan)
  useEffect(() => {
    if (typeof window === 'undefined' || !draftHydratedRef.current) return;
    if (stage !== 'editor' || !hasUserEditedRef.current) return;
    const localTimer = window.setTimeout(() => {
      void saveEditorProgress({
        slides,
        brand,
        cur,
        articleText,
        igHandle,
        currentProjectId,
        currentProjectTitle,
        updatedAt: Date.now(),
      })
        .then(() => {
          setHasManualDraft(true);
          if (!authUser) {
            setAutoSaveState('local');
            setLastSavedAt(formatTimeHHMM());
          }
        })
        .catch(() => {
          // Abaikan error penulisan browser
        });
    }, 450);
    return () => window.clearTimeout(localTimer);
  }, [stage, slides, brand, cur, articleText, igHandle, currentProjectId, currentProjectTitle, authUser]);

  // Flush sinkron saat tab ditutup / pindah aplikasi agar progres edit manual tetap aman
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const flushNow = () => {
      if (stage !== 'editor' || !hasUserEditedRef.current) return;
      saveEditorProgressSync({
        ...latestProgressRef.current,
        updatedAt: Date.now(),
      });
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [stage]);

  useEffect(() => {
    if (!authUser || stage !== 'editor' || savingProject || aiBusy) return;
    if (!currentProjectId && !hasUserEditedRef.current) return;

    const sig = buildSnapshotSig(slides, articleText, igHandle, currentProjectTitle);
    if (sig === lastSavedSigRef.current) return;

    setAutoSaveState('pending');
    const timer = window.setTimeout(async () => {
      if (autoSavingRef.current) return;
      autoSavingRef.current = true;
      setAutoSaveState('saving');
      try {
        const effectiveTitle =
          currentProjectTitleRef.current.trim() ||
          slides[0]?.title?.replace(/\n/g, ' ').trim().slice(0, 60) ||
          'Carousel Tanpa Judul';
        const saved = await saveProject({
          id: currentProjectIdRef.current,
          userId: authUser.id,
          title: effectiveTitle,
          articleText,
          igHandle,
          slides,
        });
        const synced = mergeUploadedMediaUrls(slides, saved.slides);
        currentProjectIdRef.current = saved.id;
        currentProjectTitleRef.current = saved.title;
        lastSavedSigRef.current = buildSnapshotSig(synced, articleText, igHandle, saved.title);
        setSlides(prev => mergeUploadedMediaUrls(prev, saved.slides));
        setCurrentProjectId(saved.id);
        setCurrentProjectTitle(saved.title);
        setSavedProjects(prev => [saved, ...prev.filter(p => p.id !== saved.id)]);
        setAutoSaveState('saved');
        setLastSavedAt(formatTimeHHMM(new Date(saved.updated_at)));
      } catch {
        setAutoSaveState('error');
      } finally {
        autoSavingRef.current = false;
      }
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [authUser, stage, slides, articleText, igHandle, currentProjectId, currentProjectTitle, savingProject, aiBusy]);

  const openAuthModal = (reason?: string) => {
    setAuthReason(reason);
    setShowAuthModal(true);
  };

  const handleSignOut = async () => {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    setAuthUser(null);
    setProfile(null);
    lastSavedSigRef.current = '';
    setAutoSaveState(hasUserEditedRef.current ? 'local' : 'idle');
    say('Anda telah keluar dari akun');
  };

  const handleOpenSaveModal = () => {
    if (!authUser) {
      openAuthModal('Masuk terlebih dahulu untuk menyimpan proyek carousel ke cloud Supabase');
      return;
    }
    const coverHeadline = slides[0]?.title?.replace(/\n/g, ' ').trim() || '';
    setSaveTitleDraft(currentProjectTitle || coverHeadline.slice(0, 60) || 'Carousel Berita Baru');
    setShowSaveModal(true);
  };

  const handleConfirmSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setSavingProject(true);
    try {
      const saved = await saveProject({
        id: currentProjectId,
        userId: authUser.id,
        title: saveTitleDraft,
        articleText,
        igHandle,
        slides,
      });
      const synced = mergeUploadedMediaUrls(slides, saved.slides);
      currentProjectIdRef.current = saved.id;
      currentProjectTitleRef.current = saved.title;
      lastSavedSigRef.current = buildSnapshotSig(synced, articleText, igHandle, saved.title);
      hasUserEditedRef.current = true;
      setSlides(prev => mergeUploadedMediaUrls(prev, saved.slides));
      setCurrentProjectId(saved.id);
      setCurrentProjectTitle(saved.title);
      setSavedProjects(prev => [saved, ...prev.filter(p => p.id !== saved.id)]);
      setAutoSaveState('saved');
      setLastSavedAt(formatTimeHHMM(new Date(saved.updated_at)));
      setShowSaveModal(false);
      say(`Proyek "${saved.title}" tersimpan di Supabase!`);
    } catch (err) {
      say(err instanceof Error ? err.message : 'Gagal menyimpan proyek.');
    } finally {
      setSavingProject(false);
    }
  };

  const openSavedProject = (proj: SavedProject) => {
    const handleUsed = proj.ig_handle || igHandle;
    setSlides(proj.slides);
    setArticleText(proj.article_text);
    if (proj.ig_handle) setIgHandle(proj.ig_handle);
    currentProjectIdRef.current = proj.id;
    currentProjectTitleRef.current = proj.title;
    lastSavedSigRef.current = buildSnapshotSig(proj.slides, proj.article_text, handleUsed, proj.title);
    hasUserEditedRef.current = false;
    setCurrentProjectId(proj.id);
    setCurrentProjectTitle(proj.title);
    setAutoSaveState('saved');
    setLastSavedAt(formatTimeHHMM(new Date(proj.updated_at)));
    setCur(0);
    setShowProjectsModal(false);
    goStage('editor');
    say(`Proyek "${proj.title}" dibuka`);
    void hydrateSlideImages(proj.slides).then(hydrated => {
      if (currentProjectIdRef.current !== proj.id) return;
      setSlides(hydrated);
      lastSavedSigRef.current = buildSnapshotSig(hydrated, proj.article_text, handleUsed, proj.title);
      setRev(r => r + 1);
    });
  };

  const handleDeleteSavedProject = async (proj: SavedProject) => {
    if (!confirm(`Hapus proyek "${proj.title}" secara permanen?`)) return;
    try {
      await deleteProject(proj.id);
      setSavedProjects(prev => prev.filter(p => p.id !== proj.id));
      if (currentProjectId === proj.id) {
        currentProjectIdRef.current = null;
        currentProjectTitleRef.current = '';
        lastSavedSigRef.current = '';
        hasUserEditedRef.current = false;
        setCurrentProjectId(null);
        setCurrentProjectTitle('');
        setAutoSaveState('idle');
        setLastSavedAt('');
      }
      say(`Proyek "${proj.title}" dihapus`);
    } catch (err) {
      say(err instanceof Error ? err.message : 'Gagal menghapus proyek.');
    }
  };

  const displayName = profile?.full_name || authUser?.email?.split('@')[0] || 'Akun';
  const avatarInitials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      <header className="top-nav">
        <div className="nav-left">
          <button
            type="button"
            className="logo-btn"
            onClick={() => goStage('chatbox')}
            title="Articall – Halaman Input Artikel"
            aria-label="Articall Beranda"
          >
            <ArticallMark />
          </button>
          {stage === 'editor' && (
            <span className="crumb">Slide {cur + 1} / {slides.length}</span>
          )}
        </div>

        <nav className="nav-links" aria-label="Navigasi Utama">
          <button
            type="button"
            className={stage === 'template' ? 'on' : ''}
            onClick={() => goStage('template')}
          >
            Template
          </button>
          <button
            type="button"
            className={stage === 'paket' ? 'on' : ''}
            onClick={() => goStage('paket')}
          >
            Paket
          </button>
          <button
            type="button"
            className={stage === 'blog' ? 'on' : ''}
            onClick={() => goStage('blog')}
          >
            Blog
          </button>
        </nav>

        <div className="nav-right">
          {stage === 'chatbox' ? (
            <>
              {authUser && (
                <button
                  type="button"
                  className="btn ghost-pill"
                  onClick={() => setShowProjectsModal(true)}
                  title="Lihat semua proyek tersimpan"
                >
                  📂 Proyek{savedProjects.length > 0 ? ` (${savedProjects.length})` : ''}
                </button>
              )}
              <button
                type="button"
                className="btn ghost-pill"
                onClick={() => goStage('editor')}
                title={hasManualDraft ? 'Lanjutkan progres edit manual terakhir Anda' : 'Buka editor kanvas manual'}
              >
                {hasManualDraft ? 'Lanjutkan Editor →' : 'Editor Manual →'}
              </button>
            </>
          ) : stage === 'editor' ? (
            <>
              {progLogs.length > 0 && (
                <button
                  type="button"
                  className="log-pill"
                  onClick={() => setShowLogModal(true)}
                  title="Lihat rincian eksekusi & log sistem"
                >
                  🖥 Log Sistem{lastRunSummary ? ` · ${lastRunSummary.durationSec}d` : ''}
                </button>
              )}
              {authUser && (
                <button
                  type="button"
                  className="btn ghost-pill"
                  onClick={() => setShowProjectsModal(true)}
                  title="Lihat semua proyek tersimpan"
                >
                  📂 Proyek{savedProjects.length > 0 ? ` (${savedProjects.length})` : ''}
                </button>
              )}
              {autoSaveState !== 'idle' && (
                <button
                  type="button"
                  className={`autosave-pill is-${autoSaveState}`}
                  onClick={() => {
                    if (autoSaveState === 'local') {
                      openAuthModal('Masuk ke akun agar draf lokal ini otomatis tersimpan ke cloud Supabase (Unlimited).');
                    } else if (autoSaveState === 'error') {
                      handleOpenSaveModal();
                    }
                  }}
                  title={
                    autoSaveState === 'local'
                      ? 'Draf tersimpan di perangkat ini. Masuk akun untuk sinkronisasi cloud otomatis.'
                      : 'Status penyimpanan otomatis cloud (Unlimited)'
                  }
                >
                  {autoSaveState === 'saving'
                    ? '⏳ Menyimpan…'
                    : autoSaveState === 'pending'
                      ? '● Mengedit…'
                      : autoSaveState === 'saved'
                        ? `✓ Tersimpan${lastSavedAt ? ` · ${lastSavedAt}` : ''}`
                        : autoSaveState === 'local'
                          ? '💾 Draf lokal'
                          : '⚠ Gagal simpan'}
                </button>
              )}
              <button
                type="button"
                className="btn ghost-pill"
                onClick={handleOpenSaveModal}
                title="Ubah judul atau simpan sebagai proyek baru (Auto-save cloud aktif · Unlimited)"
              >
                💾 {currentProjectId ? 'Perbarui' : 'Simpan'}
              </button>
              <button type="button" className="btn ghost-pill" onClick={() => goStage('chatbox')}>
                ← Artikel Baru
              </button>
              <select
                className="fmt"
                value={fmt}
                onChange={e => setFmt(e.target.value as Fmt)}
                aria-label="Format unduhan"
              >
                <option value="jpeg">JPG</option>
                <option value="png">PNG</option>
              </select>
              <button
                type="button"
                className="btn ghost-pill"
                disabled={busy}
                onClick={() => run(() => downloadOne(s, cur, brand, fmt), 'Halaman terunduh')}
              >
                Halaman Ini
              </button>
              <button
                type="button"
                className="btn primary pill-cta"
                disabled={busy}
                onClick={() => {
                  if (!isPro) {
                    setUpgradeReason(
                      'Unduh serentak semua slide dalam format ZIP tersedia khusus untuk pengguna Pro Unlimited. Akun Gratis dapat mengunduh per slide lewat tombol "Halaman Ini".',
                    );
                    return;
                  }
                  run(() => downloadAll(slides, brand, fmt), 'Semua halaman terunduh (ZIP)');
                }}
              >
                {busy ? 'Memproses…' : isPro ? 'Download Semua' : '🔒 Download Semua'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn ghost-pill" onClick={() => goStage('chatbox')}>
                ← Komposer Artikel
              </button>
              {stage !== 'akun' && (
                <button type="button" className="btn primary pill-cta" onClick={() => goStage('editor')}>
                  Buka Editor →
                </button>
              )}
            </>
          )}

          {authUser ? (
            <button
              type="button"
              className={`auth-chip${stage === 'akun' ? ' on' : ''}`}
              onClick={() => goStage('akun')}
              title="Buka Profil, Proyek Tersimpan, & Role"
            >
              <i style={{ background: profile?.avatar_color || '#1877df' }}>{avatarInitials}</i>
              <span>{displayName}</span>
              {profile?.role === 'admin' && <em>ADMIN</em>}
            </button>
          ) : (
            <button type="button" className="btn ghost-pill" onClick={() => openAuthModal()}>
              Masuk
            </button>
          )}
        </div>
      </header>

      {stage === 'chatbox' ? (
        <main className="hero-wrap">
          <section className="hero-shell">
            <h1 className="hero-headline">
              Punya ide tapi kalo gabisa<br />disampaikan ya percuma!!!
            </h1>

            {/* Kartu 1: Komposer Artikel Utama */}
            <div className="composer-card">
              <div className={`quota-bar${!authUser ? ' guest' : isPro ? ' pro' : remainingGens === 0 ? ' empty' : ''}`}>
                {!authUser ? (
                  <>
                    <span>🔒 Masuk / daftar gratis untuk mengklaim <b>{FREE_MAX_GENERATIONS} kuota generasi</b></span>
                    <button type="button" className="quota-btn" onClick={() => openAuthModal()}>Masuk</button>
                  </>
                ) : isPro ? (
                  <>
                    <span>✦ <b>Pro Unlimited</b> · Generasi tanpa batas &amp; seluruh {SINGLE_LAYOUT_ITEMS.length} layout terbuka</span>
                    <span className="quota-pill-badge">UNLIMITED</span>
                  </>
                ) : (
                  <>
                    <span>
                      ⚡ Kuota Gratis: Tersisa <b>{remainingGens}</b> dari {FREE_MAX_GENERATIONS} generasi
                    </span>
                    <div className="quota-right">
                      <span className="quota-meter">
                        <i style={{ width: `${Math.min(100, (usedGenerations / FREE_MAX_GENERATIONS) * 100)}%` }} />
                      </span>
                      {remainingGens === 0 && (
                        <button type="button" className="quota-btn pro" onClick={() => goStage('paket')}>
                          Upgrade Pro →
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {activePreset && (
                <div className="preset-active-bar">
                  <span>🎨 Preset Aktif: <b>{activePreset.name}</b></span>
                  <button
                    type="button"
                    className="preset-clear"
                    onClick={() => setActivePreset(null)}
                    title="Lepas preset template"
                  >
                    × Lepas
                  </button>
                </div>
              )}
              <div className="composer-util">
                <span className="mode-hint">
                  {aiMode === 'verbatim'
                    ? 'Mode 1 · 100% teks asli artikel tanpa perubahan kata'
                    : 'Mode 2 · Diolah Gemini AI (kutipan, kredit & variasi slide)'}
                </span>
                <div className="util-btns">
                  <button type="button" className="util-chip" onClick={() => setArticleText(SAMPLE_NEWS_ARTICLE)}>
                    📋 Contoh Artikel
                  </button>
                  {articleText.trim().length > 0 && (
                    <button type="button" className="util-chip" onClick={() => setArticleText('')}>
                      Bersihkan
                    </button>
                  )}
                </div>
              </div>

              <textarea
                className="composer-textarea"
                rows={5}
                value={articleText}
                placeholder="Masukkan artikel anda yang ingin dijadikan postingan........"
                onChange={e => setArticleText(e.target.value)}
              />

              <div className="composer-bar">
                <div className="composer-pills">
                  <div className="pill-wrap">
                    <select
                      className="pill-select"
                      value={aiMode}
                      onChange={e => setAiMode(e.target.value as AiMode)}
                      aria-label="Mode pemrosesan artikel"
                    >
                      <option value="verbatim">Mode 1 · Teks Asli</option>
                      <option value="ai">Mode 2 · Gemini AI</option>
                    </select>
                  </div>

                  <div className="pill-wrap">
                    <select
                      className="pill-select"
                      value={aiSlideCount}
                      onChange={e => setAiSlideCount(e.target.value as SlideCountMode)}
                      aria-label="Target jumlah slide"
                    >
                      <option value="auto">Berapa slide?</option>
                      <option value="2">2 Slide Isi</option>
                      <option value="3">3 Slide Isi</option>
                      <option value="4">4 Slide Isi</option>
                      <option value="5">5 Slide Isi</option>
                      <option value="6">6 Slide Isi</option>
                    </select>
                  </div>

                  {aiMode === 'ai' ? (
                    <div className="pill-wrap">
                      <select
                        className="pill-select"
                        value={aiWordCount}
                        onChange={e => setAiWordCount(e.target.value as WordCountMode)}
                        aria-label="Kepadatan kata per slide"
                      >
                        <option value="singkat">Singkat (20–30 kata)</option>
                        <option value="sedang">Sedang (40–50 kata)</option>
                        <option value="panjang">Panjang (60–80 kata)</option>
                      </select>
                    </div>
                  ) : (
                    <div className="pill-wrap">
                      <select
                        className="pill-select"
                        value={layoutStyle}
                        onChange={e => setLayoutStyle(e.target.value as VerbatimLayoutStyle)}
                        aria-label="Gaya auto-layout"
                      >
                        <option value="varied">Variasi Semua Layout</option>
                        <option value="text-focused">Fokus Teks Penuh</option>
                      </select>
                    </div>
                  )}

                  <div className="pill-wrap">
                    <select
                      className="pill-select"
                      value={activePreset?.id ?? ''}
                      onChange={e => {
                        const id = e.target.value;
                        if (!id) {
                          setActivePreset(null);
                          return;
                        }
                        const found = CAROUSEL_BUNDLES.find(b => b.id === id);
                        if (!found) return;
                        if (!isPro && isBundlePro(found.id)) {
                          setUpgradeReason(`Paket tema "${found.name}" tersedia khusus untuk pengguna Pro Unlimited.`);
                          return;
                        }
                        setActivePreset(found.preset);
                        say(`Gaya template "${found.name}" dipilih`);
                      }}
                      aria-label="Pilih gaya template carousel"
                    >
                      <option value="">Gaya: Otomatis (Modern Gradient)</option>
                      {activePreset && !CAROUSEL_BUNDLES.some(b => b.id === activePreset.id) && (
                        <option value={activePreset.id}>Gaya: {activePreset.name}</option>
                      )}
                      {CAROUSEL_BUNDLES.map(b => {
                        const locked = !isPro && isBundlePro(b.id);
                        return (
                          <option key={b.id} value={b.id}>
                            Gaya: {b.name}{locked ? ' (PRO)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  className="create-btn"
                  disabled={aiBusy}
                  onClick={() => generateFromArticle(false)}
                >
                  {aiBusy ? `Memproses (${progPercent}%)…` : 'Create'}
                </button>
              </div>
            </div>

            {/* Kartu 2: Perspektif / Konteks Tambahan */}
            <div className="extra-card">
              <div className="extra-head">
                <span className="extra-label">Apakah anda ada hal yang harus ditambahkan?</span>
                <label className="handle-inline" title="Username akun untuk slide penutup">
                  <span>Akun IG:</span>
                  <input
                    type="text"
                    value={igHandle}
                    placeholder="@akunmedia"
                    onChange={e => setIgHandle(e.target.value)}
                  />
                </label>
              </div>
              <textarea
                className="extra-input"
                rows={2}
                value={aiInstruction}
                placeholder="Masukkan perspektif tambahan dari anda...."
                onChange={e => setAiInstruction(e.target.value)}
              />
            </div>

            {/* Panel Progress Real-Time & Log Sistem (muncul saat/setelah proses) */}
            {(aiBusy || progLogs.length > 0) && (
              <div className={`prog-card hero-prog${aiBusy ? ' running' : ''}`} aria-live="polite">
                <div className="prog-head">
                  <div className="prog-status">
                    <span className={`prog-dot${aiBusy ? ' pulse' : progPercent === 100 && !aiError ? ' ok' : ' err'}`} />
                    <b>{progMsg || 'Menunggu proses…'}</b>
                  </div>
                  <div className="prog-meta">
                    <span className="prog-time">{elapsedSec.toFixed(1)} dtk</span>
                    <span className="prog-pct">{progPercent}%</span>
                    {aiBusy && (
                      <button
                        type="button"
                        className="btn small danger"
                        style={{ marginTop: 0 }}
                        onClick={() => genAbortRef.current?.abort()}
                      >
                        Batalkan
                      </button>
                    )}
                  </div>
                </div>

                <div className="prog-track">
                  <div className={`prog-fill${aiBusy ? ' shimmer' : ''}`} style={{ width: `${progPercent}%` }} />
                </div>

                <div className="prog-steps">
                  {PIPELINE_STEPS.map((st, idx) => {
                    const curIdx = STEP_ORDER[progStep];
                    const state = progPercent === 100 || idx < curIdx ? 'done' : idx === curIdx && aiBusy ? 'active' : 'idle';
                    return (
                      <div key={st.id} className={`pstep ${state}`}>
                        <i>{state === 'done' ? '✓' : idx + 1}</i>
                        <span>{st.label}</span>
                      </div>
                    );
                  })}
                </div>

                {progPreview && (progPreview.cover || progPreview.slides.length > 0) && (
                  <div className="prog-preview">
                    {progPreview.cover && (
                      <div className="pp-cover">
                        <small>{progPreview.kicker || 'COVER'}</small>
                        <span>{progPreview.cover}</span>
                      </div>
                    )}
                    {progPreview.slides.length > 0 && (
                      <div className="pp-slides">
                        {progPreview.slides.map((sl, i) => (
                          <span key={i} className="pp-chip">
                            <b>#{i + 1} · {sl.template}</b> {sl.title}
                          </span>
                        ))}
                        {progPreview.hasOutro && <span className="pp-chip ok">✓ Penutup</span>}
                      </div>
                    )}
                  </div>
                )}

                <div className="prog-log-head">
                  <button type="button" className="log-toggle" onClick={() => setShowDevLog(v => !v)}>
                    {showDevLog ? '▾ Sembunyikan' : '▸ Tampilkan'} Log Proses Sistem ({progLogs.length} event)
                  </button>
                </div>
                {showDevLog && (
                  <div className="prog-log" ref={logBoxRef}>
                    {progLogs.map((l, idx) => (
                      <div key={idx} className="log-line">
                        <code>{l.time}</code>
                        <span>{l.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {aiNote && <p className="tip hero-alert">{aiNote}</p>}
            {aiError && (
              <div className="warn hero-alert">
                <p style={{ margin: 0 }}>⚠ {aiError}</p>
                {!isPro && authUser && (
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#a7f3d0' }}>
                    ✓ Kuota gratis Anda tetap utuh (tidak berkurang karena proses gagal/dibatalkan).
                  </p>
                )}
                {(needsApiUrl || (isNative && aiMode === 'ai')) && (
                  <div className="api-url-box">
                    <span className="field-label">URL Backend Vercel (untuk Mode 2 Gemini AI)</span>
                    <div className="gfont-row">
                      <input
                        type="text"
                        value={apiUrlDraft}
                        placeholder="https://articall.vercel.app"
                        onChange={e => setApiUrlDraft(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn small primary"
                        onClick={() => {
                          const normalized = apiUrlDraft.trim().replace(/\/+$/, '');
                          if (!normalized) {
                            say('Masukkan URL Vercel terlebih dahulu');
                            return;
                          }
                          setApiBaseUrl(normalized);
                          if (typeof window !== 'undefined') {
                            window.localStorage.setItem('articall_api_base_url', normalized);
                          }
                          generateFromArticle(false, normalized);
                        }}
                      >
                        Simpan &amp; Coba Lagi
                      </button>
                    </div>
                  </div>
                )}
                {(aiNeedsKey || isNative) && (
                  <button type="button" className="btn small" style={{ marginTop: 8 }} onClick={() => generateFromArticle(true)}>
                    Gunakan Simulasi Lokal ({isNative ? 'Offline' : 'Tanpa API Key'})
                  </button>
                )}
              </div>
            )}

            {authUser && savedProjects.length > 0 && (
              <div className="saved-strip-card">
                <div className="saved-strip-head">
                  <div>
                    <strong>📂 Proyek Tersimpan</strong>
                    <span>{savedProjects.length} proyek siap dibuka kembali</span>
                  </div>
                  <button type="button" className="btn ghost-pill" onClick={() => goStage('akun')}>
                    Kelola Semua →
                  </button>
                </div>
                <div className="saved-mini-grid">
                  {savedProjects.slice(0, 6).map(proj => (
                    <button
                      key={proj.id}
                      type="button"
                      className="saved-mini-item"
                      onClick={() => openSavedProject(proj)}
                      title={`Buka "${proj.title}"`}
                    >
                      <div className="proj-thumb-box">
                        {proj.slides[0] && <SlideThumb slide={proj.slides[0]} brand={brand} w={72} rev={rev} />}
                      </div>
                      <span className="saved-mini-title">{proj.title}</span>
                      <small>{proj.slide_count} slide</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </main>
      ) : stage === 'template' ? (
        <TemplateView
          brand={brand}
          rev={rev}
          activePreset={activePreset}
          isPro={isPro}
          onUseForArticle={preset => {
            setActivePreset(preset);
            goStage('chatbox');
            say(`Preset "${preset.name}" dipilih untuk artikel Anda`);
          }}
          onEditDirectly={(nextSlides, startIdx = 0) => {
            hasUserEditedRef.current = true;
            setHasManualDraft(true);
            setCurrentProjectId(null);
            setCurrentProjectTitle('');
            currentProjectIdRef.current = null;
            currentProjectTitleRef.current = '';
            lastSavedSigRef.current = '';
            setSlides(nextSlides);
            setCur(startIdx);
            setAutoSaveState('local');
            goStage('editor');
            say('Template dimuat ke Editor');
          }}
          onRequireUpgrade={reason => setUpgradeReason(reason)}
        />
      ) : stage === 'paket' ? (
        <PaketView profile={profile} onStartFree={() => goStage('chatbox')} />
      ) : stage === 'blog' ? (
        <BlogView profile={profile} onOpenAuth={() => openAuthModal('Masuk sebagai Admin untuk menulis update Blog')} onToast={say} />
      ) : stage === 'akun' ? (
        <AccountView
          profile={profile}
          authLoading={authLoading}
          usedGenerations={usedGenerations}
          brand={brand}
          rev={rev}
          onQuotaReset={() => setUsedGenerations(0)}
          onOpenAuth={() => openAuthModal()}
          onSignOut={handleSignOut}
          onProfileUpdated={next => {
            setProfile(next);
            if (next.ig_handle) setIgHandle(next.ig_handle);
          }}
          onOpenProject={openSavedProject}
          onProjectsChange={setSavedProjects}
          onToast={say}
        />
      ) : (
        <main className="app">
          {/* ===== Kolom Kiri: Preview Mengambang + Tombol Aksi + Filmstrip ===== */}
          <section className="stage">
            <div className="canvas-wrap">
              <canvas ref={cvRef} id="cv" width={W} height={H} />
            </div>
            {over && (
              <p className="warn center">
                ⚠ Teks terlalu panjang untuk template ini, sebagian dipotong. Persingkat atau pilih template teks penuh.
              </p>
            )}

            <div className="stage-actions">
              <button
                type="button"
                className="sbtn"
                onClick={() => setCur(c => Math.max(0, c - 1))}
                disabled={cur === 0}
              >
                &lt; Prev
              </button>
              <button
                type="button"
                className="sbtn"
                onClick={() => setCur(c => Math.min(slides.length - 1, c + 1))}
                disabled={cur === slides.length - 1}
              >
                Next &gt;
              </button>
              <button type="button" className="sbtn" onClick={dup}>
                Duplicate
              </button>
              <button
                type="button"
                className="sbtn danger-solid"
                onClick={del}
                disabled={slides.length < 2}
                title="Hapus halaman ini"
                aria-label="Hapus halaman ini"
              >
                <TrashIcon />
              </button>
              <span className="sbtn-sep" aria-hidden="true" />
              <button
                type="button"
                className="sbtn ghost"
                onClick={() => move(-1)}
                disabled={cur === 0}
                title="Geser urutan slide ke kiri"
              >
                ← Geser
              </button>
              <button
                type="button"
                className="sbtn ghost"
                onClick={() => move(1)}
                disabled={cur === slides.length - 1}
                title="Geser urutan slide ke kanan"
              >
                Geser →
              </button>
              <button
                type="button"
                className="sbtn ghost"
                onClick={handleNewManualProject}
                title="Mulai draf editor baru dari awal"
              >
                Baru
              </button>
            </div>

            <ol className="strip">
              {slides.map((sl, i) => (
                <li key={sl.id} className={i === cur ? 'active' : ''} onClick={() => setCur(i)}>
                  <SlideThumb slide={sl} brand={brand} w={92} rev={rev} />
                  <b>{i + 1} · {PAGE_TYPE_BADGE[sl.type]}</b>
                </li>
              ))}
              <li className="add" onClick={add} title="Tambah halaman">
                <span>＋</span>
                <small>Tambah</small>
              </li>
            </ol>
          </section>

          {/* ===== Kolom Kanan: Kartu Kustomisasi Mengambang ===== */}
          <aside className="panel">
            <nav className="tabs" role="tablist">
              {TABS.map(t => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={tab === t.id ? 'on' : ''}
                  onClick={() => setTab(t.id)}
                >
                  <i>{t.n}</i>{t.label}
                </button>
              ))}
            </nav>

            <div className="tab-body">
              {tab === 'template' && (<>
                <button type="button" className="ai-banner" onClick={() => goStage('chatbox')}>
                  ← Ganti / Proses Artikel Baru <b>Buka Chatbox →</b>
                </button>
                <section>
                  <h2>Paket Tema (3 Gaya)</h2>
                  <div className="bundle-quick-row">
                    {CAROUSEL_BUNDLES.map(b => {
                      const locked = !isPro && isBundlePro(b.id);
                      const isOn = activePreset?.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          className={`bundle-quick-btn${isOn ? ' on' : ''}${locked ? ' locked' : ''}`}
                          onClick={() => {
                            if (locked) {
                              setUpgradeReason(`Paket tema "${b.name}" tersedia khusus untuk pengguna Pro Unlimited.`);
                              return;
                            }
                            hasUserEditedRef.current = true;
                            setActivePreset(b.preset);
                            setSlides(prev => applyPresetToSlides(prev, b.preset));
                            say(`Paket tema "${b.name}" diterapkan ke seluruh slide!`);
                          }}
                          title={b.subtitle}
                        >
                          <span>{b.name}</span>
                          {locked && <em className="tpl-pro-tag">🔒 PRO</em>}
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section>
                  <h2>Jenis halaman</h2>
                  <div className="seg">
                    {PAGE_TYPES.map(t => (
                      <button key={t.id} type="button" className={s.type === t.id ? 'on' : ''} onClick={() => changeType(t.id)}>{t.label}</button>
                    ))}
                  </div>
                </section>
                <section>
                  <h2>Pilih template</h2>
                  <div className="tpl">
                    {TEMPLATES[s.type].map(t => {
                      const locked = !isPro && isTemplatePro(s.type, t.id);
                      return (
                        <button
                          key={`${s.type}-${t.id}`}
                          type="button"
                          className={`${s.template === t.id ? 'on' : ''}${locked ? ' locked' : ''}`}
                          onClick={() => {
                            if (locked) {
                              setUpgradeReason(`Layout "${t.label}" tersedia khusus untuk pengguna Pro Unlimited.`);
                              return;
                            }
                            patch({ template: t.id });
                          }}
                        >
                          <SlideThumb slide={s} template={t.id} brand={brand} w={120} rev={rev} />
                          <span>{t.label}</span>
                          {locked && <em className="tpl-pro-tag">🔒 PRO</em>}
                        </button>
                      );
                    })}
                  </div>
                </section>
                <button type="button" className="next" onClick={() => setTab('isi')}>Lanjut: isi konten →</button>
              </>)}

              {tab === 'isi' && (<>
                <p className="tip">Mengedit <b>{PAGE_TYPES.find(p => p.id === s.type)?.label}</b> · {tpl.label}</p>
                <section>
                  <h2>Teks</h2>
                  {has('kicker') && (
                    <label className="f"><span className="field-label">Label / kategori</span>
                      <input type="text" value={s.kicker} placeholder="mis. BERITA UTAMA" onChange={e => patch({ kicker: e.target.value })} /></label>
                  )}
                  {has('title') && (
                    <label className="f"><span className="field-label">{tpl.titleLabel ?? 'Judul'}</span>
                      <textarea rows={2} value={s.title} onChange={e => patch({ title: e.target.value })} /></label>
                  )}
                  {has('body') && (
                    <label className="f"><span className="field-label">{tpl.bodyLabel ?? 'Isi'}</span>
                      <textarea rows={6} value={s.body} onChange={e => patch({ body: e.target.value })} /></label>
                  )}
                  {has('handle') && (
                    <label className="f"><span className="field-label">Akun media sosial</span>
                      <input type="text" value={s.handle} placeholder="@akunmedia" onChange={e => patch({ handle: e.target.value })} /></label>
                  )}
                </section>

                {has('credits') && (
                  <section>
                    <h2>Penulis &amp; sumber</h2>
                    <div className="credits">
                      {s.credits.map((cr, i) => (
                        <div className="crow" key={i}>
                          <select value={cr.role} onChange={e => setCredit(i, { role: e.target.value })}>
                            {CREDIT_ROLES.map(r => <option key={r}>{r}</option>)}</select>
                          <input type="text" value={cr.name} placeholder="Nama" onChange={e => setCredit(i, { name: e.target.value })} />
                          <button type="button" className="x" title="Hapus baris" onClick={() => patch({ credits: s.credits.filter((_, j) => j !== i) })}>×</button>
                        </div>
                      ))}
                    </div>
                    {s.credits.length < 4 && (
                      <button type="button" className="btn small" onClick={() => patch({ credits: [...s.credits, { role: 'Editor', name: '' }] })}>＋ Tambah baris</button>
                    )}
                  </section>
                )}

                {(tpl.image || has('qr') || has('photoCredit') || tpl.hasBadgeImg) && (
                  <section>
                    <h2>Gambar{tpl.multiImage ? ' & Kolase' : ''}</h2>
                    {tpl.image && (<>
                      <ImagePicker label={tpl.multiImage ? 'Foto 1 (Atas)' : 'Foto utama'} hint="Klik atau seret foto ke sini" value={s.img}
                        onFile={im => patch({ img: im, imgUrl: undefined, origImg: null, isCutout: false, zoom: 1, px: 0, py: 0 })}
                        onClear={() => patch({ img: null, imgUrl: undefined, origImg: null, isCutout: false, zoom: 1, px: 0, py: 0 })} />

                      {s.img && (
                        <div className="cutout-box">
                          <div className="cutout-actions">
                            <button
                              type="button"
                              className="btn small primary"
                              disabled={cutoutBusy}
                              onClick={handleRunCutout}
                            >
                              {cutoutBusy ? cutoutStatus || 'Memproses AI…' : '✂️ Hapus Background (AI Cutout)'}
                            </button>
                            {s.origImg && !cutoutBusy && (
                              <button
                                type="button"
                                className="btn small"
                                onClick={() => patch({ img: s.origImg, imgUrl: undefined, isCutout: false, zoom: 1, px: 0, py: 0 })}
                              >
                                ↩ Foto Asli
                              </button>
                            )}
                          </div>
                          <label className="check" style={{ marginTop: 8, marginBottom: 0 }}>
                            <input
                              type="checkbox"
                              checked={s.isCutout}
                              onChange={e => patch({ isCutout: e.target.checked })}
                            />
                            Mode subjek cutout (tanpa crop)
                          </label>
                        </div>
                      )}

                      {tpl.multiImage === 3 && (
                        <div className="multi-img-grid">
                          <ImagePicker
                            label="Foto 2 (Bawah Kiri)"
                            hint="Foto dokumentasi kiri"
                            value={s.img2}
                            onFile={im => patch({ img2: im, img2Url: undefined })}
                            onClear={() => patch({ img2: null, img2Url: undefined })}
                          />
                          <ImagePicker
                            label="Foto 3 (Bawah Kanan)"
                            hint="Foto dokumentasi kanan"
                            value={s.img3}
                            onFile={im => patch({ img3: im, img3Url: undefined })}
                            onClear={() => patch({ img3: null, img3Url: undefined })}
                          />
                        </div>
                      )}

                      {s.img && (<>
                        <Range label="Zoom" value={s.zoom} min={1} max={3} step={0.01} suffix="×" onChange={v => patch({ zoom: v })} />
                        <Range label="Geser kiri–kanan" value={s.px} min={-100} max={100} onChange={v => patch({ px: v })} />
                        <Range label="Geser atas–bawah" value={s.py} min={-100} max={100} onChange={v => patch({ py: v })} />
                        <button type="button" className="btn small" onClick={() => patch({ zoom: 1, px: 0, py: 0 })}>Reset posisi foto</button>
                      </>)}
                    </>)}

                    {tpl.hasBadgeImg && (
                      <ImagePicker
                        label="Logo Topik / Kiri Atas (opsional)"
                        hint="Contoh: logo liga, acara, atau rubrik (PNG transparan)"
                        value={s.badgeImg}
                        onFile={im => patch({ badgeImg: im, badgeImgUrl: undefined })}
                        onClear={() => patch({ badgeImg: null, badgeImgUrl: undefined })}
                      />
                    )}

                    {has('photoCredit') && (
                      <label className="f" style={{ marginTop: 10 }}>
                        <span className="field-label">Kredit foto (vertikal 90°)</span>
                        <input
                          type="text"
                          value={s.photoCredit}
                          placeholder="mis. Dok. Redaksi / Nama Fotografer"
                          onChange={e => patch({ photoCredit: e.target.value })}
                        />
                      </label>
                    )}

                    {has('qr') && (
                      <ImagePicker label="Gambar QR" hint="Klik atau seret gambar QR" value={s.qr}
                        onFile={im => patch({ qr: im, qrUrl: undefined })} onClear={() => patch({ qr: null, qrUrl: undefined })} />
                    )}
                  </section>
                )}
                <button type="button" className="next" onClick={() => setTab('gaya')}>Lanjut: atur gaya →</button>
              </>)}

              {tab === 'gaya' && (<>
                <section>
                  <h2>Palet warna <small>halaman {cur + 1}</small></h2>
                  {(['dark', 'light'] as const).map(mode => (
                    <div key={mode}>
                      <p className="sub">{mode === 'dark' ? 'Gelap' : 'Terang'}</p>
                      <div className="pal">
                        {PALETTES.filter(p => p.mode === mode).map(p => (
                          <button key={p.id} type="button" className={s.palette === p.id ? 'on' : ''} title={p.name}
                            onClick={() => {
                              if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
                              pendingColorRef.current = null;
                              patch({ palette: p.id, custom: { bg: p.bg, fg: p.fg, sub: p.sub, accent: p.accent } });
                            }}>
                            <i style={{ background: p.bg }}><b style={{ background: p.accent }} /></i>
                            <span>{p.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div className={`custom-box${s.palette === 'custom' ? ' on' : ''}`}>
                    <p className="sub">Kustom (eksplor warna sendiri){s.palette === 'custom' ? ' · Aktif' : ''}</p>
                    <div className="custom-pal">
                      {([
                        ['bg', 'Latar'],
                        ['accent', 'Aksen'],
                        ['fg', 'Teks Judul'],
                        ['sub', 'Teks Isi'],
                      ] as const).map(([key, label]) => (
                        <label className="c-item" key={key}>
                          <span>{label}</span>
                          <div>
                            <input type="color" value={curPal[key]} onChange={e => setCustomColor({ [key]: e.target.value })} />
                            <code>{curPal[key].toUpperCase()}</code>
                          </div>
                        </label>
                      ))}
                    </div>
                    <div className="pal-actions">
                      <button type="button" className="btn small" onClick={() => {
                        const auto = autoTextForBg(curPal.bg);
                        setCustomColor({ fg: auto.fg, sub: auto.sub }, true);
                      }}>Sesuaikan kontras teks otomatis</button>
                      <button type="button" className="btn small" onClick={() => {
                        hasUserEditedRef.current = true;
                        setSlides(a => a.map(x => ({ ...x, palette: s.palette, custom: { ...s.custom } })));
                        say('Warna diterapkan ke semua halaman');
                      }}>Terapkan warna ini ke semua halaman</button>
                    </div>
                  </div>
                </section>

                <section>
                  <h2>Font <small>halaman {cur + 1}</small></h2>
                  <label className="f"><span className="field-label">Semua teks di halaman ini</span>
                    <select value={mixedFonts ? '' : s.pageFont} onChange={e => e.target.value && applyPageFont(e.target.value)}>
                      {mixedFonts && <option value="">Campuran (kustom per teks)</option>}
                      {fonts.map(f => <option key={f.id} value={f.family}>{f.label}</option>)}
                    </select>
                  </label>
                  <div className="font-grid">
                    <label className="f"><span className="field-label">Font Judul</span>
                      <select value={s.titleFont} onChange={e => patch({ titleFont: e.target.value })}>
                        {fonts.map(f => <option key={f.id} value={f.family}>{f.label}</option>)}
                      </select>
                    </label>
                    <label className="f"><span className="field-label">Font Isi / Kutipan</span>
                      <select value={s.bodyFont} onChange={e => patch({ bodyFont: e.target.value })}>
                        {fonts.map(f => <option key={f.id} value={f.family}>{f.label}</option>)}
                      </select>
                    </label>
                    <label className="f"><span className="field-label">Font Label &amp; Sumber</span>
                      <select value={s.metaFont} onChange={e => patch({ metaFont: e.target.value })}>
                        {fonts.map(f => <option key={f.id} value={f.family}>{f.label}</option>)}
                      </select>
                    </label>
                  </div>

                  <div className="pal-actions">
                    <label className="check" style={{ width: '100%', marginBottom: 4 }}>
                      <input type="checkbox" checked={s.titleItalic} onChange={e => patch({ titleItalic: e.target.checked })} />
                      Judul Miring (Bold Italic)
                    </label>
                    <button type="button" className="btn small" onClick={() => setShowCustomFont(v => !v)}>
                      {showCustomFont ? 'Tutup Font Custom' : '＋ Tambah Font Custom'}
                    </button>
                    <button type="button" className="btn small" onClick={() => {
                      hasUserEditedRef.current = true;
                      setSlides(a => a.map(x => ({
                        ...x, pageFont: s.pageFont, titleFont: s.titleFont, bodyFont: s.bodyFont, metaFont: s.metaFont, titleItalic: s.titleItalic,
                      })));
                      say('Font diterapkan ke semua halaman');
                    }}>Terapkan font halaman ini ke semua halaman</button>
                  </div>

                  {showCustomFont && (
                    <div className="custom-font-box">
                      <button type="button" className="btn small" onClick={() => fontFileRef.current?.click()}>
                        Unggah File Font (.ttf / .otf / .woff / .woff2)
                      </button>
                      <input ref={fontFileRef} type="file" accept=".ttf,.otf,.woff,.woff2,font/*" hidden
                        onChange={e => { onUploadFont(e.target.files?.[0]); e.target.value = ''; }} />
                      <div className="gfont-row">
                        <input type="text" value={fontNameInput} placeholder="Nama Google Font / font lokal (mis. Bebas Neue)"
                          onChange={e => setFontNameInput(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') onAddGoogleFont(); }} />
                        <button type="button" className="btn small primary" onClick={onAddGoogleFont}>Tambah</button>
                      </div>
                    </div>
                  )}
                </section>

                <section>
                  <h2>Logo &amp; Badge Akun</h2>
                  <ImagePicker label="File logo (dipakai semua halaman)" hint="Klik atau seret logo (PNG transparan disarankan)" value={brand.logo}
                    onFile={im => patchBrand({ logo: im })} onClear={() => patchBrand({ logo: null })} />
                  <label className="check">
                    <input type="checkbox" checked={brand.show} onChange={e => patchBrand({ show: e.target.checked })} /> Tampilkan logo
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={s.showHandleBadge} onChange={e => patch({ showHandleBadge: e.target.checked })} /> Tampilkan badge @handle di pojok atas
                  </label>
                  {has('handle') && (
                    <label className="f" style={{ marginBottom: 10 }}>
                      <span className="field-label">Teks badge @handle</span>
                      <input type="text" value={s.handle} placeholder="@akunmedia" onChange={e => patch({ handle: e.target.value })} />
                    </label>
                  )}
                  <div className="field-label">Posisi logo di halaman ini</div>
                  <div className="pos">
                    {LOGO_POS.map(p => (
                      <button key={p.id} type="button" className={s.logoPos === p.id ? 'on' : ''} onClick={() => patch({ logoPos: p.id })}>
                        <i className={`p-${p.id}`} /><span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="muted">Posisi bawah selalu berada tepat di atas judul.</p>
                  <button type="button" className="btn small" onClick={() => {
                    hasUserEditedRef.current = true;
                    setSlides(a => a.map(x => ({ ...x, logoPos: s.logoPos, showHandleBadge: s.showHandleBadge, handle: s.handle })));
                  }}>
                    Terapkan logo &amp; badge ke semua halaman</button>
                </section>

                {tpl.grad && (
                  <section>
                    <h2>Keterbacaan teks</h2>
                    <Range label="Ketebalan gradasi gelap" value={s.grad} min={0} max={85} suffix="%" onChange={v => patch({ grad: v })} />
                  </section>
                )}
              </>)}
            </div>
          </aside>
        </main>
      )}

      {showLogModal && (
        <div className="modal-bg" onClick={() => setShowLogModal(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Log Proses Sistem" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>🖥 Rincian Eksekusi &amp; Log Sistem AI</h3>
                <p>
                  {lastRunSummary
                    ? `Engine: ${lastRunSummary.modelUsed} · Durasi: ${lastRunSummary.durationSec} detik · Output: ${lastRunSummary.slideTotal} halaman`
                    : 'Riwayat tahapan pemrosesan artikel terakhir'}
                </p>
              </div>
              <button type="button" className="close" onClick={() => setShowLogModal(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <div className="prog-steps" style={{ marginBottom: 14 }}>
                {PIPELINE_STEPS.map(st => (
                  <div key={st.id} className="pstep done">
                    <i>✓</i>
                    <span>{st.label}</span>
                  </div>
                ))}
              </div>
              <div className="prog-log modal-log">
                {progLogs.map((l, idx) => (
                  <div key={idx} className="log-line">
                    <code>{l.time}</code>
                    <span>{l.text}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn primary" onClick={() => setShowLogModal(false)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {showSaveModal && (
        <div className="modal-bg" onClick={() => setShowSaveModal(false)}>
          <form className="modal save-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()} onSubmit={handleConfirmSaveProject}>
            <div className="modal-head">
              <div>
                <h3>💾 {currentProjectId ? 'Perbarui Proyek di Cloud' : 'Simpan Proyek ke Supabase'}</h3>
                <p>Simpan susunan {slides.length} slide &amp; teks artikel agar bisa dibuka lagi kapan saja</p>
              </div>
              <button type="button" className="close" onClick={() => setShowSaveModal(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <label className="f" style={{ marginBottom: 0 }}>
                <span className="field-label">Nama Proyek Carousel</span>
                <input
                  type="text"
                  autoFocus
                  required
                  value={saveTitleDraft}
                  placeholder="Mis. Liputan Festival Kampus 2026"
                  onChange={e => setSaveTitleDraft(e.target.value)}
                />
              </label>
              <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
                Catatan: teks, layout, warna, dan font disimpan ke cloud; foto unggahan lokal tetap disiapkan ulang di perangkat saat ekspor.
              </p>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn ghost-pill" onClick={() => setShowSaveModal(false)}>Batal</button>
              {currentProjectId && (
                <button
                  type="button"
                  className="btn ghost-pill"
                  disabled={savingProject}
                  onClick={async () => {
                    if (!authUser) return;
                    setSavingProject(true);
                    try {
                      const copy = await saveProject({
                        userId: authUser.id,
                        title: saveTitleDraft || `${currentProjectTitle} (Baru)`,
                        articleText,
                        igHandle,
                        slides,
                      });
                      currentProjectIdRef.current = copy.id;
                      currentProjectTitleRef.current = copy.title;
                      lastSavedSigRef.current = buildSnapshotSig(slides, articleText, igHandle, copy.title);
                      hasUserEditedRef.current = true;
                      setCurrentProjectId(copy.id);
                      setCurrentProjectTitle(copy.title);
                      setSavedProjects(prev => [copy, ...prev.filter(p => p.id !== copy.id)]);
                      setAutoSaveState('saved');
                      setLastSavedAt(formatTimeHHMM(new Date(copy.updated_at)));
                      setShowSaveModal(false);
                      say(`Disimpan sebagai proyek baru "${copy.title}"`);
                    } catch (err) {
                      say(err instanceof Error ? err.message : 'Gagal menyimpan proyek.');
                    } finally {
                      setSavingProject(false);
                    }
                  }}
                >
                  Simpan Sebagai Baru
                </button>
              )}
              <button type="submit" className="btn primary pill-cta" disabled={savingProject}>
                {savingProject ? 'Menyimpan…' : currentProjectId ? 'Perbarui Proyek' : 'Simpan Proyek'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showProjectsModal && (
        <div className="modal-bg" onClick={() => setShowProjectsModal(false)}>
          <div className="modal proj-list-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>📂 Proyek Tersimpan Saya</h3>
                <p>Pilih carousel yang pernah Anda simpan ke Supabase untuk langsung diedit ulang</p>
              </div>
              <button type="button" className="close" onClick={() => setShowProjectsModal(false)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              {savedProjects.length === 0 ? (
                <div className="acct-empty" style={{ padding: '24px 16px' }}>
                  Belum ada proyek yang disimpan. Setelah membuat carousel di Editor, klik tombol <b>💾 Simpan</b> di pojok kanan atas.
                </div>
              ) : (
                <div className="proj-modal-list">
                  {savedProjects.map(proj => {
                    const isActive = proj.id === currentProjectId;
                    return (
                      <div key={proj.id} className={`proj-modal-row ${isActive ? 'is-active' : ''}`}>
                        <div className="proj-thumb-box">
                          {proj.slides[0] && <SlideThumb slide={proj.slides[0]} brand={brand} w={64} rev={rev} />}
                        </div>
                        <div className="proj-modal-info">
                          <div className="proj-modal-title-row">
                            <strong>{proj.title}</strong>
                            {isActive && <span className="proj-active-pill">Sedang Dibuka</span>}
                          </div>
                          <small>
                            {proj.slide_count} slide · {proj.ig_handle} · {formatIndonesianDate(new Date(proj.updated_at))}
                          </small>
                        </div>
                        <div className="proj-modal-actions">
                          <button type="button" className="btn primary small" onClick={() => openSavedProject(proj)}>
                            Buka
                          </button>
                          <button type="button" className="btn small danger-ghost" onClick={() => handleDeleteSavedProject(proj)}>
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn ghost-pill"
                onClick={() => {
                  setShowProjectsModal(false);
                  goStage('akun');
                }}
              >
                Buka Halaman Akun →
              </button>
              <button type="button" className="btn primary pill-cta" onClick={() => setShowProjectsModal(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {showAuthModal && (
        <AuthModal
          reason={authReason}
          onClose={() => setShowAuthModal(false)}
          onSuccess={msg => say(msg)}
        />
      )}

      {upgradeReason && (
        <div className="modal-bg" onClick={() => setUpgradeReason(null)}>
          <div className="modal save-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>👑 Fitur Khusus Pro Unlimited</h3>
                <p>Tingkatkan akun Anda untuk membuka seluruh kemampuan Articall</p>
              </div>
              <button type="button" className="close" onClick={() => setUpgradeReason(null)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <div className="pro-lock-callout" style={{ marginBottom: 14 }}>
                <b>Akses Dibatasi pada Paket Gratis</b>
                <p>{upgradeReason}</p>
              </div>
              <ul className="upgrade-list">
                <li><span>✦</span> Generasi artikel <b>tanpa batas (Unlimited)</b> untuk Mode 1 &amp; Mode 2 AI</li>
                <li><span>✦</span> Buka seluruh <b>{CAROUSEL_BUNDLES.length} Paket Tema</b> &amp; <b>{SINGLE_LAYOUT_ITEMS.length} Layout Kanvas</b></li>
                <li><span>✦</span> Aktifkan <b>Download Semua (ZIP)</b> sekaligus dalam satu klik</li>
              </ul>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn ghost-pill" onClick={() => setUpgradeReason(null)}>
                Nanti Saja
              </button>
              <button
                type="button"
                className="btn primary pill-cta"
                onClick={() => {
                  setUpgradeReason(null);
                  goStage('paket');
                }}
              >
                Lihat Paket Pro Unlimited →
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
