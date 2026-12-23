type LogoProps = {
  className?: string;
};

/**
 * FitAsYouAre wordmark — type-only lockup (the "Seam A" icon was retired
 * from the top bar). The trailing period picks up the khaki accent token.
 */
export default function Logo({ className = "" }: LogoProps) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <span className="font-display text-[1.55rem] font-medium leading-none">
        FitAsYouAre<span className="text-accent">.</span>
      </span>
    </span>
  );
}
