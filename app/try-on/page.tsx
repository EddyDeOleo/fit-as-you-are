import Studio from "@/components/Studio";

type TryOnPageProps = {
  searchParams: Promise<{ garment?: string }>;
};

export default async function TryOnPage({ searchParams }: TryOnPageProps) {
  const { garment } = await searchParams;

  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
      <div className="pb-4 pt-8 sm:pt-10">
        <h1 className="font-display text-4xl font-medium leading-tight">
          The try-on studio
        </h1>
        <p className="mt-3 max-w-[36rem] text-xl leading-relaxed text-muted">
          Your posture first, then the garment, then the preview — sliding is
          keyboard-friendly, and every look can be listened to in full.
        </p>
      </div>
      <Studio key={garment ?? "default"} fixedMode="consumer" initialGarmentId={garment} />
    </main>
  );
}
