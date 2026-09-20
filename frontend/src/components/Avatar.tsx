// Portrait for a talent profile, with a real fallback.
//
// Every profile without a photo used to render the same AI-generated headshot,
// pulled from a googleusercontent URL. Three things were wrong with that: it is
// visibly synthetic, four different people appeared to share one face, and the
// asset sits on a Google CDN the company neither owns nor controls.
//
// The replacement is initials on a flat tile, the convention Gmail, Slack and
// Linear all use. It is honest — it does not pretend to be a photograph — it
// distinguishes people at a glance, and it cannot go stale or disappear.

interface AvatarProps {
  /** Photograph, when the person has uploaded one. */
  src?: string | null;
  name?: string | null;
  /** Tailwind classes for the frame; pass the same ones the photo would use. */
  className?: string;
  /** Roughly matches the rendered box, so initials scale with the tile. */
  size?: "sm" | "md" | "lg";
}

/** First letters of the first and last word — "Arputha Joshwa" becomes AJ. */
export function initialsOf(name?: string | null): string {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * A stable tint per person, so the same name always gets the same tile and two
 * people side by side are unlikely to match. Six dark, muted shades — the gold
 * stays on the letters, which keeps the grid calm rather than carnival.
 */
const TILE_SHADES = [
  "#171A21",
  "#1B1A17",
  "#141A1A",
  "#1A1620",
  "#1A1815",
  "#15181F",
];

function shadeFor(name?: string | null): string {
  const s = (name || "").trim();
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return TILE_SHADES[hash % TILE_SHADES.length];
}

const TEXT_SIZE = {
  sm: "text-base",
  md: "text-3xl",
  lg: "text-6xl",
} as const;

export default function Avatar({ src, name, className = "", size = "md" }: AvatarProps) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs from
    // Supabase Storage and elsewhere; next/image is configured unoptimized anyway.
    return <img src={src} alt={name || "Profile photograph"} className={className} />;
  }

  return (
    <div
      className={`${className} flex items-center justify-center select-none`}
      style={{ backgroundColor: shadeFor(name) }}
      role="img"
      aria-label={name ? `${name} — no photograph provided` : "No photograph provided"}
    >
      <span
        className={`${TEXT_SIZE[size]} font-bold tracking-wider text-primary/70`}
        aria-hidden="true"
      >
        {initialsOf(name)}
      </span>
    </div>
  );
}
