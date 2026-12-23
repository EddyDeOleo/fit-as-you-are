import Studio from "@/components/Studio";

export default function RetailersPage() {
  return (
    <main id="main-content" className="w-full flex-1">
      <Studio
        fixedMode="retailer"
        header={
          <div className="pb-2">
            <h1 className="font-display text-4xl font-medium leading-tight">
              Make better fit visible.
            </h1>
            <p className="mt-3 max-w-[44rem] text-xl leading-relaxed text-muted">
              Show every garment on a seated, adaptive model first. See the closures,
              the seated rise, and the real posture before you commit to a studio shoot.
            </p>
          </div>
        }
      />
    </main>
  );
}
