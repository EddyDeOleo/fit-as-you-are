"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AccessGate from "./AccessGate";
import AccessibilityMenu from "./AccessibilityMenu";
import PreferencesMenu from "./PreferencesMenu";
import Logo from "./Logo";
import { useAccess } from "./AccessProvider";
import { useSavedIds } from "@/lib/saved";

const NAV = [
  { href: "/collection", label: "Collection" },
  { href: "/try-on", label: "Try on" },
  { href: "/retailers", label: "For retailers" },
] as const;

export default function Header() {
  const pathname = usePathname();
  const { unlocked, markUnlocked } = useAccess();
  const savedIds = useSavedIds();

  return (
    <header className="sticky top-0 z-40 border-b border-soft bg-paper/95 backdrop-blur-sm">
      <div className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-3 lg:px-10">
        <Link href="/" aria-label="FitAsYouAre — home" className="text-ink">
          <Logo />
        </Link>

        <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2">
          <nav aria-label="Sections" className="flex items-center gap-5 text-base font-bold tracking-normal">
            {NAV.map((item) => {
              const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={`underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline ${
                    current ? "text-accent-deep" : ""
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/collection?saved=1"
            aria-label={`Saved looks — ${savedIds.length} saved`}
            className="relative rounded-full p-1.5 text-ink transition-colors duration-150 hover:text-accent-deep"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill={savedIds.length > 0 ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            {savedIds.length > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-white"
              >
                {savedIds.length}
              </span>
            )}
          </Link>

          <PreferencesMenu />

          <AccessibilityMenu />

          <AccessGate unlocked={unlocked} onUnlocked={markUnlocked} />
        </div>
      </div>
    </header>
  );
}
