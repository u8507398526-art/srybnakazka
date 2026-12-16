import React from 'react';

export function TopGarlandSvg() {
  return (
    <div className="garland-wrap" aria-hidden="true">
      <svg className="garland-svg" viewBox="0 0 1440 44" preserveAspectRatio="none" fill="none">
        <path
          d="M0,6 Q90,26 180,8 T360,8 T540,8 T720,8 T900,8 T1080,8 T1260,8 T1440,8"
          stroke="rgba(244,200,106,0.38)"
          strokeWidth="2"
          fill="none"
        />
        <g>
          {[
            [60, 18, '#f4c86a'],
            [120, 17, '#ef5350'],
            [180, 12, '#4ade80'],
            [240, 17, '#7dd3fc'],
            [300, 18, '#f4c86a'],
            [360, 12, '#ef5350'],
            [420, 17, '#4ade80'],
            [480, 18, '#f4c86a'],
            [540, 12, '#7dd3fc'],
            [600, 17, '#ef5350'],
            [660, 18, '#4ade80'],
            [720, 12, '#f4c86a'],
            [780, 17, '#ef5350'],
            [840, 18, '#7dd3fc'],
            [900, 12, '#4ade80'],
            [960, 17, '#f4c86a'],
            [1020, 18, '#ef5350'],
            [1080, 12, '#4ade80'],
            [1140, 17, '#7dd3fc'],
            [1200, 18, '#f4c86a'],
            [1260, 12, '#ef5350'],
            [1320, 17, '#4ade80'],
            [1380, 18, '#f4c86a'],
          ].map(([cx, cy, color], idx) => (
            <circle
              key={idx}
              className="bulb"
              cx={cx as number}
              cy={cy as number}
              r="5"
              fill={color as string}
              style={{ color: color as string }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

export function HeroStageSvg({
  treeAlt,
  santaAlt,
  snowmanAlt,
}: {
  treeAlt: string;
  santaAlt: string;
  snowmanAlt: string;
}) {
  return (
    <div className="relative w-full aspect-[540/340] overflow-hidden rounded-2xl select-none">
      {/* Starry night sky, glowing moon & snowy ground backdrop */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 540 340"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff4c4" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#f4c86a" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#f4c86a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="snowHill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#eef5ff" />
            <stop offset="100%" stopColor="#c6daf7" />
          </linearGradient>
        </defs>

        <circle cx="468" cy="52" r="44" fill="url(#moonGlow)" />
        <path d="M476 28 A22 22 0 1 0 492 65 A17 17 0 1 1 476 28 Z" fill="#fff4c4" />

        <g fill="#f4c86a">
          <path className="star-twinkle" d="M44 42 L47 49 L54 52 L47 55 L44 62 L41 55 L34 52 L41 49 Z" />
          <path className="star-twinkle" d="M174 26 L176 31 L181 33 L176 35 L174 40 L172 35 L167 33 L172 31 Z" />
          <path className="star-twinkle" d="M352 34 L355 41 L362 44 L355 47 L352 54 L349 47 L342 44 L349 41 Z" />
          <path className="star-twinkle" d="M412 24 L414 29 L419 31 L414 33 L412 38 L410 33 L405 31 L410 29 Z" />
          <circle className="star-twinkle" cx="116" cy="68" r="2.3" />
          <circle className="star-twinkle" cx="242" cy="36" r="2.2" />
          <circle className="star-twinkle" cx="508" cy="108" r="2.4" />
        </g>

        {/* Snowy winter hill & soft grounded shadows */}
        <path d="M0,276 Q140,248 274,272 T540,264 L540,340 L0,340 Z" fill="url(#snowHill)" />
        <ellipse cx="102" cy="306" rx="58" ry="11" fill="rgba(18, 40, 84, 0.18)" />
        <ellipse cx="272" cy="312" rx="76" ry="12" fill="rgba(18, 40, 84, 0.22)" />
        <ellipse cx="442" cy="306" rx="58" ry="11" fill="rgba(18, 40, 84, 0.18)" />
      </svg>

      {/* Three animated custom characters standing on the snowy hill */}
      <div className="relative z-10 w-full h-full flex items-end justify-between px-1 sm:px-2 pb-[5%]">
        {/* Left: Smiling Christmas Tree */}
        <div className="w-[33%] h-[88%] flex items-end justify-center z-10 transition-transform duration-300 hover:-translate-y-1">
          <div className="hero-char-tree w-full h-full flex items-end justify-center">
            <img
              src="/assets/aistudio/cf-flow-36ORAWyiCmdo2AdALUsCjTfxJQj_7a4677a9.png"
              alt={treeAlt}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_12px_18px_rgba(6,16,42,0.45)]"
            />
          </div>
        </div>

        {/* Center: Did Moroz / Santa with gifts */}
        <div className="w-[38%] h-[93%] flex items-end justify-center z-20 -mx-2 sm:-mx-3 transition-transform duration-300 hover:-translate-y-1">
          <div className="hero-char-santa w-full h-full flex items-end justify-center">
            <img
              src="/assets/aistudio/cf-flow-35yGqv03LP8mWqy0XlDRffNlINx_898923a9.png"
              alt={santaAlt}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_14px_20px_rgba(6,16,42,0.5)]"
            />
          </div>
        </div>

        {/* Right: Low-poly Snowman Snizhko (scaled & grounded to compensate for transparent PNG margins) */}
        <div className="w-[33%] h-[88%] flex items-end justify-center z-10 transition-transform duration-300 hover:-translate-y-1">
          <div className="hero-char-snowman w-full h-full flex items-end justify-center">
            <img
              src="/assets/aistudio/_____________________4__b06d3bf4.png"
              alt={snowmanAlt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain origin-center translate-y-[16%] scale-[1.62] drop-shadow-[0_12px_18px_rgba(6,16,42,0.45)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ScenarioIconSvg({ iconKey }: { iconKey: string }) {
  switch (iconKey) {
    case 'gift':
      return (
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
          <rect x="8" y="16" width="26" height="20" rx="4" fill="#d93848" />
          <rect x="6" y="12" width="30" height="7" rx="3" fill="#e84b5a" />
          <rect x="18.5" y="12" width="5" height="24" fill="#f4c86a" />
          <path d="M21 12C15 5 10 8 15 12Z" fill="#f4c86a" />
          <path d="M21 12C27 5 32 8 27 12Z" fill="#f4c86a" />
        </svg>
      );
    case 'music':
      return (
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
          <path d="M17 31V11L32 8V27" stroke="#f4c86a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="13.5" cy="31" r="4.5" fill="#4ade80" />
          <circle cx="28.5" cy="27" r="4.5" fill="#4ade80" />
          <path d="M9 12L10.5 15L13.5 16L10.5 17L9 20L7.5 17L4.5 16L7.5 15L9 12Z" fill="#f4c86a" />
        </svg>
      );
    case 'star':
      return (
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
          <path
            d="M21 6L25.4 15.2L35.5 16.5L28 23.6L30 33.6L21 28.6L12 33.6L14 23.6L6.5 16.5L16.6 15.2L21 6Z"
            fill="rgba(244,200,106,0.28)"
            stroke="#f4c86a"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return (
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
          <rect x="5" y="13" width="32" height="22" rx="4" fill="#fff4d2" stroke="#f4c86a" strokeWidth="2" />
          <path d="M6 15L21 26L36 15" stroke="#d99b26" strokeWidth="2" strokeLinejoin="round" />
          <path d="M21 5L23.2 10L28.5 10.6L24.5 14L25.7 19.2L21 16.4L16.3 19.2L17.5 14L13.5 10.6L18.8 10L21 5Z" fill="#f4c86a" />
        </svg>
      );
  }
}

export function HeroAvatarSvg({ svgKey }: { svgKey: string }) {
  switch (svgKey) {
    case 'kotygoroshko':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#173468" />
          <path d="M22 68C24 54 56 54 58 68" fill="#f8fafc" />
          <path d="M35 55L40 61L45 55" stroke="#d93848" strokeWidth="2.6" />
          <path d="M30 62H50" stroke="#d93848" strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="40" cy="37" r="16" fill="#ffd9c2" />
          <path d="M24 34C25 20 55 20 56 34C50 28 30 28 24 34Z" fill="#7c4a21" />
          <circle cx="34" cy="37" r="2.2" fill="#1e293b" />
          <circle cx="46" cy="37" r="2.2" fill="#1e293b" />
          <path d="M35 44Q40 49 45 44" stroke="#b5444e" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="60" cy="24" r="7" fill="#c78a44" stroke="#8b5a2b" strokeWidth="2" />
          <line x1="56" y1="29" x2="49" y2="41" stroke="#8b5a2b" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'ivasyk-telesyk':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#153963" />
          <path d="M20 67C24 55 56 55 60 67" fill="#228a5c" />
          <circle cx="40" cy="37" r="15.5" fill="#ffddc8" />
          <path d="M25 32C26 20 54 20 55 32Q46 25 40 28Q34 25 25 32Z" fill="#d9973b" />
          <circle cx="34.5" cy="37" r="2.2" fill="#1e293b" />
          <circle cx="45.5" cy="37" r="2.2" fill="#1e293b" />
          <path d="M35 44Q40 48.5 45 44" stroke="#b5444e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 62Q40 72 60 62L55 69H25L20 62Z" fill="#b77b3d" />
          <path d="M56 23L65 18L61 28L56 23Z" fill="#f4c86a" />
        </svg>
      );
    case 'lysycka-sestrychka':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#1e2d5a" />
          <path d="M23 33L19 15L34 25Z" fill="#ea6a28" />
          <path d="M57 33L61 15L46 25Z" fill="#ea6a28" />
          <path d="M23 29L22 19L30 26Z" fill="#fff0d9" />
          <path d="M57 29L58 19L50 26Z" fill="#fff0d9" />
          <ellipse cx="40" cy="40" rx="19" ry="16" fill="#f27935" />
          <path d="M22 42Q31 56 40 54Q49 56 58 42Q49 46 40 42Q31 46 22 42Z" fill="#fff7ec" />
          <circle cx="33" cy="37" r="2.4" fill="#1e293b" />
          <circle cx="47" cy="37" r="2.4" fill="#1e293b" />
          <circle cx="40" cy="44" r="2.8" fill="#1e293b" />
          <path d="M25 57Q40 65 55 57L53 67Q40 71 27 67Z" fill="#d93848" />
          <path d="M33 60L33 67M47 60L47 67" stroke="#f4c86a" strokeWidth="2.4" />
        </svg>
      );
    case 'kolobok':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#17325c" />
          <circle cx="40" cy="45" r="21" fill="#f2b84b" stroke="#d48c24" strokeWidth="2.2" />
          <circle cx="29" cy="48" r="4" fill="#f9847c" opacity="0.65" />
          <circle cx="51" cy="48" r="4" fill="#f9847c" opacity="0.65" />
          <circle cx="33" cy="42" r="2.6" fill="#1e293b" />
          <circle cx="47" cy="42" r="2.6" fill="#1e293b" />
          <path d="M33 50Q40 57 47 50" stroke="#7c3a1d" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M25 29Q40 12 55 29Z" fill="#d93848" />
          <rect x="23" y="26" width="34" height="6" rx="3" fill="#ffffff" />
          <circle cx="40" cy="15" r="5" fill="#ffffff" />
        </svg>
      );
    case 'rukavychka':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#17315e" />
          <ellipse cx="33" cy="22" rx="4" ry="10" fill="#f8fafc" transform="rotate(-12 33 22)" />
          <ellipse cx="44" cy="22" rx="4" ry="10" fill="#f8fafc" transform="rotate(10 44 22)" />
          <circle cx="39" cy="32" r="10" fill="#f8fafc" />
          <circle cx="36" cy="31" r="1.8" fill="#1e293b" />
          <circle cx="42" cy="31" r="1.8" fill="#1e293b" />
          <rect x="23" y="37" width="32" height="30" rx="14" fill="#d93848" />
          <rect x="47" y="45" width="14" height="10" rx="5" transform="rotate(-18 54 50)" fill="#d93848" />
          <rect x="21" y="34" width="36" height="9" rx="4.5" fill="#f4c86a" />
          <path d="M30 51L35 47L40 51L45 47L50 51" stroke="#fff7dc" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'mavka':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#13384a" />
          <path d="M21 56C20 26 26 18 40 18C54 18 60 26 59 56C52 62 28 62 21 56Z" fill="#1e5c45" />
          <circle cx="40" cy="38" r="14" fill="#ffdfd0" />
          <circle cx="35" cy="38" r="2" fill="#164e3a" />
          <circle cx="45" cy="38" r="2" fill="#164e3a" />
          <path d="M36 44Q40 47.5 44 44" stroke="#c85c6b" strokeWidth="2" strokeLinecap="round" />
          <path d="M26 28Q40 21 54 28" stroke="#4ade80" strokeWidth="4" strokeLinecap="round" />
          <circle cx="30" cy="25" r="3.5" fill="#f4c86a" />
          <circle cx="40" cy="22" r="4" fill="#ff8fa3" />
          <circle cx="50" cy="25" r="3.5" fill="#f4c86a" />
          <path d="M25 66C28 54 52 54 55 66" fill="#228a5c" />
        </svg>
      );
    case 'lisovyk':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#13334c" />
          <path d="M22 33L40 12L58 33Z" fill="#2a7d52" />
          <path d="M26 33H54" stroke="#f4c86a" strokeWidth="3" strokeLinecap="round" />
          <circle cx="40" cy="41" r="14" fill="#f9d5ba" />
          <path d="M26 43Q26 63 40 67Q54 63 54 43Q46 49 40 47Q34 49 26 43Z" fill="#639a67" />
          <circle cx="35" cy="39" r="2.1" fill="#1e293b" />
          <circle cx="45" cy="39" r="2.1" fill="#1e293b" />
          <circle cx="40" cy="43" r="2.6" fill="#e59876" />
          <circle cx="60" cy="54" r="7" fill="#f4c86a" opacity="0.9" />
          <circle cx="60" cy="54" r="3.5" fill="#fffbeb" />
        </svg>
      );
    case 'kit-murchyk':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#18325f" />
          <path d="M23 34L22 17L35 26Z" fill="#f09436" />
          <path d="M57 34L58 17L45 26Z" fill="#f09436" />
          <circle cx="40" cy="42" r="18" fill="#f5a647" />
          <path d="M40 24V31M34 26L36 31M46 26L44 31" stroke="#c86b1a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="33" cy="40" r="2.5" fill="#1e293b" />
          <circle cx="47" cy="40" r="2.5" fill="#1e293b" />
          <path d="M37 46L40 44L43 46" stroke="#c85c6b" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 44H29M20 48H29M51 44H60M51 48H60" stroke="#fff3db" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M31 61L40 57L49 61L40 65Z" fill="#d93848" />
        </svg>
      );
    case 'pes-sirko':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#17305c" />
          <ellipse cx="22" cy="41" rx="7" ry="14" fill="#64748b" transform="rotate(14 22 41)" />
          <ellipse cx="58" cy="41" rx="7" ry="14" fill="#64748b" transform="rotate(-14 58 41)" />
          <circle cx="40" cy="41" r="17" fill="#cbd5e1" />
          <ellipse cx="40" cy="47" rx="9" ry="7" fill="#f8fafc" />
          <circle cx="33" cy="38" r="2.5" fill="#1e293b" />
          <circle cx="47" cy="38" r="2.5" fill="#1e293b" />
          <ellipse cx="40" cy="44" rx="4" ry="2.8" fill="#1e293b" />
          <path d="M36 49Q40 53 44 49" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
          <path d="M26 57Q40 64 54 57L52 65Q40 69 28 65Z" fill="#228a5c" />
        </svg>
      );
    case 'pukhnastyk':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#183260" />
          <ellipse cx="32" cy="22" rx="5.5" ry="14" fill="#ffffff" transform="rotate(-10 32 22)" />
          <ellipse cx="48" cy="22" rx="5.5" ry="14" fill="#ffffff" transform="rotate(10 48 22)" />
          <ellipse cx="32" cy="23" rx="2.6" ry="9" fill="#ffb8c6" transform="rotate(-10 32 23)" />
          <ellipse cx="48" cy="23" rx="2.6" ry="9" fill="#ffb8c6" transform="rotate(10 48 23)" />
          <circle cx="40" cy="44" r="16" fill="#ffffff" />
          <circle cx="34" cy="42" r="2.3" fill="#1e293b" />
          <circle cx="46" cy="42" r="2.3" fill="#1e293b" />
          <circle cx="40" cy="46" r="2.4" fill="#ff8fa3" />
          <path d="M36 50Q40 53 44 50" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
          <path d="M27 58Q40 65 53 58L50 66Q40 70 30 66Z" fill="#d93848" />
        </svg>
      );
    case 'did-moroz-mykolay':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#183062" />
          <path d="M24 31Q40 12 56 31Z" fill="#d93848" />
          <rect x="22" y="28" width="36" height="7" rx="3.5" fill="#ffffff" />
          <circle cx="40" cy="16" r="5" fill="#f4c86a" />
          <circle cx="40" cy="43" r="14" fill="#ffd9c2" />
          <path d="M26 45Q26 65 40 68Q54 65 54 45Q46 51 40 49Q34 51 26 45Z" fill="#ffffff" />
          <circle cx="35" cy="40" r="2.1" fill="#1e293b" />
          <circle cx="45" cy="40" r="2.1" fill="#1e293b" />
          <circle cx="40" cy="44" r="2.5" fill="#f38b82" />
          <path d="M62 20L63.5 23.5L67 24.5L63.5 25.5L62 29L60.5 25.5L57 24.5L60.5 23.5L62 20Z" fill="#f4c86a" />
        </svg>
      );
    case 'koza':
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#183260" />
          {/* Curved golden horns */}
          <path d="M31 24C26 16 20 15 18 19" stroke="#f4c86a" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M49 24C54 16 60 15 62 19" stroke="#f4c86a" strokeWidth="4.2" strokeLinecap="round" />
          {/* Cute ears */}
          <ellipse cx="23" cy="31" rx="7" ry="4" fill="#f8fafc" transform="rotate(-18 23 31)" />
          <ellipse cx="57" cy="31" rx="7" ry="4" fill="#f8fafc" transform="rotate(18 57 31)" />
          <ellipse cx="23" cy="31.5" rx="4" ry="2" fill="#ffb8c6" transform="rotate(-18 23 31.5)" />
          <ellipse cx="57" cy="31.5" rx="4" ry="2" fill="#ffb8c6" transform="rotate(18 57 31.5)" />
          {/* Fluffy white head & chin tuft */}
          <ellipse cx="40" cy="41" rx="15.5" ry="17" fill="#ffffff" />
          <path d="M36 56L40 63L44 56Z" fill="#e2e8f0" />
          {/* Eyes & cheerful smile */}
          <circle cx="34" cy="38" r="2.3" fill="#1e293b" />
          <circle cx="46" cy="38" r="2.3" fill="#1e293b" />
          <circle cx="29" cy="43" r="3" fill="#ff9eb5" opacity="0.55" />
          <circle cx="51" cy="43" r="3" fill="#ff9eb5" opacity="0.55" />
          <ellipse cx="40" cy="45" rx="3.4" ry="2.2" fill="#ff8fa3" />
          <path d="M35.5 49.5Q40 53 44.5 49.5" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
          {/* Festive red collar with golden bell */}
          <path d="M27 59Q40 66 53 59L51 67Q40 71 29 67Z" fill="#d93848" />
          <circle cx="40" cy="63" r="3.6" fill="#f4c86a" />
        </svg>
      );
    case 'snizhko':
    default:
      return (
        <svg viewBox="0 0 80 80" fill="none" className="w-[78px] h-[78px]">
          <circle cx="40" cy="40" r="36" fill="#173468" />
          <circle cx="40" cy="56" r="15" fill="#eef5ff" />
          <circle cx="40" cy="36" r="14" fill="#ffffff" />
          <path d="M27 27Q40 11 53 27Z" fill="#228a5c" />
          <rect x="25" y="24" width="30" height="5.5" rx="2.7" fill="#f4c86a" />
          <circle cx="40" cy="14" r="4.5" fill="#ffffff" />
          <circle cx="35" cy="35" r="2.1" fill="#1e293b" />
          <circle cx="45" cy="35" r="2.1" fill="#1e293b" />
          <path d="M40 37L51 40L40 42Z" fill="#f97316" />
          <rect x="28" y="47" width="24" height="6" rx="3" fill="#d93848" />
        </svg>
      );
  }
}
