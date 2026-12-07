import JSZip from 'jszip';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Brand, H, Slide, W } from './types';
import { renderSlide } from './render';

export type Fmt = 'jpeg' | 'png';

function toBlob(s: Slide, brand: Brand, fmt: Fmt): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  renderSlide(c.getContext('2d')!, s, brand);
  return new Promise((res, rej) =>
    c.toBlob(b => (b ? res(b) : rej(new Error('export gagal'))), `image/${fmt}`, 0.95),
  );
}

const name = (i: number, fmt: Fmt) =>
  `articall-${String(i + 1).padStart(2, '0')}.${fmt === 'png' ? 'png' : 'jpg'}`;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      if (comma === -1) {
        reject(new Error('Gagal mengonversi file untuk penyimpanan Android.'));
        return;
      }
      resolve(res.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error('Gagal membaca data hasil ekspor.'));
    reader.readAsDataURL(blob);
  });
}

async function save(blob: Blob, filename: string) {
  if (!Capacitor.isNativePlatform()) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }

  const base64 = await blobToBase64(blob);
  const cached = await Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: Directory.Cache,
  });

  // Simpan salinan ke Documents/Articall secara best-effort (tanpa gagal karena Scoped Storage)
  try {
    await Filesystem.writeFile({
      path: `Articall/${filename}`,
      data: base64,
      directory: Directory.Documents,
      recursive: true,
    });
  } catch {
    // Beberapa versi Android membatasi penulisan langsung ke Documents; share sheet tetap tersedia.
  }

  await Share.share({
    title: filename,
    dialogTitle: 'Simpan atau Bagikan Slide Articall',
    files: [cached.uri],
  });
}

export async function downloadOne(s: Slide, i: number, brand: Brand, fmt: Fmt) {
  await save(await toBlob(s, brand, fmt), name(i, fmt));
}

export async function downloadAll(slides: Slide[], brand: Brand, fmt: Fmt) {
  const zip = new JSZip();
  for (let i = 0; i < slides.length; i++) {
    zip.file(name(i, fmt), await toBlob(slides[i], brand, fmt));
  }
  await save(await zip.generateAsync({ type: 'blob' }), 'articall-carousel.zip');
}
