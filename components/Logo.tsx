type LogoProps = {
  /** "light" = seam in persimmon for paper backgrounds; "dark" = bright seam for ink backgrounds */
  tone?: "light" | "dark";
  showWordmark?: boolean;
  className?: string;
};

/**
 * The Seam A — a capital A whose crossbar is a garment seam that
 * overshoots the right leg like a hem tail. Also reads as a voice bar.
 */
export default function Logo({ tone = "light", showWordmark = true, className = "" }: LogoProps) {
  const seam = tone === "dark" ? "#F0764F" : "#B33A1B";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 64 64"
        width="36"
        height="36"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className="shrink-0"
      >
        <path d="M16 52 L32 12 L48 52" stroke="currentColor" strokeWidth="6" />
        <path d="M22 38 H45" stroke={seam} strokeWidth="6" />
      </svg>
      {showWordmark && (
        <span className="font-display text-[1.55rem] font-medium leading-none">
          FitAsYouAre
        </span>
      )}
    </span>
  );
}
