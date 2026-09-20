"use client";

import { useState } from "react";

// Stand-in for editorial imagery the company has not supplied yet, and a safety
// net for imagery that exists but fails to load.
//
// These slots — festival cards, the production gallery — were filled with
// AI-generated pictures served from a googleusercontent URL. They were the
// clearest "AI slop" on the site, and they were also a dependency on an asset
// nobody here owns or can replace if the link dies.
//
// Substituting different stock photography would repeat the mistake. A quiet
// branded panel is honest about the fact that real photography is still to come,
// keeps the gold-on-black identity, and looks deliberate rather than broken. It
// is also trivially replaceable: drop a real image in and pass `src`.

interface BrandedMediaProps {
  /** Real photograph once one exists. Everything else is the fallback. */
  src?: string | null;
  alt: string;
  className?: string;
  /** Optional caption shown under the mark, e.g. the event's name. */
  label?: string;
}

export default function BrandedMedia({ src, alt, className = "", label }: BrandedMediaProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    // Several real film stills are served from a free image host that is slow
    // and intermittently unreachable. Without onError a bad fetch left the
    // browser's broken-image glyph on the page; now it falls back to the panel
    // below, which looks deliberate instead of broken.
    // eslint-disable-next-line @next/next/no-img-element -- next/image is configured
    // unoptimized for this project, so it would add nothing here.
    return (
      <img
        src={src}
        alt={alt}
        className={className}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`${className} relative flex flex-col items-center justify-center gap-3 bg-[#0C0E12] overflow-hidden`}
      role="img"
      aria-label={alt}
    >
      {/* A single faint diagonal sheen, so the panel is not a flat block. */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          background:
            "linear-gradient(115deg, transparent 35%, var(--color-primary, #E8B54B) 50%, transparent 65%)",
        }}
        aria-hidden="true"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/arishu-logo.png"
        alt=""
        aria-hidden="true"
        className="w-24 sm:w-28 opacity-25 relative z-10"
      />
      {label && (
        <p className="relative z-10 text-[11px] uppercase tracking-[0.18em] text-on-surface-variant/40 px-4 text-center">
          {label}
        </p>
      )}
    </div>
  );
}
