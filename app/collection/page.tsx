import CollectionGrid from "@/components/CollectionGrid";
import { CATEGORIES } from "@/lib/catalog";
import type { Category } from "@/lib/catalog";

type CollectionPageProps = {
  searchParams: Promise<{ saved?: string; category?: string }>;
};

export default async function CollectionPage({ searchParams }: CollectionPageProps) {
  const { saved, category } = await searchParams;
  const initialCategory: Category =
    category && (CATEGORIES as readonly string[]).includes(category)
      ? (category as Category)
      : "All";

  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
      <CollectionGrid
        key={`${saved === "1" ? "saved" : "all"}-${initialCategory}`}
        initialSavedOnly={saved === "1"}
        initialCategory={initialCategory}
      />
    </main>
  );
}
