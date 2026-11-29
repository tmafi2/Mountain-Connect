import type { ReactNode } from "react";

/**
 * The page's layout rhythm, as three primitives.
 *
 * These exist because the homepage's problem was never its words — it was
 * that every beat sat in the same place. A centred column down the middle of
 * every screen is what makes a page read as a stack of blocks, and it also
 * parks the content directly in front of the one object the page is built
 * around. Measured off dala.craftedbygc.com, the fix is specific:
 *
 *   - the copy column is ~32% of the viewport (360px of 1123), not the middle
 *     two thirds, and it ALTERNATES right → left down the page
 *   - between those columns sit HALF-SCREEN statements: wide, centred, short
 *   - roughly two thirds of every screen is left empty for the visual
 *
 * So `Column` and `Statement` are not styling helpers. They are the flow.
 */

/**
 * A narrow column of copy pinned to one side, with the rest of the screen
 * left to the particle field.
 *
 * ⚠️ THE SIDE MUST ALTERNATE. Two of these in a row on the same side is the
 * centred-stack problem again with a different margin; the movement across
 * the page is the entire effect.
 */
/**
 * ⚠️ TALLER THAN THE VIEWPORT ON DESKTOP, AND THE EXTRA HEIGHT IS THE POINT.
 * Each of these sections now holds a different particle formation, and a
 * formation needs a stretch of page where it simply sits — at exactly one
 * screen per section the cloud arrives and immediately leaves, so you never
 * see what it became. It is also arithmetic: the gap between two holds is
 * roughly one over the number of sections, and the explode between them
 * cannot travel further than that gap allows.
 *
 * On a phone it stays at one screen. There is no particle field there at all,
 * so the extra height would be nothing but blank page.
 */
const TALL = "min-h-screen md:min-h-[150vh]";

/**
 * The ground a block of copy is read on, as one definition in four shapes.
 *
 * ⚠️ THIS IS NOT DECORATION, AND A SECTION WITHOUT ONE IS A BUG. The particle
 * field is full-viewport and its particles are ADDITIVELY blended, so where
 * coastlines stack up the canvas saturates to near-white — and no text colour
 * survives that, because white text on white is white whatever its opacity.
 * Raising the type's alpha cannot help; only darkening the ground can.
 *
 * ⚠️ MEASURED, NOT ASSUMED. Reproducing ParticleGlobe's shader offline at
 * 1512x830 and sampling the real background behind all 291 lines of exposed
 * copy, over four globe rotations: EVERY section that carried a scrim passed,
 * and EVERY section that did not failed. The four that had none — the figures
 * row, the three statements, the FAQ and the closing CTA — were written as
 * plain <section> elements rather than through these primitives, so they
 * never inherited it. 89 lines had over 5% of their background too bright for
 * them; the FAQ alone had 44 of its 51. After: none, anywhere.
 *
 * So pick a shape rather than writing a fifth gradient by hand — four
 * hand-written copies of one rule is how `JOB_CATEGORIES` went wrong
 * (migration 00125), and this is the same shape of mistake.
 *
 *   left / right  copy pinned to one side: dark on that side, clear by the
 *                 middle, so the cloud is untouched where you are looking at
 *                 it. Desktop only — the column is full width on a phone.
 *   band          a block read through the middle of its section: clear top
 *                 and bottom so the formation is plainly there above and
 *                 below the words.
 *   page          a section that is nothing but reading. A FLAT ground across
 *                 the middle 80%, feathered into its neighbours, because a
 *                 three-stop band is only at its full strength for an instant
 *                 and the FAQ's copy runs the section's whole height. It also
 *                 sits at peak dispersion, where the cloud is a formless
 *                 scatter over the entire screen rather than a shape worth
 *                 protecting.
 */
export type ScrimShape = "left" | "right" | "band" | "page";

const SCRIM: Record<ScrimShape, string> = {
  left: "hidden md:block bg-gradient-to-r from-primary via-primary/70 via-35% to-transparent",
  right: "hidden md:block bg-gradient-to-l from-primary via-primary/70 via-35% to-transparent",
  band: "bg-gradient-to-b from-transparent via-primary/80 to-transparent",
  // Tailwind's from/via/to helpers give three stops and no plateau, so this
  // one is written out. color-mix keeps --color-primary as the single source.
  page:
    "bg-[linear-gradient(to_bottom,transparent_0%,color-mix(in_srgb,var(--color-primary)_90%,transparent)_10%,color-mix(in_srgb,var(--color-primary)_90%,transparent)_90%,transparent_100%)]",
};

export function Scrim({ shape }: { shape: ScrimShape }) {
  return <div aria-hidden className={`pointer-events-none absolute inset-0 ${SCRIM[shape]}`} />;
}

export function Column({
  side,
  children,
  className = "",
}: {
  side: "left" | "right";
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`relative flex ${TALL} items-center px-6 py-24 md:px-12 ${className}`}
    >
      {/* Dala sidesteps this problem by keeping its canvas object on the side
          its column is not; ours fills the screen, so the ground under the
          copy is darkened instead. Mirrored by side, because the column
          alternates. See Scrim. */}
      <Scrim shape={side} />
      <div className="relative mx-auto w-full max-w-[1280px]">
        <div
          className={`w-full md:max-w-[400px] ${side === "right" ? "md:ml-auto" : "md:mr-auto"}`}
        >
          {children}
        </div>
      </div>
    </section>
  );
}

/**
 * A half-screen statement: wide, centred, and short enough to be read in one
 * look. Three of these in a row carry the argument between the columns.
 *
 * ⚠️ A SIDE SCRIM CANNOT HELP CENTRED TEXT, which is why this takes the band.
 * Centred copy sits exactly where the cloud is, so there is no half of the
 * screen to give away; the band clears the top and bottom of the section
 * instead, leaving the formation plainly visible above and below the line.
 */
export function Statement({ children }: { children: ReactNode }) {
  return (
    <section className="relative flex min-h-[55vh] items-center justify-center px-6 py-12">
      <Scrim shape="band" />
      <div className="relative mx-auto w-full max-w-3xl text-center">{children}</div>
    </section>
  );
}

/**
 * A full-width section with its own ground: heading, then content that uses
 * the whole frame.
 *
 * ⚠️ THIS EXISTS BECAUSE A SIDE SCRIM CANNOT HELP A FULL-WIDTH SECTION. The
 * `Column` scrim darkens the half the copy sits on and leaves the other half
 * clear, which works only while the copy is on one side. The "Why" section
 * is a three-card row spanning the frame, and the chairlift formation lands
 * exactly on it — a bright additive cable and five chairs running straight
 * through the middle card's body text, which was unreadable.
 *
 * So the gradient runs vertically instead: clear at the top and bottom of
 * the section, so the formation is still plainly there above and below the
 * words, and dark through the middle band where the reading happens. The
 * alternative — dimming the whole field — would cost the picture everywhere
 * to fix it in one place.
 *
 * That shape is now `Scrim shape="band"`, shared with `Statement` and with
 * the two bare sections on the homepage that needed it.
 */
export function Band({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`relative flex ${TALL} items-center px-6 py-24 md:px-12 ${className}`}>
      <Scrim shape="band" />
      <div className="relative mx-auto w-full max-w-5xl">{children}</div>
    </section>
  );
}

/** The small uppercase label above a heading. 12px/600/0.2em, per the record. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="block text-[11px] font-semibold uppercase tracking-[0.22em] text-highlight">
      {children}
    </span>
  );
}
