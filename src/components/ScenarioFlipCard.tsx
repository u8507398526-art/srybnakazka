import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Loader2,
  Maximize2,
  Play,
  RotateCcw,
  RotateCw,
  Upload,
} from 'lucide-react';
import {
  fetchScenarioVideoBlobUrl,
  isUploadedVideoUrl,
} from '../lib/catalogService';
import type { Lang, ScenarioItem } from '../types';
import { ScenarioIconSvg } from './SvgArtwork';

export interface ResolvedVideoSource {
  type: 'iframe' | 'video' | 'link';
  src: string;
}

export function resolveExternalVideoUrl(rawUrl: string): ResolvedVideoSource {
  const url = rawUrl.trim();
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/,
  );
  if (ytMatch) {
    return { type: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return { type: 'iframe', src: `https://drive.google.com/file/d/${driveMatch[1]}/preview` };
  }
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url) || url.startsWith('blob:') || url.startsWith('data:video/')) {
    return { type: 'video', src: url };
  }
  return { type: 'link', src: url };
}

interface ScenarioFlipCardProps {
  scenario: ScenarioItem;
  lang: Lang;
  isSelected: boolean;
  price: number;
  currency: string;
  onSelect: () => void;
  onOpenFullscreen: (scenario: ScenarioItem, resolvedBlobUrl?: string) => void;
  onOpenAdminVideoUpload: (scenarioId: string) => void;
  labels: {
    selected: string;
    select: string;
    flipToVideo: string;
    flipToVideoReady: string;
    flipBack: string;
    fullscreen: string;
    loadingVideo: string;
    noVideoTitle: string;
    noVideoDesc: string;
    uploadVideoBtn: string;
    watchPreview: string;
  };
}

export function ScenarioFlipCard({
  scenario,
  lang,
  isSelected,
  price,
  currency,
  onSelect,
  onOpenFullscreen,
  onOpenAdminVideoUpload,
  labels,
}: ScenarioFlipCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string>('');
  const [loadingBlob, setLoadingBlob] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const title = lang === 'uk' ? scenario.titleUk : scenario.titleRu;
  const desc = lang === 'uk' ? scenario.descUk : scenario.descRu;
  const duration = lang === 'uk' ? scenario.durationUk : scenario.durationRu;
  const rawVideoUrl = (scenario.videoPreviewUrl || '').trim();
  const hasVideo = rawVideoUrl.length > 0;
  const isUploaded = isUploadedVideoUrl(rawVideoUrl);

  // Lazily load chunked video from Firestore only when user flips the card
  useEffect(() => {
    if (!isFlipped || !isUploaded) return;
    let cancelled = false;
    setLoadingBlob(true);
    setLoadError(false);

    fetchScenarioVideoBlobUrl(scenario.id, rawVideoUrl)
      .then((url) => {
        if (!cancelled) setBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingBlob(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFlipped, isUploaded, scenario.id, rawVideoUrl]);

  // Reset cached local blob state if admin replaced the video
  useEffect(() => {
    setBlobUrl('');
    setLoadError(false);
  }, [rawVideoUrl]);

  // Pause HTML5 video automatically when flipping back to front
  useEffect(() => {
    if (!isFlipped && videoRef.current) {
      videoRef.current.pause();
    }
  }, [isFlipped]);

  const resolvedMedia: ResolvedVideoSource | null = !hasVideo
    ? null
    : isUploaded
    ? blobUrl
      ? { type: 'video', src: blobUrl }
      : null
    : resolveExternalVideoUrl(rawVideoUrl);

  return (
    <div className="flip-card-scene h-full min-h-[385px]">
      <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
        {/* ==================== FRONT FACE ==================== */}
        <div
          role="radio"
          tabIndex={0}
          aria-checked={isSelected}
          aria-hidden={isFlipped}
          onClick={onSelect}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect();
            }
          }}
          className={`flip-card-face flip-card-front h-full cursor-pointer rounded-2xl p-6 flex flex-col gap-3.5 border transition-all ${
            isFlipped ? 'pointer-events-none' : ''
          } ${
            isSelected
              ? 'bg-[#1a3060]/95 border-[#f4c86a] ring-1 ring-[#f4c86a] shadow-[0_14px_32px_rgba(5,11,28,0.45)]'
              : 'bg-[#122247]/88 border-[#f4c86a]/16 hover:border-[#f4c86a]/45 hover:-translate-y-1'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            {scenario.imageUrl ? (
              <div className="w-full h-36 rounded-xl overflow-hidden bg-[#0b1734] border border-[#f4c86a]/15">
                <img
                  src={scenario.imageUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#0b1734]/75 border border-[#f4c86a]/16 flex items-center justify-center shrink-0">
                <ScenarioIconSvg iconKey={scenario.iconKey} />
              </div>
            )}
          </div>

          <h3 className="font-display font-extrabold text-xl text-[#f8fafc] leading-snug">
            {title}
          </h3>
          <p className="text-sm text-[#d5e0f4] leading-relaxed flex-1">{desc}</p>

          {/* Interactive 3D Flip Trigger Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFlipped(true);
            }}
            className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all ${
              hasVideo
                ? 'bg-[#f4c86a]/16 border-[#f4c86a]/55 text-[#ffd56b] hover:bg-[#f4c86a]/26'
                : 'bg-[#09142c]/70 border-[#f4c86a]/25 text-[#d5e0f4] hover:border-[#f4c86a]/55 hover:text-[#ffd56b]'
            }`}
          >
            {hasVideo ? (
              <Play className="w-4 h-4 fill-current shrink-0" />
            ) : (
              <RotateCw className="w-4 h-4 shrink-0" />
            )}
            <span>{hasVideo ? labels.flipToVideoReady : labels.flipToVideo}</span>
            <RotateCw className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          <div className="pt-3 border-t border-[#f4c86a]/15 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#9eb2d4]">{duration}</div>
              <div
                className={`text-xs font-extrabold mt-0.5 ${
                  isSelected ? 'text-[#6ee7b7]' : 'text-[#d5e0f4]'
                }`}
              >
                {isSelected ? labels.selected : labels.select}
              </div>
            </div>
            <div className="font-display text-lg font-extrabold text-[#f4c86a] tabular-nums">
              {price} {currency}
            </div>
          </div>
        </div>

        {/* ==================== BACK FACE (VIDEO PREVIEW) ==================== */}
        <div
          aria-hidden={!isFlipped}
          className={`flip-card-face flip-card-back rounded-2xl p-5 flex flex-col gap-3 border-2 bg-gradient-to-b from-[#132652] to-[#0b1736] shadow-[0_18px_38px_rgba(4,10,26,0.58)] ${
            isSelected ? 'border-[#f4c86a]' : 'border-[#f4c86a]/45'
          } ${isFlipped ? '' : 'pointer-events-none'}`}
        >
          {/* Back Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#f4c86a]/18">
            <div className="flex items-center gap-2 min-w-0">
              <Film className="w-4 h-4 text-[#ffd56b] shrink-0" />
              <span className="font-display font-extrabold text-sm text-[#f8fafc] truncate">
                {title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsFlipped(false)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#09142c]/80 border border-[#f4c86a]/30 text-xs font-bold text-[#ffd56b] hover:bg-[#1a3060] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {labels.flipBack}
            </button>
          </div>

          {/* Inline Video Stage */}
          <div className="flex-1 min-h-[190px] rounded-xl overflow-hidden bg-[#060e22] border border-[#f4c86a]/20 flex items-center justify-center relative">
            {!isFlipped ? null : loadingBlob ? (
              <div className="flex flex-col items-center gap-2.5 text-[#ffd56b] p-4 text-center">
                <Loader2 className="w-7 h-7 animate-spin" />
                <span className="text-xs font-bold">{labels.loadingVideo}</span>
              </div>
            ) : loadError ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs font-bold text-[#ff8b94]">{labels.noVideoTitle}</p>
                <button
                  type="button"
                  onClick={() => onOpenAdminVideoUpload(scenario.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#f4c86a]/15 border border-[#f4c86a]/40 text-xs font-bold text-[#ffd56b]"
                >
                  {labels.uploadVideoBtn}
                </button>
              </div>
            ) : resolvedMedia?.type === 'video' ? (
              <video
                ref={videoRef}
                src={resolvedMedia.src}
                controls
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-black"
              />
            ) : resolvedMedia?.type === 'iframe' ? (
              <iframe
                src={resolvedMedia.src}
                title={title}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
              />
            ) : resolvedMedia?.type === 'link' ? (
              <div className="p-5 text-center space-y-3">
                <Film className="w-9 h-9 text-[#ffd56b] mx-auto" />
                <a
                  href={resolvedMedia.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4c86a] text-[#0b1530] font-extrabold text-xs"
                >
                  <ExternalLink className="w-4 h-4" />
                  {labels.watchPreview}
                </a>
              </div>
            ) : (
              <div className="p-5 text-center flex flex-col items-center justify-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#f4c86a]/12 border border-[#f4c86a]/30 flex items-center justify-center text-[#ffd56b]">
                  <Film className="w-6 h-6" />
                </div>
                <div className="font-display font-bold text-sm text-[#f8fafc]">
                  {labels.noVideoTitle}
                </div>
                <p className="text-xs text-[#9eb2d4] leading-relaxed max-w-[26ch]">
                  {labels.noVideoDesc}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAdminVideoUpload(scenario.id)}
                  className="mt-1 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#f4c86a]/15 border border-[#f4c86a]/45 text-xs font-bold text-[#ffd56b] hover:bg-[#f4c86a]/25 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {labels.uploadVideoBtn}
                </button>
              </div>
            )}
          </div>

          {/* Back Footer Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onSelect();
                setIsFlipped(false);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl font-display font-extrabold text-xs sm:text-sm transition-colors ${
                isSelected
                  ? 'bg-[#228a5c] text-white'
                  : 'bg-[#f4c86a] hover:bg-[#e8b954] text-[#0b1530]'
              }`}
            >
              {isSelected ? labels.selected : labels.select}
            </button>

            {hasVideo && (
              <button
                type="button"
                title={labels.fullscreen}
                aria-label={labels.fullscreen}
                onClick={() => onOpenFullscreen(scenario, blobUrl || undefined)}
                className="min-h-[40px] px-3 rounded-xl bg-[#09142c]/85 border border-[#f4c86a]/30 text-[#ffd56b] hover:bg-[#1a3060] inline-flex items-center justify-center shrink-0"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
