import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Music, Volume2 } from 'lucide-react';
import { fetchSiteMusicBlobUrl, isUploadedAudioUrl } from '../lib/catalogService';
import type { Lang } from '../types';

interface MagicEffectsProps {
  lang: Lang;
  reducedMotion: boolean;
  musicUrl?: string;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  rotation: number;
  rotSpeed: number;
  color: string;
  isStar: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  alpha: number;
  life: number;
  maxLife: number;
}

// Built-in festive song (static asset — instant load, zero Firebase quota reads)
export const DEFAULT_SITE_MUSIC_URL =
  '/assets/aistudio/______________________________________________07d1d439.mp3';

// Soft, gentle cozy background volume so visitors are never startled
const SOFT_SONG_TARGET_VOLUME = 0.13;

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.32;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function isSafeAudioUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function MagicEffects({ lang, reducedMotion, musicUrl }: MagicEffectsProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicLoading, setMusicLoading] = useState(false);

  // Track whether user explicitly muted audio so auto-start never overrides their choice
  const userMutedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const loadedMusicUrlRef = useRef<string>('');
  const fadeIntervalRef = useRef<number | null>(null);
  const pendingAutoStartRef = useRef(true);

  const customMusicUrl = (musicUrl || '').trim();
  const normalizedMusicUrl =
    customMusicUrl && (isUploadedAudioUrl(customMusicUrl) || isSafeAudioUrl(customMusicUrl))
      ? customMusicUrl
      : DEFAULT_SITE_MUSIC_URL;
  const hasCustomSong = Boolean(normalizedMusicUrl);

  // 1. Golden stardust cursor/touch trail + occasional shooting Christmas star
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let rafId = 0;
    let lastSpawn = 0;

    const particles: SparkleParticle[] = [];
    const shootingStars: ShootingStar[] = [];
    const palette = ['#ffd56b', '#fff5cc', '#f4c86a', '#bae6fd', '#ffffff'];

    let nextShootingStarAt = performance.now() + 3500 + Math.random() * 4000;

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const spawnTrail = (x: number, y: number, burst = 2) => {
      const now = performance.now();
      if (burst <= 2 && now - lastSpawn < 28) return;
      lastSpawn = now;

      for (let i = 0; i < burst; i++) {
        if (particles.length > 90) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.25 + Math.random() * 0.9;
        particles.push({
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + 0.35,
          size: 2.4 + Math.random() * 4.4,
          alpha: 0.78 + Math.random() * 0.22,
          decay: 0.016 + Math.random() * 0.014,
          rotation: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.09,
          color: palette[Math.floor(Math.random() * palette.length)],
          isStar: Math.random() > 0.32,
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      spawnTrail(e.clientX, e.clientY, 2);
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnTrail(e.clientX, e.clientY, 6);
    };

    const spawnShootingStar = () => {
      const startX = width * (0.15 + Math.random() * 0.75);
      const startY = height * (0.04 + Math.random() * 0.22);
      const goLeft = startX > width * 0.5;
      const speed = 8.5 + Math.random() * 4.5;
      const angle = goLeft
        ? Math.PI * (0.72 + Math.random() * 0.1)
        : Math.PI * (0.16 + Math.random() * 0.1);
      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 75 + Math.random() * 55,
        alpha: 0,
        life: 0,
        maxLife: 42 + Math.random() * 20,
      });
    };

    const tick = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      if (now >= nextShootingStarAt && !document.hidden) {
        spawnShootingStar();
        nextShootingStarAt = now + 7500 + Math.random() * 6500;
      }

      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const s = shootingStars[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life += 1;

        const progress = s.life / s.maxLife;
        const fade = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
        const speedMag = Math.hypot(s.vx, s.vy) || 1;
        const tailX = s.x - (s.vx / speedMag) * s.length;
        const tailY = s.y - (s.vy / speedMag) * s.length;

        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 245, 204, ${0.9 * fade})`);
        grad.addColorStop(0.4, `rgba(244, 200, 106, ${0.45 * fade})`);
        grad.addColorStop(1, 'rgba(244, 200, 106, 0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 250, 224, ${0.95 * fade})`;
        drawFourPointStar(ctx, s.x, s.y, 4.5, progress * 3);

        if (s.life >= s.maxLife) {
          shootingStars.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.015;
        p.rotation += p.rotSpeed;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.isStar) {
          drawFourPointStar(ctx, p.x, p.y, p.size, p.rotation);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // 2. Soft fade-in helper for the owner's custom song (starts barely audible, fades gently to 16%)
  const clearFadeTimer = useCallback(() => {
    if (fadeIntervalRef.current !== null) {
      window.clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }
  }, []);

  const fadeInHtmlAudio = useCallback(
    (audio: HTMLAudioElement) => {
      clearFadeTimer();
      try {
        audio.volume = 0.01;
      } catch {
        // iOS Safari ignores programmatic volume changes
      }
      const stepMs = 80;
      const totalSteps = 22; // ~1.75s gentle fade-in
      let step = 0;
      fadeIntervalRef.current = window.setInterval(() => {
        step += 1;
        const nextVol = Math.min(
          SOFT_SONG_TARGET_VOLUME,
          (step / totalSteps) * SOFT_SONG_TARGET_VOLUME,
        );
        try {
          audio.volume = nextVol;
        } catch {
          // ignore on iOS Safari
        }
        if (step >= totalSteps) {
          clearFadeTimer();
        }
      }, stepMs);
    },
    [clearFadeTimer],
  );

  const stopMusic = useCallback(() => {
    clearFadeTimer();
    if (htmlAudioRef.current) {
      htmlAudioRef.current.pause();
    }
    isPlayingRef.current = false;
    setMusicPlaying(false);
  }, [clearFadeTimer]);

  // Synchronously attempts to play the ALREADY preloaded custom song (preserves mobile gesture token!)
  const playPreloadedAudio = useCallback((): Promise<boolean> => {
    const audio = htmlAudioRef.current;
    if (!audio || !audio.src || userMutedRef.current) {
      return Promise.resolve(false);
    }
    if (isPlayingRef.current && !audio.paused) {
      return Promise.resolve(true);
    }

    try {
      audio.volume = 0.01;
    } catch {
      // ignore on iOS Safari
    }

    return audio
      .play()
      .then(() => {
        if (userMutedRef.current) {
          audio.pause();
          return false;
        }
        fadeInHtmlAudio(audio);
        isPlayingRef.current = true;
        pendingAutoStartRef.current = false;
        setMusicPlaying(true);
        return true;
      })
      .catch(() => false);
  }, [fadeInHtmlAudio]);

  // 3. Preload the owner's song immediately & start softly (never falls back to old Jingle Bells synth!)
  useEffect(() => {
    if (!hasCustomSong) {
      stopMusic();
      loadedMusicUrlRef.current = '';
      if (htmlAudioRef.current) {
        htmlAudioRef.current.src = '';
      }
      return;
    }

    let cancelled = false;

    const removeInteractionListeners = () => {
      window.removeEventListener('pointerdown', onFirstInteraction, true);
      window.removeEventListener('keydown', onFirstInteraction, true);
    };

    const onFirstInteraction = (e: Event) => {
      if (
        toggleBtnRef.current &&
        e.target instanceof Node &&
        toggleBtnRef.current.contains(e.target)
      ) {
        return;
      }
      if (cancelled || userMutedRef.current || isPlayingRef.current) {
        removeInteractionListeners();
        return;
      }
      // Call play synchronously inside user gesture if audio is already loaded
      if (htmlAudioRef.current?.src) {
        playPreloadedAudio().then((started) => {
          if (started) removeInteractionListeners();
        });
      }
    };

    const prepareAndAutoStart = async () => {
      if (loadedMusicUrlRef.current !== normalizedMusicUrl) {
        stopMusic();
        setMusicLoading(true);
        try {
          const playableSrc = isUploadedAudioUrl(normalizedMusicUrl)
            ? await fetchSiteMusicBlobUrl(normalizedMusicUrl)
            : normalizedMusicUrl;

          if (cancelled) return;

          if (!htmlAudioRef.current) {
            const audio = new Audio();
            audio.loop = true;
            audio.preload = 'auto';
            htmlAudioRef.current = audio;
          }

          htmlAudioRef.current.src = playableSrc;
          htmlAudioRef.current.load();
          loadedMusicUrlRef.current = normalizedMusicUrl;
        } catch {
          // If song fails to load, stay silent rather than playing old synth
          return;
        } finally {
          if (!cancelled) setMusicLoading(false);
        }
      }

      if (cancelled || userMutedRef.current) return;

      // Try soft immediate autoplay right after preload
      const started = await playPreloadedAudio();
      if (!started && !cancelled && !userMutedRef.current && pendingAutoStartRef.current) {
        window.addEventListener('pointerdown', onFirstInteraction, true);
        window.addEventListener('keydown', onFirstInteraction, true);
      }
    };

    prepareAndAutoStart();

    return () => {
      cancelled = true;
      removeInteractionListeners();
    };
  }, [hasCustomSong, normalizedMusicUrl, playPreloadedAudio, stopMusic]);

  useEffect(() => {
    return () => {
      clearFadeTimer();
      if (htmlAudioRef.current) {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.src = '';
      }
    };
  }, [clearFadeTimer]);

  const toggleMusic = async () => {
    if (musicLoading || !hasCustomSong) return;

    if (musicPlaying) {
      userMutedRef.current = true;
      pendingAutoStartRef.current = false;
      stopMusic();
      return;
    }

    userMutedRef.current = false;

    // Play synchronously if preloaded
    if (htmlAudioRef.current?.src) {
      await playPreloadedAudio();
      return;
    }

    // Fallback load if user clicked button before preload finished
    setMusicLoading(true);
    try {
      const playableSrc = isUploadedAudioUrl(normalizedMusicUrl)
        ? await fetchSiteMusicBlobUrl(normalizedMusicUrl)
        : normalizedMusicUrl;
      if (!htmlAudioRef.current) {
        const audio = new Audio();
        audio.loop = true;
        audio.preload = 'auto';
        htmlAudioRef.current = audio;
      }
      htmlAudioRef.current.src = playableSrc;
      loadedMusicUrlRef.current = normalizedMusicUrl;
      await playPreloadedAudio();
    } catch {
      // stay silent
    } finally {
      setMusicLoading(false);
    }
  };

  const labelOn = lang === 'ru' ? 'Включить мелодию' : 'Увімкнути мелодію';
  const labelOff = lang === 'ru' ? 'Выключить звук' : 'Вимкнути звук';
  const labelLoading = lang === 'ru' ? 'Загружаем…' : 'Завантажуємо…';

  return (
    <>
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[85]"
          aria-hidden="true"
        />
      )}

      {/* Clearly Visible Glowing Sound Control Button (bottom-left) — shown for the custom holiday song */}
      {hasCustomSong && (
        <button
          ref={toggleBtnRef}
          type="button"
          onClick={toggleMusic}
          disabled={musicLoading}
          aria-pressed={musicPlaying}
          aria-label={musicLoading ? labelLoading : musicPlaying ? labelOff : labelOn}
          title={musicLoading ? labelLoading : musicPlaying ? labelOff : labelOn}
          className={`fixed bottom-5 left-4 sm:left-5 z-40 inline-flex items-center gap-2 min-h-[46px] px-3.5 sm:px-4 py-2.5 rounded-2xl border-2 backdrop-blur-md text-xs sm:text-sm font-extrabold transition-all active:translate-y-0.5 ${
            musicPlaying
              ? 'bg-[#1a2c56]/92 border-[#ffd56b] text-[#fff6dc] shadow-[0_0_24px_rgba(255,213,107,0.55),0_6px_18px_rgba(4,10,24,0.55)] ring-2 ring-[#ffd56b]/35'
              : 'bg-[#0e1c40]/92 hover:bg-[#152857]/95 border-[#f4c86a]/65 text-[#ffd56b] shadow-[0_0_18px_rgba(244,200,106,0.35),0_6px_18px_rgba(4,10,24,0.5)]'
          }`}
        >
          {musicLoading ? (
            <Loader2 className="w-4 h-4 shrink-0 text-[#ffd56b] animate-spin" />
          ) : musicPlaying ? (
            <Volume2 className="w-4 h-4 shrink-0 text-[#ffd56b] animate-pulse" />
          ) : (
            <Music className="w-4 h-4 shrink-0 text-[#ffd56b]" />
          )}
          <span className="whitespace-nowrap">
            {musicLoading ? labelLoading : musicPlaying ? labelOff : labelOn}
          </span>
        </button>
      )}
    </>
  );
}
