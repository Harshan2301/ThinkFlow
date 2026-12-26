import { useEffect, useRef } from 'react';

interface HeroSignalProps {
  className?: string;
}

interface Layer {
  amp: number;
  freq: number;
  speed: number;
  phase: number;
  color: string;
  width: number;
  stretch: number;
}

const LAYERS: Layer[] = [
  { amp: 0.3, freq: 1.1, speed: 0.5, phase: 0.0, color: 'rgba(244, 240, 230, 0.16)', width: 1.1, stretch: 1 },
  { amp: 0.46, freq: 1.75, speed: 0.78, phase: 1.6, color: 'rgba(233, 163, 91, 0.72)', width: 1.5, stretch: 1.35 },
  { amp: 0.24, freq: 2.6, speed: 1.05, phase: 3.2, color: 'rgba(147, 184, 228, 0.32)', width: 1, stretch: 0.9 },
  { amp: 0.56, freq: 0.7, speed: 0.36, phase: 4.5, color: 'rgba(233, 163, 91, 0.2)', width: 1, stretch: 1.7 },
];

const HeroSignal = ({ className = '' }: HeroSignalProps) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let raf = 0;
    let running = false;
    let phase = 0;
    let last = 0;

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const mid = height / 2;
      const steps = Math.max(72, Math.floor(width / 7));

      LAYERS.forEach((layer, index) => {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const p = i / steps;
          const x = p * width;
          const envelope = Math.pow(Math.sin(Math.PI * p), 1.2);
          const primary =
            Math.sin(p * Math.PI * 2 * layer.freq * layer.stretch + time * layer.speed + layer.phase) *
            height *
            layer.amp *
            0.5;
          const shimmer =
            Math.sin(p * Math.PI * 5.6 + time * layer.speed * 0.65 + index * 1.3) * height * 0.045;
          const y = mid + (primary + shimmer) * envelope;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = layer.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      });
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(phase);
    };

    const loop = (now: number) => {
      if (!running) return;
      if (now - last > 32) {
        phase += 0.017;
        last = now;
        draw(phase);
      }
      raf = requestAnimationFrame(loop);
    };

    const start = () => {
      if (reduced || running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    };

    const stop = () => {
      running = false;
      window.cancelAnimationFrame(raf);
    };

    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    resizeObserver?.observe(wrap);
    window.addEventListener('resize', resize);

    let intersectionObserver: IntersectionObserver | null = null;
    if (!reduced && typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) start();
            else stop();
          });
        },
        { threshold: 0.04 },
      );
      intersectionObserver.observe(wrap);
    }

    return () => {
      stop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div ref={wrapRef} className={className} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
};

export default HeroSignal;
