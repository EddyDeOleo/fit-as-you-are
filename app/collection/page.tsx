import CollectionGrid from "@/components/CollectionGrid";

type CollectionPageProps = {
  searchParams: Promise<{ saved?: string }>;
};

export default async function CollectionPage({ searchParams }: CollectionPageProps) {
  const { saved } = await searchParams;

  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
      <CollectionGrid key={saved === "1" ? "saved" : "all"} initialSavedOnly={saved === "1"} />
    </main>
  );
}
