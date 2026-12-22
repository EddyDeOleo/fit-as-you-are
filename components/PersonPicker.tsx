"use client";

import { DEMO_MODELS } from "@/lib/catalog";
import type { PersonSource } from "@/lib/mode";

type PersonPickerProps = {
  variant: "consumer" | "retailer";
  source: PersonSource;
  onSourceChange: (source: PersonSource) => void;
  demoId: string;
  onDemoChange: (id: string) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  previewUrl: string | null;
};

function ModelOptions({
  demoId,
  onDemoChange,
  name,
}: {
  demoId: string;
  onDemoChange: (id: string) => void;
  name: string;
}) {
  return (
    <ul
      className={
        DEMO_MODELS.length === 1 ? "grid max-w-52 grid-cols-1" : "grid grid-cols-3 gap-2.5"
      }
      aria-label="Demo models"
    >
      {DEMO_MODELS.map((model) => {
        const selected = demoId === model.id;
        return (
          <li key={model.id}>
            <label className="block cursor-pointer">
              <input
                type="radio"
                name={name}
                value={model.id}
                checked={selected}
                onChange={() => onDemoChange(model.id)}
                aria-label={`${model.label}. ${model.description}`}
                className="peer sr-only"
              />
              <span className="block rounded-xl border border-soft bg-white p-2 shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-[border-color,box-shadow] duration-150 peer-checked:border-transparent peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={model.imageSrc}
                  alt=""
                  className="aspect-[3/4] w-full rounded bg-stone object-cover object-top"
                />
                <span className="mt-2 block text-base font-bold leading-tight">
                  {model.label}
                </span>
                <span className="block text-sm leading-snug text-muted">{model.short}</span>
                {selected && (
                  <span
                    aria-hidden="true"
                    className="mt-1.5 inline-block rounded bg-ink px-2 py-0.5 text-xs font-bold text-paper"
                  >
                    Selected
                  </span>
                )}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export default function PersonPicker(props: PersonPickerProps) {
  const { variant, source, onSourceChange, file, onFileChange, previewUrl } = props;

  return (
    <fieldset>
      <legend className="font-display text-2xl font-medium">
        {variant === "retailer" ? "1 · Seen on a demo model" : "1 · Who is trying it on"}
      </legend>

      {variant === "consumer" && (
        <>
          <div
            className="mt-3 flex gap-1 rounded-full border border-soft bg-stone/60 p-1"
            role="radiogroup"
            aria-label="Photo source"
          >
            {(
              [
                { value: "demo", label: "Demo model" },
                { value: "upload", label: "My photo" },
              ] as const
            ).map((option) => (
              <span key={option.value} className="relative flex-1">
                <input
                  type="radio"
                  name="person-source"
                  value={option.value}
                  checked={source === option.value}
                  onChange={() => onSourceChange(option.value)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="block cursor-pointer rounded-full px-3 py-2 text-center font-bold transition-colors duration-150 peer-checked:bg-ink peer-checked:text-paper peer-checked:shadow-sm peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2"
                >
                  {option.label}
                </span>
              </span>
            ))}
          </div>

          {source === "upload" ? (
            <div className="mt-4">
              <label htmlFor="person-photo" className="font-bold">
                Your photo (JPEG or PNG)
              </label>
              <input
                id="person-photo"
                type="file"
                accept="image/jpeg,image/png"
                aria-describedby="person-photo-hint"
                onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-xl border border-inputline bg-white px-3 py-2.5 file:mr-3 file:rounded-full file:border file:border-inputline file:bg-stone file:px-3 file:py-1 file:font-bold"
              />
              <p id="person-photo-hint" className="mt-2 text-base">
                Adults only, please. Seated is perfect — a clear, front-facing photo
                works best. We shrink it on your device before sending.
              </p>
              {file && (
                <p className="mt-2 font-bold" role="status">
                  Photo ready: {file.name}
                </p>
              )}
              {previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Preview of the photo you chose"
                  className="mt-3 aspect-[3/4] w-full rounded-xl border border-soft bg-stone object-cover object-top"
                />
              )}
            </div>
          ) : (
            <div className="mt-4">
              <ModelOptions
                demoId={props.demoId}
                onDemoChange={props.onDemoChange}
                name="demo-model"
              />
            </div>
          )}
        </>
      )}

      {variant === "retailer" && (
        <>
          <p className="mb-3 mt-1 text-base">
            Preview your garment on an adult demo model first — no studio shoot needed.
          </p>
          <ModelOptions
            demoId={props.demoId}
            onDemoChange={props.onDemoChange}
            name="demo-model-retailer"
          />
        </>
      )}
    </fieldset>
  );
}
