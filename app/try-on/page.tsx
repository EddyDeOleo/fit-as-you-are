import Studio from "@/components/Studio";

type TryOnPageProps = {
  searchParams: Promise<{ garment?: string }>;
};

export default async function TryOnPage({ searchParams }: TryOnPageProps) {
  const { garment } = await searchParams;

  return (
    <main id="main-content" className="w-full flex-1">
      <Studio
        key={garment ?? "default"}
        fixedMode="consumer"
        initialGarmentId={garment}
        header={
          <div className="pb-2">
            <h1 className="font-display text-4xl font-medium leading-tight">
              The try-on studio
            </h1>
            <p className="mt-3 max-w-[36rem] text-xl leading-relaxed text-muted">
              Your posture first, then the garment, then the preview. Sliding is
              keyboard-friendly, and every look can be listened to in full.
            </p>
          </div>
        }
      />
    </main>
  );
}
