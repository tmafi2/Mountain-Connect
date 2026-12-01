"use client";

import { useLayoutEffect, useRef } from "react";
import { Scrim } from "./Beats";

/**
 * The argument, delivered as a succession of lines through ONE slot that
 * stays put on screen.
 *
 * This replaces three separate half-screen `Statement` sections. In those,
 * each sentence travelled up the page with the scroll and the next one
 * arrived from below — so the reader's eye had to follow the words. Here the
 * section is several screens tall, the stage inside it is `position: sticky`,
 * and the sentences swap over inside a clipped box that never moves. The
 * words change; the place they are read does not.
 *
 * ⚠️ MEASURED OFF cesca-and-co.vercel.app, not guessed at. Its statement
 * section is the same shape — `section.statement` 4768px tall holding a
 * `position: sticky` stage one viewport high, and three `p.statement__line`
 * elements sharing a single `overflow: clip` mask, all three reporting the
 * same `getBoundingClientRect().top`. Sampling the three lines at 23 scroll
 * positions through the section gave this, where each cell is
 * `opacity@translateY(px)` and `·` means `visibility: hidden`:
 *
 *     p=0.09   1.00@0      ·0.00@155   ·0.00@155
 *     p=0.14   0.76@-38    ·0.00@155   ·0.00@155
 *     p=0.18   ·0.00@-155   0.35@101   ·0.00@155
 *     p=0.23   ·0.00@-155   0.99@1     ·0.00@155
 *     p=0.36   ·0.00@-155   0.97@-5    ·0.00@155
 *     p=0.45   ·0.00@-155  ·0.00@-155   0.92@12
 *     p=0.50   ·0.00@-155  ·0.00@-155   1.00@0
 *
 * Three things fall out of that and all three are reproduced below. The
 * values track the scroll CONTINUOUSLY — 0.76@-38 and 0.35@101 are
 * in-between states, so it is scrubbed against scroll position, not a
 * timeline fired once on entry. The travel is ±155px against a 141px line,
 * i.e. **±110%**, in and out of a mask exactly one slot tall. And the last
 * line arrives and then simply holds for the rest of the section — the
 * sequence rests before it lets go.
 *
 * ⚠️ THE TEXT IS SERVER-RENDERED PLAIN, COMPLETE AND VISIBLE, which is the
 * same rule `SplitLines` follows and for the same reason. What the server
 * emits is three ordinary paragraphs stacked down the page; the stacking,
 * the pinning and the hiding are all applied afterwards, in a layout effect.
 * If the JavaScript never runs — no JS, an old browser, a crawler that does
 * not execute it — all three sentences are there and readable, and the page
 * loses an animation rather than two thirds of its argument. Nothing here may
 * ever start from `opacity: 0` in the server output.
 *
 * ⚠️ IT UNDOES ITSELF IF THE TRACK DOES NOT TAKE. The effect sets the
 * section's height in `svh` and then CHECKS that the section actually came
 * out taller than the stage. Without that check, a browser that ignored the
 * unit would leave a section exactly one stage high, no scrub distance at
 * all, progress pinned at 0 — and lines two and three sitting at
 * `visibility: hidden` forever. The failure mode of a broken animation has
 * to be the plain text, never a blank screen.
 */

/**
 * How many viewport-heights the whole section occupies, and what share of a
 * line's turn is spent arriving and leaving.
 *
 * ⚠️ THESE TWO ARE ONE DECISION, because what a reader feels is the distance
 * in SCREENS, not the fractions. cesca scrubs over 3851px of a 917px
 * viewport and spends about 250px of it on each changeover — a quarter of a
 * screen to swap a line, and roughly half a screen holding it. At 340svh the
 * scrub here is 2.4 screens, so 0.3 of a beat lands on the same quarter
 * screen. Shortening the track without raising these makes the lines snap.
 */
const TRACK_SVH = 300;
/** How far a line sits outside the slot, as a % of the slot's own height. */
const TRAVEL = 110;
const ENTER = 0.3;
const EXIT = 0.3;
/**
 * Opacity runs AHEAD of position on the way in — the line is already legible
 * while it is still rising, rather than popping on once it has landed.
 */
const FADE_LEAD = 1.5;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
/** The quartic ease measured off dala and reused here. See SplitLines. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
const easeIn = (t: number) => Math.pow(t, 4);

export interface LineState {
  /** translateY, as a percentage of the slot's height. */
  y: number;
  opacity: number;
}

/**
 * Where every line sits at a given scroll progress through the section.
 *
 * Exported for `statement-sequence.test.ts`: this is the whole behaviour of
 * the component and it is pure arithmetic, so it can be checked without a
 * browser.
 */
export function lineStates(progress: number, count: number): LineState[] {
  const p = clamp01(progress);
  const beat = 1 / count;

  return Array.from({ length: count }, (_, i) => {
    // Where this line is within its own beat: < 0 before, > 1 after.
    const local = (p - i * beat) / beat;

    // ⚠️ The first line is ALREADY in place when the section starts, and the
    // last one never leaves. Anything else means the reader scrolls into an
    // empty stage, or out of one.
    const arriving = i === 0 ? 1 : clamp01(local / ENTER);
    const leaving =
      i === count - 1 ? 0 : clamp01((local - (1 - EXIT)) / EXIT);

    const y = (1 - easeOut(arriving)) * TRAVEL - easeIn(leaving) * TRAVEL;
    const opacity = Math.min(
      easeOut(clamp01(arriving * FADE_LEAD)),
      1 - easeIn(leaving),
    );

    return { y, opacity };
  });
}

export default function StatementSequence({
  lines,
  className = "",
}: {
  lines: string[];
  className?: string;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const maskRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const mask = maskRef.current;
    if (!section || !stage || !mask) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const slots = Array.from(mask.children) as HTMLElement[];
    if (slots.length < 2) return;

    // ── Build the stage ────────────────────────────────────────────────
    // Every one of these is the difference between three paragraphs down the
    // page and one slot that stays still, so they are set together and
    // undone together.
    section.style.height = `${TRACK_SVH}svh`;
    stage.style.position = "sticky";
    stage.style.top = "0px";
    stage.style.height = "100svh";
    // ⚠️ `clip`, not `hidden`: `overflow: hidden` on an element makes it a
    // scroll container, and a sticky element inside its own scroll container
    // has nothing left to stick to.
    stage.style.overflow = "clip";
    mask.style.overflow = "clip";
    mask.style.display = "grid";
    for (const slot of slots) {
      // All three in the same grid cell, so the mask is as tall as the
      // tallest sentence and every line occupies the whole of it. That is
      // what makes a travel of 110% enough to clear the slot whichever
      // sentence it is.
      slot.style.gridArea = "1 / 1";
      slot.style.willChange = "transform, opacity";
    }

    const undo = () => {
      section.style.height = "";
      stage.style.position = "";
      stage.style.top = "";
      stage.style.height = "";
      stage.style.overflow = "";
      mask.style.overflow = "";
      mask.style.display = "";
      for (const slot of slots) {
        slot.style.gridArea = "";
        slot.style.willChange = "";
        slot.style.transform = "";
        slot.style.opacity = "";
        slot.style.visibility = "";
      }
    };

    // ⚠️ THE GUARD. If the track did not actually come out taller than the
    // stage there is no scroll to scrub against, progress would sit at 0 for
    // ever and two of the three sentences would never be shown. Put it all
    // back and let them stack.
    if (section.offsetHeight < stage.offsetHeight * 1.5) {
      undo();
      return;
    }

    // ── Drive it from the scroll position ──────────────────────────────
    let frame = 0;

    const apply = (progress: number) => {
      const states = lineStates(progress, slots.length);
      states.forEach((state, i) => {
        const slot = slots[i];
        slot.style.transform = `translateY(${state.y.toFixed(2)}%)`;
        slot.style.opacity = state.opacity.toFixed(3);
        // Matches what cesca does, and it matters: a line that has travelled
        // its 110% can still peek into the slot by a pixel or two at some
        // viewport sizes. Fully faded means fully gone.
        slot.style.visibility = state.opacity < 0.002 ? "hidden" : "visible";
      });
    };

    const update = () => {
      frame = 0;
      const scrub = section.offsetHeight - stage.offsetHeight;
      if (scrub <= 0) return;
      apply(-section.getBoundingClientRect().top / scrub);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      undo();
    };
  }, [lines.length]);

  return (
    <section ref={sectionRef} className="relative">
      <div ref={stageRef} className="relative flex items-center py-24">
        <Scrim shape="band" />
        <div className="relative mx-auto w-full max-w-3xl px-6">
          <div ref={maskRef}>
            {lines.map((line) => (
              <div key={line} className="grid place-items-center py-10">
                <p
                  className={`text-center text-[28px] font-normal leading-[1.2] tracking-tight text-white md:text-[44px] ${className}`}
                >
                  {line}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
