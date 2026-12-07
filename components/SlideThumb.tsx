'use client';
import { useEffect, useRef } from 'react';
import { Brand, H, Slide, W } from '@/lib/types';
import { renderSlide } from '@/lib/render';

export default function SlideThumb({
  slide,
  template,
  brand,
  w,
  rev = 0,
}: {
  slide: Slide;
  template?: string;
  brand: Brand;
  w: number;
  rev?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const h = Math.round((w * H) / W);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d');
    if (!c) return;
    const target = template ? { ...slide, template } : slide;
    c.save();
    c.scale(w / W, h / H);
    renderSlide(c, target, brand);
    c.restore();
  }, [slide, template, brand, rev, w, h]);

  return <canvas ref={ref} width={w} height={h} />;
}
