import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resorts } from "./resorts";
import { LITE_FIELDS, resortsLite } from "./resorts-lite";

/**
 * ⚠️ TWO COPIES OF THE SAME DATA ONLY WORK IF SOMETHING CHECKS THEM. The lean
 * array is generated from the full one so that client components can ship 109KB
 * instead of 391KB; the moment a resort is added, renamed or moved in
 * resorts.ts without regenerating, the globe and the lists built from it are
 * quietly describing a different board from the rest of the site.
 *
 * Regenerate with:  npx tsx scripts/generate-resorts-lite.ts
 */
test("the lean resort data matches the full data, resort for resort", () => {
  assert.equal(
    resortsLite.length,
    resorts.length,
    "resorts.ts and resorts-lite.ts hold different numbers of resorts — regenerate",
  );
  for (let i = 0; i < resorts.length; i++) {
    const full = resorts[i] as unknown as Record<string, unknown>;
    const lite = resortsLite[i] as unknown as Record<string, unknown>;
    for (const k of LITE_FIELDS) {
      assert.deepEqual(lite[k], full[k], `resort ${i} (${resorts[i].name}) differs on ${k}`);
    }
  }
});

test("the lean data carries no field it was not asked to", () => {
  for (const r of resortsLite) {
    assert.deepEqual(
      Object.keys(r).sort(),
      [...LITE_FIELDS].sort(),
      "a field crept into the lean array — regenerate rather than hand-edit",
    );
  }
});

/**
 * ⚠️ THE POINT OF THE SPLIT IS THE PROSE, so this fails if the expensive
 * fields are ever added back. visa_requirements, apres_scene, main_employers,
 * public_transport, recruitment_timeline and common_jobs are about 120KB
 * between them and are read only by server-rendered resort pages.
 */
test("the heavy prose fields stay out of the browser bundle", () => {
  const banned = [
    "visa_requirements",
    "apres_scene",
    "main_employers",
    "public_transport",
    "recruitment_timeline",
    "common_jobs",
    "outdoor_activities",
    "international_community_size",
    "description",
  ];
  for (const b of banned) {
    assert.ok(
      !(LITE_FIELDS as readonly string[]).includes(b),
      `${b} is being shipped to every visitor — it is only used server-side`,
    );
  }
});

/**
 * ⚠️ A CLIENT COMPONENT MUST NOT IMPORT THE FULL ARRAY, which is the whole
 * saving. TypeScript cannot see this: `resorts` and `resortsLite` are both
 * valid imports, and reaching for the full one compiles perfectly and
 * silently puts 391KB back into the browser bundle.
 */
test("no client component imports the full resort array", () => {
  const files = [
    "app/(public)/home/ParticleGlobe.tsx",
    "app/(public)/compare/page.tsx",
    "app/(public)/explore/page.tsx",
    "app/(public)/jobs/JobsClient.tsx",
    "components/globe/Globe.tsx",
    "lib/data/region-hierarchy.ts",
    "lib/globe/particle-surface.ts",
  ];
  for (const f of files) {
    const src = readFileSync(join(process.cwd(), f), "utf8");
    assert.ok(
      !/from "(@\/lib\/data|\.\.\/data|\.)\/resorts"/.test(src),
      `${f} imports the full resort array; it should use resorts-lite`,
    );
  }
});
