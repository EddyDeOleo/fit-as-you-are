"use client";

import type { ReactNode } from "react";
import { DEMO_MODELS } from "@/lib/catalog";
import type { PersonSource } from "@/lib/mode";

type PersonPickerProps = {
  variant: "consumer" | "retailer";
  source: PersonSource;
  demoId: string;
  onDemoChange: (id: string) => void;
  /** Optional action (e.g. the sidebar collapse button) shown on the
   *  same row as the title, aligned to the right. */
  headerAction?: ReactNode;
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
                aria-label={`${model.caption}. ${model.description}`}
                className="peer sr-only"
              />
              <span className="block h-full rounded-xl border border-soft bg-white p-1.5 shadow-[0_1px_3px_rgba(25,20,16,0.06)] transition-[border-color,box-shadow] duration-150 peer-checked:border-transparent peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2">
                <span className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={model.imageSrc}
                    alt=""
                    className="aspect-[3/4] w-full rounded bg-stone object-cover object-top"
                  />
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute left-1.5 top-1.5 rounded bg-ink px-2 py-0.5 text-xs font-bold text-paper"
                    >
                      Selected
                    </span>
                  )}
                </span>
                <span className="mt-1.5 block line-clamp-2 break-words text-xs font-bold leading-tight sm:text-sm">
                  {model.caption}
                </span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export default function PersonPicker(props: PersonPickerProps) {
  const { variant, source } = props;

  return (
    <fieldset>
      <div className="flex items-center justify-between gap-2">
        <legend className="font-display text-2xl font-medium">
          {variant === "retailer" ? "Seen on a demo model" : "Who is trying it on"}
        </legend>
        {props.headerAction}
      </div>

      {variant === "consumer" && (
        <>
          <p className="mt-1 font-bold text-muted">Or pick a demo model</p>
          <div className="mt-2">
            <ModelOptions
              demoId={source === "demo" ? props.demoId : ""}
              onDemoChange={props.onDemoChange}
              name="demo-model"
            />
          </div>
          <p className="mt-2 text-base text-muted">
            Or upload your own photo in the preview.
          </p>
        </>
      )}

      {variant === "retailer" && (
        <>
          <p className="mb-3 mt-1 text-base leading-relaxed">
            Preview on an adult demo model — no studio shoot needed.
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
