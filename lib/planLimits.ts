import type { UserProfile } from './db';
import { PageType, Slide } from './types';

export const FREE_MAX_GENERATIONS = 3;

export const FREE_BUNDLE_IDS = new Set([
  'bundle-layar-malam',
  'bundle-bersih-minimalis',
]);

export const FREE_TEMPLATES: Record<PageType, string[]> = {
  cover: ['foto-bawah', 'blok-warna'],
  isi: ['foto-atas', 'teks'],
  penutup: ['qr-tengah', 'minimal'],
};

export function isProUser(profile: UserProfile | null): boolean {
  return Boolean(profile && (profile.plan === 'pro' || profile.role === 'admin'));
}

export function isBundlePro(bundleId: string): boolean {
  return !FREE_BUNDLE_IDS.has(bundleId);
}

export function isTemplatePro(type: PageType, templateId: string): boolean {
  return !FREE_TEMPLATES[type].includes(templateId);
}

/**
 * Untuk akun Gratis, pastikan hasil generate otomatis hanya memakai layout gratis
 * agar pengguna tidak tiba-tiba diarahkan ke template terkunci.
 */
export function enforceFreePlanSlides(slides: Slide[]): Slide[] {
  return slides.map(sl => {
    if (!isTemplatePro(sl.type, sl.template)) return sl;

    let fallbackTpl = 'foto-atas';
    if (sl.type === 'cover') {
      fallbackTpl = 'foto-bawah';
    } else if (sl.type === 'penutup') {
      fallbackTpl = 'qr-tengah';
    } else {
      fallbackTpl = sl.body.length > 220 ? 'teks' : 'foto-atas';
    }

    return {
      ...sl,
      template: fallbackTpl,
      byType: {
        ...sl.byType,
        [sl.type]: {
          ...sl.byType[sl.type],
          template: fallbackTpl,
        },
      },
    };
  });
}
