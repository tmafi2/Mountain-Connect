/**
 * Generate lib/data/resorts-lite.ts — the slice of the resort data that
 * CLIENT components are allowed to ship.
 *
 * ⚠️ WHY THIS EXISTS. lib/data/resorts.ts is 391KB of JSON across 50 fields,
 * and five "use client" components import it — the homepage globe, /explore,
 * /jobs, /compare and components/globe/Globe.tsx. A client import means the
 * whole array is bundled and sent to the browser, so every visitor downloads
 * 23KB of visa_requirements prose, 23KB of apres_scene and 20KB of
 * main_employers in order to draw a dot on a globe. Measured on the live
 * site: that array is 85KB gzipped, the third-largest thing on the homepage
 * and 16% of its JavaScript.
 *
 * ⚠️ THE FIELD LIST IS NOT A GUESS — IT IS WHAT TYPESCRIPT ALLOWS. ResortLite
 * is a Pick<Resort, …>, so a client component that reaches for a field which
 * is not in this list fails the typecheck by name and line. Adding a field
 * here is a deliberate decision to ship it to every visitor.
 *
 * Run: npx tsx scripts/generate-resorts-lite.ts
 * Guarded by lib/data/resorts-lite.test.ts, which fails if this file is
 * edited by hand or if resorts.ts changes without regenerating.
 */
import { writeFileSync } from "node:fs";
import { resorts } from "../lib/data/resorts";

/** Everything the five client components actually read. */
export const LITE_FIELDS = [
  "id",
  "name",
  "country",
  "state_province",
  "nearest_town",
  "latitude",
  "longitude",
  "is_verified",
  "skiable_terrain_ha",
  "num_runs",
  "runs_green",
  "runs_blue",
  "runs_black",
  "runs_double_black",
  "vertical_drop_m",
  "base_elevation_m",
  "summit_elevation_m",
  "num_lifts",
  "snowfall_avg_cm",
  "season_start",
  "season_end",
  "estimated_seasonal_staff",
  "languages_required",
  "staff_housing_available",
  "staff_housing_avg_rent",
  "cost_of_living_weekly",
  "snow_reliability",
] as const;

const lean = resorts.map((r) =>
  Object.fromEntries(
    LITE_FIELDS.map((k) => [k, (r as unknown as Record<string, unknown>)[k]]),
  ),
);

const body = `/**
 * GENERATED FILE — DO NOT EDIT.
 *
 * The slice of lib/data/resorts.ts that client components may ship to the
 * browser. See scripts/generate-resorts-lite.ts for why, and
 * lib/data/resorts-lite.test.ts for the check that keeps it in step.
 *
 * Regenerate with:  npx tsx scripts/generate-resorts-lite.ts
 */
import type { Resort } from "@/types/database";

export const LITE_FIELDS = ${JSON.stringify(LITE_FIELDS)} as const;

export type ResortLite = Pick<Resort, (typeof LITE_FIELDS)[number]>;

export const resortsLite: ResortLite[] = ${JSON.stringify(lean, null, 2)};
`;

writeFileSync("lib/data/resorts-lite.ts", body);
console.log(
  `wrote lib/data/resorts-lite.ts — ${resorts.length} resorts, ${LITE_FIELDS.length} fields, ${(Buffer.byteLength(body) / 1024).toFixed(0)}KB`,
);
