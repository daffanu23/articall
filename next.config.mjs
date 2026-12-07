import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  if (process.env.CAPACITOR_BUILD === 'true') {
    return {
      reactStrictMode: true,
      output: 'export',
      trailingSlash: true,
      images: { unoptimized: true },
      distDir: 'out',
    };
  }

  return {
    reactStrictMode: true,
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
  };
}
