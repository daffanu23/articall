import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const apiDir = path.resolve('app/api');
const backupDir = path.resolve('.api-hidden-for-mobile-build');

// Hapus cache tipe Next.js (.next-dev/types, .next/types) agar validator.ts lama tidak mereferensikan app/api saat static export
const staleTypeDirs = [
  path.resolve('.next-dev/types'),
  path.resolve('.next/types'),
  path.resolve('.next-mobile/types'),
];
for (const dir of staleTypeDirs) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

let moved = false;

try {
  if (fs.existsSync(backupDir) && !fs.existsSync(apiDir)) {
    console.log('[build:mobile] Menggunakan backup app/api sementara yang sudah ada.');
    moved = true;
  } else if (fs.existsSync(apiDir)) {
    try {
      fs.renameSync(apiDir, backupDir);
      moved = true;
    } catch (err) {
      console.error(
        '[build:mobile] Gagal memindahkan app/api sementara (pastikan "npm run dev" tidak sedang aktif):',
        err instanceof Error ? err.message : err,
      );
      process.exit(1);
    }
  }

  const res = spawnSync('npx next build', {
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      CAPACITOR_BUILD: 'true',
    },
  });

  process.exitCode = res.status ?? 1;
} finally {
  if (moved && fs.existsSync(backupDir) && !fs.existsSync(apiDir)) {
    try {
      fs.renameSync(backupDir, apiDir);
    } catch (restoreErr) {
      console.error(
        '[build:mobile] PERINGATAN: Gagal mengembalikan .api-hidden-for-mobile-build ke app/api:',
        restoreErr instanceof Error ? restoreErr.message : restoreErr,
      );
      process.exitCode = 1;
    }
  }
}
