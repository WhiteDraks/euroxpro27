// ============================================================
// "The DELIGHT Code": the CC Delight team's own identity, from the
// team's slide deck (team values, identity & rituals, 2026-12).
// Only the public parts are here: the manifesto, what the team
// promises, its values and the meaning of the name. The team's
// internal rules and routines stay inside the team.
//
// Look follows the deck: a grainy bordeaux-to-teal gradient with
// words set on black "label tape". Styles: globals.css "DELIGHT Code".
// ============================================================

const PROMISES: [string, string, string][] = [
  ["", "OWNERSHIP", " of every process"],
  ["have ", "FUN", " in what we do"],
  ["make an ", "UNFORGETTABLE", " conference"],
  ["give an ", "EXPERIENCE", " for the best MEMORIES"],
];

const VALUES = ["Ownership", "Agility", "Community", "Dedication", "Commitment"];

const MANIFESTO = ["Don't just experience the moment.", "Make it memorable.", "Make it meaningful."];

export function DelightCode() {
  return (
    <section aria-labelledby="delight-code" className="dc-band relative overflow-hidden text-[#FBFAF4]">
      <div aria-hidden="true" className="grain-layer" />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
        <p id="delight-code" className="reveal text-sm font-semibold tracking-[0.18em] uppercase text-[#F7E5D0]/80">
          The DELIGHT Code
        </p>

        {/* The deck's closing build, all four lines at once. */}
        <p className="reveal mt-5 text-[1.7rem] min-[420px]:text-3xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-[-0.02em] max-w-4xl">
          {MANIFESTO.map((line) => (
            <span key={line} className="block text-[#FBFAF4]/85">{line}</span>
          ))}
          <span className="block mt-1">
            Make it <span className="dc-tape dc-tape-cream">DELIGHT.</span>
          </span>
        </p>

        <div className="mt-12 sm:mt-16 grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
          <div className="reveal">
            <h2 className="font-sans text-sm font-semibold tracking-[0.14em] uppercase text-[#F7E5D0]/80">What we promise</h2>
            <ul className="mt-4 space-y-2.5">
              {PROMISES.map(([before, word, after]) => (
                <li key={word} className="text-lg sm:text-2xl font-semibold leading-snug">
                  <span className="dc-tape">
                    {before}
                    <strong className="font-extrabold">{word}</strong>
                    {after}
                  </span>
                </li>
              ))}
            </ul>

            <h2 className="mt-10 font-sans text-sm font-semibold tracking-[0.14em] uppercase text-[#F7E5D0]/80">What we stand for</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {VALUES.map((v) => (
                <li key={v} className="dc-chip">{v}</li>
              ))}
            </ul>
          </div>

          {/* The name, explained like a dictionary entry. */}
          <div className="reveal dc-card self-start">
            <p className="text-2xl font-semibold">
              delight <span className="text-base font-normal text-[#F7E5D0]/70">/dɪˈlaɪt/</span>
            </p>
            <p className="mt-2 text-base leading-relaxed text-[#FBFAF4]/85">
              Great pleasure, joy or satisfaction, or a person or thing that brings that feeling.
            </p>
            <p className="mt-6 text-2xl font-semibold">
              Turkish delight <span className="text-base font-normal text-[#F7E5D0]/70">· lokum</span>
            </p>
            <p className="mt-2 text-base leading-relaxed text-[#FBFAF4]/85">
              A soft, chewy sweet made from starch and sugar, traditionally dusted with powdered sugar.
            </p>
            <p className="mt-6 pt-5 border-t border-[#F7E5D0]/25 font-serif-title text-xl sm:text-2xl leading-snug">
              DELIGHT is not just about finding joy, but about creating it wherever we go.
            </p>
          </div>
        </div>

        <p className="reveal mt-14 sm:mt-20 text-center font-serif-title text-2xl sm:text-4xl leading-snug">
          Be the reason someone <em>finds joy in the journey.</em>
        </p>
      </div>
    </section>
  );
}
