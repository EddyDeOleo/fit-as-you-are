import Link from "next/link";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="on-dark mt-4 bg-ink py-10 text-paper">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-x-10 gap-y-6 px-4 sm:px-6 lg:px-8">
        <div>
          <Logo tone="dark" />
          <p className="mt-3 max-w-md">
            Every try-on result is labelled “Generated with AI”. Photos are processed
            by Clothsy AI only after adult consent, which you give once on this device.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-2 font-bold">
          <Link href="/collection" className="underline-offset-4 transition-colors duration-150 hover:text-paper/80 hover:underline">
            Collection
          </Link>
          <Link href="/try-on" className="underline-offset-4 transition-colors duration-150 hover:text-paper/80 hover:underline">
            Try on
          </Link>
          <Link href="/retailers" className="underline-offset-4 transition-colors duration-150 hover:text-paper/80 hover:underline">
            For retailers
          </Link>
        </nav>
        <p className="ml-auto font-bold">HackTheFashion Global’26 · Fashion for Everyone</p>
      </div>
    </footer>
  );
}
