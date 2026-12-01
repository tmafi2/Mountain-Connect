import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Every section of the homepage must give its copy a ground to be read on.
 *
 * ⚠️ THIS GUARDS A BUG THAT HAPPENED FOUR TIMES AND LOOKED FINE EVERY TIME.
 * The particle field is fixed behind the whole page and its particles are
 * ADDITIVELY blended, so where coastlines stack up the canvas saturates to
 * near-white — and white text on white is white whatever its opacity, so no
 * text colour survives it. `Column`, `Band` and `Statement` each carry a
 * scrim for exactly this reason. Four sections were written as plain
 * `<section>` elements instead of going through a primitive, and so never
 * inherited one: the figures row, the three statements, the FAQ and the
 * closing CTA.
 *
 * Measured by reproducing ParticleGlobe's shader offline at 1512x830 and
 * sampling the real background behind all 291 lines of exposed copy over
 * four globe rotations: every scrimmed section passed and every bare one
 * failed. 89 lines had more than 5% of their background too bright for them
 * — the FAQ alone had 44 of its 51 — and 27 had more than 20%. Afterwards:
 * none, anywhere.
 *
 * TypeScript cannot see this: a `<section>` with no scrim is a perfectly
 * good element. So the check reads the source, which is the same reason
 * `lib/jobs/dormancy-takedown.test.ts` exists.
 */

const HOME = readFileSync(join(process.cwd(), "app", "(public)", "page.tsx"), "utf8");
const BEATS = readFileSync(
  join(process.cwd(), "app", "(public)", "home", "Beats.tsx"),
  "utf8",
);
const SEQUENCE = readFileSync(
  join(process.cwd(), "app", "(public)", "home", "StatementSequence.tsx"),
  "utf8",
);

/** Each literal `<section …>` in a file, with the markup up to the next one. */
function sections(src: string): string[] {
  const parts = src.split(/<section\b/).slice(1);
  return parts.map((p) => p.slice(0, 1200));
}

test("every hand-written section on the homepage carries a scrim", () => {
  const found = sections(HOME);
  // If this count moves, a section was added or removed — look at whether the
  // new one needs a scrim rather than just updating the number.
  assert.equal(found.length, 3, "expected the figures, the FAQ and the CTA");
  for (const s of found) {
    assert.match(
      s,
      /<Scrim\s+shape="(band|page|left|right)"/,
      `a <section> in page.tsx opens without a <Scrim>:\n${s.slice(0, 220)}`,
    );
  }
});

/**
 * The rest of the page's sections come from the three primitives, so the
 * scrim has to be inside each of them or every user of that primitive loses
 * it at once.
 */
test("Column, Statement and Band each render a scrim", () => {
  for (const name of ["Column", "Statement", "Band"]) {
    const start = BEATS.indexOf(`export function ${name}(`);
    assert.ok(start > 0, `${name} should exist in Beats.tsx`);
    const body = BEATS.slice(start, start + 1400);
    assert.match(body, /<Scrim shape=/, `${name} renders no scrim`);
  }
});

/**
 * ⚠️ The statement sequence is a <section> of its own, rendered from its own
 * file rather than through a primitive — which is EXACTLY the shape of the
 * bug this whole test exists for. The four sections that had no scrim had
 * none because they were written outside `Column`/`Band`/`Statement`. A
 * section that is pinned for three screens with nothing but copy on it is
 * the worst possible one to leave bare.
 */
test("the statement sequence carries a scrim", () => {
  const found = sections(SEQUENCE);
  assert.equal(found.length, 1, "StatementSequence should render one section");
  assert.match(
    found[0],
    /<Scrim shape="(band|page|left|right)"/,
    "the pinned statement stage opens without a <Scrim>",
  );
});

/**
 * ⚠️ ONE DEFINITION. Four hand-written copies of `JOB_CATEGORIES` is how
 * migration 00125 went wrong; a gradient copied per section is the same
 * mistake in CSS. Anything that wants a ground picks a shape.
 */
test("the scrim gradients are defined once", () => {
  const gradients = BEATS.match(/bg-gradient-to-[a-z]|bg-\[linear-gradient/g) ?? [];
  assert.equal(
    gradients.length,
    4,
    `Beats.tsx should hold exactly the four SCRIM shapes, found ${gradients.length}`,
  );
  // A scrim's signature is an inert full-bleed layer: aria-hidden, no pointer
  // events, inset-0, a gradient. A tint ON something — the mobile photo card
  // carries `bg-gradient-to-t from-primary/40` over its own <Image> — is none
  // of those and is not what this is about.
  for (const [name, src] of [
    ["page.tsx", HOME],
    ["StatementSequence.tsx", SEQUENCE],
  ] as const) {
    assert.equal(
      (src.match(/pointer-events-none[^"]*absolute inset-0[^"]*gradient/g) ?? []).length,
      0,
      `${name} should use <Scrim>, not its own scrim gradient`,
    );
  }
});

/**
 * The FAQ is the one section that is nothing but reading — 51 lines of
 * 14–17px copy running its whole height — and it sits at the cloud's peak
 * dispersion, where the particles cover the entire screen. A three-stop band
 * is at full strength for an instant in the middle, which is why that
 * section needs the flat `page` ground and the others do not.
 */
test("the FAQ takes the flat ground, not the band", () => {
  const faq = HOME.slice(HOME.indexOf("Common Questions") - 800, HOME.indexOf("Common Questions"));
  assert.match(faq, /<Scrim shape="page"/, "the FAQ should use shape=\"page\"");
});

/**
 * `page` cannot be expressed with Tailwind's from/via/to helpers, which give
 * three stops and no plateau — so it is written out, and that is the one
 * place a typo would silently produce no background at all.
 */
test("the flat ground has a plateau and keeps the colour token", () => {
  const page = BEATS.match(/page:\s*\n?\s*"([^"]+)"/)?.[1];
  assert.ok(page, "the page shape should be defined in SCRIM");
  assert.match(page, /var\(--color-primary\)/, "should use the colour token, not a literal hex");
  // Strip the colour expressions first — their own `_90%` is the primary's
  // alpha, not a stop position, and matching both is how this first read
  // six stops out of a four-stop gradient.
  const stops = page.replace(/color-mix\([^)]*\)[^)]*\)/g, "C").match(/_\d+%/g) ?? [];
  assert.deepEqual(stops, ["_0%", "_10%", "_90%", "_100%"], "expected a 10–90% plateau");
  assert.equal((page.match(/_90%,transparent\)/g) ?? []).length, 2, "both plateau stops should be the same colour");
});
