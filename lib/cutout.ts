/**
 * Helper client-only untuk menghapus latar belakang foto menggunakan AI di browser
 * (@imgly/background-removal) dengan dynamic import agar aman untuk SSR Next.js.
 */

const MAX_CUTOUT_DIM = 1400;

function imageToScaledPngBlob(img: HTMLImageElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      reject(new Error('Dimensi foto tidak valid untuk diproses AI Cutout.'));
      return;
    }

    const scale = Math.min(1, MAX_CUTOUT_DIM / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Kanvas browser tidak tersedia untuk memproses gambar.'));
      return;
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    canvas.toBlob(
      blob => {
        if (!blob) {
          reject(new Error('Gagal mengonversi foto sebelum AI Cutout.'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      0.95,
    );
  });
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat hasil gambar cutout.'));
    };
    im.src = url;
  });
}

function progressLabel(key: string): string {
  if (key.includes('fetch')) return 'Mengunduh model AI…';
  if (key.includes('compute') || key.includes('inference')) return 'Memisahkan subjek…';
  return 'Memproses AI Cutout…';
}

export async function removeImageBackground(
  sourceImg: HTMLImageElement,
  onProgress?: (stageLabel: string, percent: number) => void,
): Promise<HTMLImageElement> {
  if (typeof window === 'undefined') {
    throw new Error('AI Cutout hanya dapat dijalankan di browser.');
  }

  onProgress?.('Menyiapkan foto…', 5);
  const inputBlob = await imageToScaledPngBlob(sourceImg);

  onProgress?.('Memuat engine AI Cutout…', 12);
  const { removeBackground } = await import('@imgly/background-removal');

  const resultBlob = await removeBackground(inputBlob, {
    model: 'isnet_quint8',
    output: {
      format: 'image/png',
      quality: 0.92,
    },
    progress: (key: string, current: number, total: number) => {
      if (!onProgress) return;
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
      const pct = Math.min(96, Math.max(15, Math.round(15 + ratio * 80)));
      onProgress(progressLabel(key), pct);
    },
  });

  onProgress?.('Menyempurnakan hasil…', 98);
  const cutoutImg = await blobToImage(resultBlob);
  onProgress?.('Selesai', 100);
  return cutoutImg;
}
