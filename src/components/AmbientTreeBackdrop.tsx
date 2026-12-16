import { useEffect, useMemo, useRef } from 'react';

export function AmbientTreeBackdrop() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playbackRate = 0.9;

    if (reducedMotion) {
      video.pause();
      return;
    }

    let resumeHandler: (() => void) | null = null;
    video.play().catch(() => {
      resumeHandler = () => {
        video.muted = true;
        video.play().catch(() => {});
      };
      window.addEventListener('pointerdown', resumeHandler, { passive: true, once: true });
    });

    return () => {
      if (resumeHandler) {
        window.removeEventListener('pointerdown', resumeHandler);
      }
    };
  }, [reducedMotion]);

  return (
    <div
      className="fixed inset-0 w-full h-full pointer-events-none z-0 overflow-hidden bg-[#070f24]"
      aria-hidden="true"
    >
      {/* Instant first-frame poster so the tree appears immediately with zero blue flash */}
      <img
        src="/assets/christmas-tree-bg-poster.jpg"
        alt=""
        fetchPriority="high"
        decoding="sync"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.52] saturate-[1.08] brightness-[1.06] scale-[1.02]"
      />
      <video
        ref={videoRef}
        src="/assets/aistudio/gemini_generated_video_798502f2_3e8cc139.mp4"
        poster="/assets/christmas-tree-bg-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.52] saturate-[1.08] brightness-[1.06] scale-[1.02]"
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(8,18,43,0.16)_0%,rgba(7,15,36,0.46)_72%,rgba(6,13,30,0.68)_100%)]" />
    </div>
  );
}
