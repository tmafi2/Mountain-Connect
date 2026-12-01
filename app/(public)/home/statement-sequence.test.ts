import { test } from "node:test";
import assert from "node:assert/strict";
import { lineStates } from "./StatementSequence";

/**
 * The three statements share one pinned slot, so the arithmetic that decides
 * which sentence is in it has to hold at EVERY scroll position, not just at
 * the three it was designed around. Each of these is a way the slot can fail
 * that looks fine in the one frame you happen to screenshot.
 */

const COUNT = 3;
/** Fine enough to catch a blank or an overlap that lasts a wheel notch. */
const STEP = 0.001;
const sweep = function* () {
  for (let p = 0; p <= 1.0000001; p += STEP) yield Math.min(1, p);
};

test("the first sentence is already in place, and the last one stays", () => {
  // ⚠️ Otherwise the reader scrolls into an empty stage, or out of one. The
  // section is several screens tall; nothing may depend on being mid-scroll.
  const start = lineStates(0, COUNT);
  assert.equal(start[0].y, 0, "the first sentence should start in place");
  assert.equal(start[0].opacity, 1, "the first sentence should start legible");

  const end = lineStates(1, COUNT);
  assert.equal(end[COUNT - 1].y, 0, "the last sentence should end in place");
  assert.equal(end[COUNT - 1].opacity, 1, "the last sentence should end legible");
});

test("every sentence is fully read somewhere", () => {
  const settled = Array.from({ length: COUNT }, () => false);
  for (const p of sweep()) {
    lineStates(p, COUNT).forEach((s, i) => {
      if (s.opacity > 0.99 && Math.abs(s.y) < 0.5) settled[i] = true;
    });
  }
  settled.forEach((ok, i) =>
    assert.ok(ok, `sentence ${i + 1} is never fully in place and legible`),
  );
});

/**
 * ⚠️ TWO SENTENCES IN ONE SLOT IS UNREADABLE, and it is the specific thing
 * this layout risks: all three are absolutely stacked in the same grid cell,
 * so an overlap does not push anything aside — it draws one sentence on top
 * of another and both become noise. The beats are adjacent rather than
 * overlapping precisely to prevent it.
 */
test("no two sentences are legible at the same time", () => {
  for (const p of sweep()) {
    const lit = lineStates(p, COUNT).filter((s) => s.opacity > 0.08);
    assert.ok(
      lit.length <= 1,
      `${lit.length} sentences legible at once at progress ${p.toFixed(3)}`,
    );
  }
});

/**
 * The flip side of the above: adjacent beats mean there is an instant at each
 * hand-over where the outgoing sentence has gone and the next has not
 * started. That is the intended look — it is how the reference reads — but it
 * has to be an instant, not a pause. A blank slot held for a stretch of
 * scrolling reads as a broken page.
 */
test("the slot is never blank for more than an instant", () => {
  let blank = 0;
  let total = 0;
  for (const p of sweep()) {
    total++;
    if (Math.max(...lineStates(p, COUNT).map((s) => s.opacity)) < 0.1) blank++;
  }
  const share = blank / total;
  assert.ok(
    share < 0.02,
    `the slot is empty for ${(share * 100).toFixed(1)}% of the section`,
  );
});

test("a sentence never travels further than the slot it is clipped to", () => {
  // The slot is the full height of the mask, so 110% clears it whichever
  // sentence it holds. Anything beyond that is wasted travel at best, and at
  // worst a line still sliding while the next one arrives.
  for (const p of sweep()) {
    for (const [i, s] of lineStates(p, COUNT).entries()) {
      assert.ok(
        Math.abs(s.y) <= 110.0001,
        `sentence ${i + 1} travels to ${s.y.toFixed(1)}% at progress ${p.toFixed(3)}`,
      );
      assert.ok(
        s.opacity >= 0 && s.opacity <= 1,
        `sentence ${i + 1} has opacity ${s.opacity} at progress ${p.toFixed(3)}`,
      );
    }
  }
});

test("progress outside the section is clamped, not extrapolated", () => {
  // The scroll handler computes progress from a live rect, so it is handed
  // values below 0 and above 1 on every page the section is not pinned on.
  assert.deepEqual(lineStates(-3, COUNT), lineStates(0, COUNT));
  assert.deepEqual(lineStates(4, COUNT), lineStates(1, COUNT));
});
