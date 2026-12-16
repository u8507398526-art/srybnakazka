import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Music, Volume2, VolumeX } from 'lucide-react';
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

// Gentle holiday music-box melody fallback (Jingle Bells in soft octave 5-6)
const MUSIC_BOX_NOTES: [number, number][] = [
  [659.25, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5], [659.25, 3], [0, 1],
  [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5],
  [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
  [659.25, 1], [587.33, 1], [587.33, 1], [659.25, 1], [587.33, 2], [783.99, 2],
  [659.25, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5], [659.25, 3], [0, 1],
  [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5],
  [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
  [783.99, 1], [783.99, 1], [698.46, 1], [587.33, 1], [523.25, 3.5], [0, 1.5],
];

// Soft, barely-audible cozy target volume so visitors are never startled
const SOFT_SONG_TARGET_VOLUME = 0.16;
const SOFT_SYNTH_TARGET_GAIN = 0.1;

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

function isSafeExternalAudioUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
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
  const isStartingRef = useRef(false);

  // Built-in Web Audio fallback refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const melodyTimerRef = useRef<number | null>(null);
  const noteIdxRef = useRef(0);

  // Custom uploaded/linked song player refs
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeCustomSrcRef = useRef<string>('');
  const fadeIntervalRef = useRef<number | null>(null);

  const hasCustomSong = Boolean(
    musicUrl && (isUploadedAudioUrl(musicUrl) || isSafeExternalAudioUrl(musicUrl)),
  );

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

  // 2. Soft fade-in helper for HTML5 audio (starts barely audible, fades gently to 16%)
  const clearFadeTimer = () => {
    if (fadeIntervalRef.current !== null) {
      window.clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }
  };

  const fadeInHtmlAudio = (audio: HTMLAudioElement) => {
    clearFadeTimer();
    audio.volume = 0.01;
    const stepMs = 80;
    const totalSteps = 22; // ~1.75 seconds gentle fade-in
    let step = 0;
    fadeIntervalRef.current = window.setInterval(() => {
      step += 1;
      const nextVol = Math.min(SOFT_SONG_TARGET_VOLUME, (step / totalSteps) * SOFT_SONG_TARGET_VOLUME);
      try {
        audio.volume = nextVol;
      } catch {
        // iOS Safari ignores programmatic volume changes safely
      }
      if (step >= totalSteps) {
        clearFadeTimer();
      }
    }, stepMs);
  };

  const stopSynthMusic = useCallback(() => {
    if (melodyTimerRef.current !== null) {
      window.clearTimeout(melodyTimerRef.current);
      melodyTimerRef.current = null;
    }
    if (masterGainRef.current && audioCtxRef.current) {
      try {
        const now = audioCtxRef.current.currentTime;
        masterGainRef.current.gain.cancelScheduledValues(now);
        masterGainRef.current.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // ignore teardown error
      }
    }
  }, []);

  const stopAllMusic = useCallback(() => {
    clearFadeTimer();
    stopSynthMusic();
    if (htmlAudioRef.current) {
      htmlAudioRef.current.pause();
    }
    isPlayingRef.current = false;
    isStartingRef.current = false;
    setMusicPlaying(false);
    setMusicLoading(false);
  }, [stopSynthMusic]);

  const playChimeNote = (ctx: AudioContext, destination: AudioNode, freq: number, durSec: number) => {
    if (freq <= 0) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.14, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.55, durSec * 1.45));

    osc1.connect(noteGain);
    osc2.connect(harmonicGain);
    harmonicGain.connect(noteGain);
    noteGain.connect(destination);

    const stopAt = now + Math.max(0.6, durSec * 1.5);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  };

  const startSynthMusic = useCallback(async (silentAttempt = false): Promise<boolean> => {
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return false;

      if (!audioCtxRef.current) {
        const ctx = new AudioCtxCtor();
        const master = ctx.createGain();
        master.gain.value = 0.001;
        master.connect(ctx.destination);
        audioCtxRef.current = ctx;
        masterGainRef.current = master;
      }

      const ctx = audioCtxRef.current;
      const master = masterGainRef.current;
      if (!ctx || !master) return false;

      if (ctx.state === 'suspended') {
        if (silentAttempt) return false;
        await ctx.resume();
      }
      if (ctx.state !== 'running') return false;

      if (userMutedRef.current) return false;

      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(SOFT_SYNTH_TARGET_GAIN, ctx.currentTime + 1.4);

      isPlayingRef.current = true;
      setMusicPlaying(true);

      const beatMs = 390;
      const scheduleNext = () => {
        if (!isPlayingRef.current || userMutedRef.current) return;
        const [freq, beats] = MUSIC_BOX_NOTES[noteIdxRef.current % MUSIC_BOX_NOTES.length];
        noteIdxRef.current = (noteIdxRef.current + 1) % MUSIC_BOX_NOTES.length;
        const durMs = beats * beatMs;
        playChimeNote(ctx, master, freq, durMs / 1000);
        melodyTimerRef.current = window.setTimeout(scheduleNext, durMs);
      };

      scheduleNext();
      return true;
    } catch {
      return false;
    }
  }, []);

  const startPlayback = useCallback(
    async (silentAttempt = false): Promise<boolean> => {
      if (isPlayingRef.current || isStartingRef.current || userMutedRef.current) {
        return isPlayingRef.current;
      }
      isStartingRef.current = true;

      try {
        if (!hasCustomSong || !musicUrl) {
          return await startSynthMusic(silentAttempt);
        }

        if (!silentAttempt) setMusicLoading(true);
        let playableSrc = musicUrl.trim();
        if (isUploadedAudioUrl(playableSrc)) {
          playableSrc = await fetchSiteMusicBlobUrl(playableSrc);
        }

        if (userMutedRef.current) return false;

        if (!htmlAudioRef.current) {
          const audio = new Audio();
          audio.loop = true;
          audio.preload = 'auto';
          htmlAudioRef.current = audio;
        }

        const audio = htmlAudioRef.current;
        if (activeCustomSrcRef.current !== musicUrl || !audio.src) {
          audio.src = playableSrc;
          activeCustomSrcRef.current = musicUrl;
        }

        audio.volume = 0.01;
        await audio.play();

        if (userMutedRef.current) {
          audio.pause();
          return false;
        }

        fadeInHtmlAudio(audio);
        isPlayingRef.current = true;
        setMusicPlaying(true);
        return true;
      } catch {
        // Browser blocked autoplay without user gesture, or audio failed to load
        if (!silentAttempt) {
          return await startSynthMusic(false);
        }
        return false;
      } finally {
        isStartingRef.current = false;
        setMusicLoading(false);
      }
    },
    [hasCustomSong, musicUrl, startSynthMusic],
  );

  // 3. Gently auto-start on load (and if browser blocks autoplay until first gesture, start softly on first tap/click!)
  useEffect(() => {
    if (activeCustomSrcRef.current && activeCustomSrcRef.current !== (musicUrl || '')) {
      stopAllMusic();
      activeCustomSrcRef.current = '';
      if (htmlAudioRef.current) {
        htmlAudioRef.current.src = '';
      }
    }

    if (userMutedRef.current) return;

    let cancelled = false;
    const onFirstInteraction = (e: Event) => {
      // If user clicked the mute/unmute button directly, let toggleMusic handle it
      if (toggleBtnRef.current && e.target instanceof Node && toggleBtnRef.current.contains(e.target)) {
        return;
      }
      if (cancelled || userMutedRef.current || isPlayingRef.current) {
        removeListeners();
        return;
      }
      startPlayback(false).then((started) => {
        if (started) removeListeners();
      });
    };

    const removeListeners = () => {
      window.removeEventListener('pointerdown', onFirstInteraction, true);
      window.removeEventListener('keydown', onFirstInteraction, true);
    };

    // Preload custom song quietly & try soft autoplay right away
    startPlayback(true).then((started) => {
      if (!started && !cancelled && !userMutedRef.current) {
        window.addEventListener('pointerdown', onFirstInteraction, true);
        window.addEventListener('keydown', onFirstInteraction, true);
      }
    });

    return () => {
      cancelled = true;
      removeListeners();
    };
  }, [musicUrl, startPlayback, stopAllMusic]);

  useEffect(() => {
    return () => {
      clearFadeTimer();
      if (melodyTimerRef.current !== null) {
        window.clearTimeout(melodyTimerRef.current);
      }
      if (htmlAudioRef.current) {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.src = '';
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const toggleMusic = () => {
    if (musicLoading) return;
    if (musicPlaying) {
      userMutedRef.current = true;
      stopAllMusic();
    } else {
      userMutedRef.current = false;
      startPlayback(false);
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

      {/* Clearly Visible Glowing Sound Control Button (bottom-left) */}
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
        ) : hasCustomSong ? (
          <Music className="w-4 h-4 shrink-0 text-[#ffd56b]" />
        ) : (
          <VolumeX className="w-4 h-4 shrink-0 text-[#ffd56b]" />
        )}
        <span className="whitespace-nowrap">
          {musicLoading ? labelLoading : musicPlaying ? labelOff : labelOn}
        </span>
      </button>
    </>
  );
}
