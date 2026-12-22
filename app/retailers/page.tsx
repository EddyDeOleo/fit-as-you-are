import Studio from "@/components/Studio";

export default function RetailersPage() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
      <div className="pb-4 pt-8 sm:pt-10">
        <h1 className="font-display text-4xl font-medium leading-tight">
          For retailers
        </h1>
        <p className="mt-3 max-w-[36rem] text-xl leading-relaxed text-muted">
          One garment photo is enough. Preview it on a seated, adaptive model
          before committing to a studio shoot.
        </p>
      </div>
      <Studio fixedMode="retailer" />
    </main>
  );
}
