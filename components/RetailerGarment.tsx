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
      <legend className="font-display text-2xl font-medium">2 · Your garment</legend>
      <p className="mt-1 text-base">
        One garment per photo — flat lay or on a hanger works best. We’ll preview it
        on a seated demo model instead of booking a studio shoot.
      </p>

      <label htmlFor="retailer-garment-photo" className="mt-4 block font-bold">
        Garment photo (JPEG or PNG)
      </label>
      <input
        id="retailer-garment-photo"
        type="file"
        accept="image/jpeg,image/png"
        aria-describedby="retailer-garment-hint"
        onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
        className="mt-2 block w-full rounded-xl border border-inputline bg-white px-3 py-2.5 file:mr-3 file:rounded-full file:border file:border-inputline file:bg-stone file:px-3 file:py-1 file:font-bold"
      />
      <p id="retailer-garment-hint" className="mt-2 text-base">
        Under 4 MB. It is shrunk on this device before sending.
      </p>
      {file && (
        <p className="mt-2 font-bold" role="status">
          Garment ready: {file.name}
        </p>
      )}
      {previewUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="Preview of the garment photo you uploaded"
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
        className="mt-1 h-12 w-full rounded-lg border border-inputline bg-white px-4 text-base"
      />
      <p id="retailer-garment-title-hint" className="mt-1 text-base">
        Colour and garment type help the preview fit well.{" "}
        <span className="tabular-nums">{title.length}/120</span> characters.
      </p>
    </fieldset>
  );
}
