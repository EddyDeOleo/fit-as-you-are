"use client";

import AccessGate from "./AccessGate";
import Logo from "./Logo";
import { CATEGORIES } from "@/lib/catalog";
import type { Category } from "@/lib/catalog";
import type { Mode } from "@/lib/mode";

type HeaderProps = {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  unlocked: boolean;
  onUnlocked: () => void;
  category: Category;
  onCategoryChange: (category: Category) => void;
  showCategories: boolean;
};

export default function Header({
  mode,
  onModeChange,
  unlocked,
  onUnlocked,
  category,
  onCategoryChange,
  showCategories,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-soft bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <a href="#top" aria-label="FitAsYouAre — back to top" className="text-ink">
          <Logo />
        </a>

        <nav aria-label="Sections" className="ml-auto hidden items-center gap-6 text-base font-bold md:flex">
          {mode === "consumer" && (
            <a href="#collection" className="underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline">
              The collection
            </a>
          )}
          <a href="#how-it-works" className="underline-offset-4 transition-colors duration-150 hover:text-accent-deep hover:underline">
            How it works
          </a>
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2 md:ml-0">
          <AccessGate unlocked={unlocked} onUnlocked={onUnlocked} />
        <fieldset>
          <legend className="sr-only">Choose shopping mode</legend>
          <div className="flex gap-1 rounded-full border border-soft bg-stone/60 p-1" role="presentation">
            {(
              [
                { value: "consumer", label: "For you" },
                { value: "retailer", label: "For retailers" },
              ] as const
            ).map((option) => (
              <span key={option.value} className="relative">
                <input
                  type="radio"
                  name="mode"
                  value={option.value}
                  checked={mode === option.value}
                  onChange={() => onModeChange(option.value)}
                  className="peer sr-only"
                  aria-label={option.label}
                />
                <span
                  aria-hidden="true"
                  className="block cursor-pointer rounded-full px-4 py-1.5 text-base font-bold transition-colors duration-150 peer-checked:bg-ink peer-checked:text-paper peer-checked:shadow-sm peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2"
                >
                  {option.label}
                </span>
              </span>
            ))}
          </div>
        </fieldset>
        </div>
      </div>

      {showCategories && (
        <div className="border-t border-soft">
          <nav aria-label="Collection categories" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ul className="flex gap-1 overflow-x-auto py-2.5">
              {CATEGORIES.map((item) => {
                const selected = category === item;
                return (
                  <li key={item} className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onCategoryChange(item)}
                      className={`whitespace-nowrap rounded-full px-4 py-1.5 font-bold transition-colors duration-150 ${
                        selected
                          ? "bg-ink text-paper shadow-sm"
                          : "text-ink hover:bg-stone hover:text-accent-deep"
                      }`}
                    >
                      {item}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
}
