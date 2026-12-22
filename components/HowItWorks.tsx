const STEPS = [
  {
    title: "Start seated, as you are",
    text: "Use a demo model or your own front-facing photo. Seated, with a prosthetic, with limited mobility — your real posture is the starting point, never a problem to correct.",
  },
  {
    title: "Choose by description",
    text: "Garments state colour, fabric, occasion, and seated fit in plain words you can tab through, hear, or read at large sizes — no tiny product tags.",
  },
  {
    title: "Compare, then listen",
    text: "Slide between before and after with mouse, touch, or arrow keys. Press Listen and the Audio Stylist describes the colour, pairing, occasion, and fit out loud.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-44 border-t border-soft py-10">
      <h2 id="how-heading" className="max-w-2xl font-display text-4xl font-medium leading-tight">
        From photo to preview, in your own posture
      </h2>
      <ol className="mt-8 border-t border-soft">
        {STEPS.map((step, i) => (
          <li key={step.title} className="grid gap-1 border-b border-soft py-5 sm:grid-cols-[3.5rem_1fr_1.6fr] sm:gap-6">
            <span aria-hidden="true" className="font-display text-3xl font-medium leading-none">
              {i + 1}
            </span>
            <h3 className="text-xl font-bold">{step.title}</h3>
            <p className="text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
