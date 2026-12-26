"use client";

type RetailerGarmentProps = {
  file: File | null;
  onFileChange: (file: File | null) => void;
  title: string;
  onTitleChange: (title: string) => void;
  previewUrl: string | null;
};

export default function RetailerGarment({
  file,
  onFileChange,
  title,
  onTitleChange,
  previewUrl,
}: RetailerGarmentProps) {
  return (
    <fieldset>
      <legend className="font-display text-2xl font-medium">Your garment</legend>
      <p className="mt-1 text-base leading-relaxed">
        One garment per photo. Flat lay or on a hanger works best. We’ll preview it
        on a seated demo model instead of booking a studio shoot.
      </p>

      <span id="retailer-garment-photo-label" className="mt-4 block font-bold">
        Garment photo (JPEG or PNG)
      </span>
      <label className="relative mt-2 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-[#E5E0D8] bg-[#F4F1EA] px-4 py-6 text-center transition-colors duration-150 hover:border-[#6B5E3F] hover:bg-[#EFE9E1]">
        <span className="font-bold text-[#1A1817]">
          {file ? "Change garment photo" : "Choose garment photo"}
        </span>
        <span
          aria-live="polite"
          title={file ? file.name : undefined}
          className="max-w-full truncate text-sm text-[#6B655D]"
        >
          {file ? file.name : "Flat lay or on a hanger works best"}
        </span>
        <input
          id="retailer-garment-photo"
          type="file"
          accept="image/jpeg,image/png"
          aria-labelledby="retailer-garment-photo-label"
          aria-describedby="retailer-garment-hint"
          onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:outline focus-visible:outline-3 focus-visible:outline-[#6B5E3F] focus-visible:outline-offset-2"
        />
      </label>
      <p id="retailer-garment-hint" className="mt-2 text-base leading-relaxed">
        Under 4 MB. It is shrunk on this device before sending.
      </p>
      {previewUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="Preview of the garment photo you uploaded"
          data-retailer-thumb="true"
          className="mt-3 aspect-[4/5] w-full rounded-xl border border-soft bg-stone object-cover"
        />
      )}

      <label htmlFor="retailer-garment-title" className="mt-5 block font-bold">
        Garment name, in plain words
      </label>
      <input
        id="retailer-garment-title"
        type="text"
        value={title}
        maxLength={120}
        onChange={(e) => onTitleChange(e.target.value)}
        placeholder="Rust-orange long-sleeve linen shirt"
        aria-describedby="retailer-garment-title-hint"
        className="mt-1 h-12 w-full rounded-lg border border-inputline bg-white px-4 text-base transition-colors duration-150 focus:border-[#6B5E3F] focus:outline-none focus:ring-2 focus:ring-[#6B5E3F]/25"
      />
      <p id="retailer-garment-title-hint" className="mt-1 text-base leading-relaxed">
        Colour and garment type help the preview fit well.{" "}
        <span className="tabular-nums">{title.length}/120</span> characters.
      </p>
    </fieldset>
  );
}
