import Link from "next/link";

export default function Footer() {
  return (
    <footer className="on-dark mt-4 bg-[#1A1817] py-10 text-paper">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-x-10 gap-y-6 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-xl font-medium tracking-[0.16em]">
            FIT AS YOU ARE<span className="text-accent-bright">.</span>
          </p>
          <p className="mt-1 text-sm font-bold tracking-[0.3em] text-paper/60">
            ADAPTIVE FASHION
          </p>
          <p className="mt-3 max-w-md text-paper/85">
            Every try-on result is labelled “Generated with AI”. Photos are processed
            only after adult consent, which you give once on this device.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-2 font-bold">
          <Link href="/collection" className="underline-offset-4 transition-colors duration-150 hover:text-accent-bright hover:underline">
            Collection
          </Link>
          <Link href="/try-on" className="underline-offset-4 transition-colors duration-150 hover:text-accent-bright hover:underline">
            Try on
          </Link>
          <Link href="/retailers" className="underline-offset-4 transition-colors duration-150 hover:text-accent-bright hover:underline">
            For retailers
          </Link>
        </nav>
        <p className="ml-auto font-bold text-paper/70">
          HackTheFashion Global’26 · Fashion for Everyone
        </p>
      </div>
      <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="mt-8 text-xs text-[#8C857B]">
          © {new Date().getFullYear()} FitAsYouAre.
        </p>
      </div>
    </footer>
  );
}
