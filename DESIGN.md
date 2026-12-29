---
name: Night Radio
description: A coral transistor radio on a window sill; tuning it moves a city from dusk to sunrise.
colors:
  coral: "#e4543f"
  coral-hi: "#f47c66"
  coral-lo: "#a72f2a"
  key-cream: "#ffe8c6"
  lamp: "#ffd79c"
  needle: "#d3122f"
  sill-wood: "#3a1526"
  ink: "#fff3ea"
  ink-soft: "#ead2cb"
  dark: "#2a0c1c"
  dusk-paper: "#2b1238"
  midnight-paper: "#17051c"
  rain-paper: "#071a26"
  first-light-paper: "#f3ecf2"
  sunrise-paper: "#ffe5ab"
typography:
  display:
    fontFamily: "Krona One, sans-serif"
    fontSize: "clamp(1.625rem, 4.6vw, 3.25rem)"
    fontWeight: 400
    lineHeight: 1.15
  title:
    fontFamily: "Krona One, sans-serif"
    fontSize: "clamp(1.375rem, 3.4vw, 2.375rem)"
    fontWeight: 400
    lineHeight: 1.15
  lead:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "clamp(1.1875rem, 2vw, 1.4375rem)"
    lineHeight: 1.5
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 650
rounded:
  paper: "4px"
  key: "5px"
components:
  key:
    backgroundColor: "#f6dcb8"
    textColor: "{colors.dark}"
    rounded: "{rounded.key}"
    padding: "0 20px"
    height: "46px"
  preset:
    backgroundColor: "#f3d8b4"
    textColor: "{colors.dark}"
    rounded: "{rounded.key}"
    height: "46px"
  preset-pressed:
    backgroundColor: "#4a0d19"
    textColor: "{colors.ink}"
  sheet:
    backgroundColor: "{colors.dusk-paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.paper}"
---

# Design System: Night Radio

## Overview

**Creative North Star: "Someone is still awake up there"**

One room, one window, one radio. The visitor turns the dial and the night moves on, from 8 pm to sunrise. The city is the background, the radio is the only object, and the words sit on plain dark paper so they are easy to read.

The mood is late-night synth: lonely but warm. It comes from light and colour. It never borrows an artist's face, logo or lyrics.

**Key Characteristics:**
- Coral belongs to the radio. Only small lit things borrow it: beat pads, the wrist device, selected text.
- The hour decides the colours, not the page.
- The radio looks and moves like an object: keys go down, the knob turns, the dial glows.
- Reading pages are calm. Each opens with the whole radio, which folds into a slim bar on the first scroll.

## Colors

Five skies, one radio.

### Primary
- **Coral** (#e4543f, lit edge #f47c66, shade #a72f2a): the radio's case, and the few small lit things named above.
- **Needle red** (#d3122f): the needle on the dial.

### Secondary
- **Lamp** (#ffd79c) and **key cream** (#ffe8c6): the dial's light, the keys and the current link.

### Neutral
- **Ink** (#fff3ea) on dark paper, **dark** (#2a0c1c) on cream.

### Station papers

| Station | Paper | Accent |
|---|---|---|
| About, 8 pm | #2b1238 | #ffb08c |
| Projects, midnight | #17051c | #ff8aa0 |
| Research, 3 am | #071a26 | #8fd3dc |
| Resume, 5 am | #f3ecf2, dark text | #6a3f74 |
| Contact, sunrise | #ffe5ab, dark text | #8a2c33 |
| 404, dead air | #17131c | #cfc4d6 |

On the tuning view the paper colour is mixed from the two nearest stations as the dial moves (`src/lib/scene/keys.ts`).

**The Hour Rule.** Before choosing a colour, ask what time it is.

## Typography

**Display:** Krona One, wide and calm, like lettering on a radio case. Headings, the name and the frequency only.
**Body:** Figtree. Everything you read or press.

- Body is 17px at 1.6 line height and stops at 31em, about 72 characters.
- Headings use sentence case and balanced line breaks. No uppercase labels.
- Names such as Qwen2.5-3B stay on one line: wrap the text in `Words.astro`.
- Both fonts ship with resized Arial fallbacks, so nothing jumps when they load.

## Layout

- The tuning view is fixed: card on the left at eye level, radio on the sill, header on top. On phones the card sits right above the radio. On a phone held sideways, card and radio stand side by side.
- Each station page has its own shape: a letter, two different chapters, three questions with a side column, a printed page, a morning.
- Main breakpoints: 480, 620, 760 and 860px wide, plus windows under 480px tall.
- Pages keep `scroll-padding` for the fixed header and radio, so focus is never hidden behind them.

## Elevation & Depth

Only physical things cast shadows.

- **Key:** `0 3px 0 #8a4a33, 0 7px 12px -4px #0008`. The hard edge is the side of the key. Pressing it moves the key down and the edge disappears.
- **Dial:** inset shadows, because it is set into the case.
- **Paper:** a soft shadow against the city. Nothing inside a sheet is raised.

## Shapes

Corners are 4 to 5px on paper and keys. The radio's case is rounder. Circles are for the knob, station dots, moon and sun.

## Components

- **Key** (`.key`): cream on dark pages, plum on light pages. At least 44px tall.
- **Preset**: five on the radio. The current one stays pressed in.
- **Dial**: a real range input, 86 to 108 in steps of 0.1. It snaps gently to stations.
- **Knob**: a second way to turn the dial. Hidden on narrow phones.
- **Sheet**: the paper a station is printed on.
- **Focus**: a 3px outline in cream, or dark on light pages.
- **Illustrations**: always labelled "Illustration, not real data."

**Motion.** The one big moment is opening a station: the page rises over the city while the radio stays put. Scrolling then folds the radio into a bar, piece by piece, and the top of the page opens it again. Easing is `cubic-bezier(0.16, 1, 0.3, 1)`. With reduced motion, everything jumps straight to the result.

## Do's and Don'ts

### Do:
- **Do** keep coral for the radio and small lit things.
- **Do** label every sample and illustration.
- **Do** check new text at 320px wide with the text size doubled.

### Don't:
- **Don't** add grids of matching rounded cards, purple gradients, emoji icons or tiny uppercase labels.
- **Don't** put text straight on the city. It needs paper behind it.
- **Don't** add a loop that keeps running when the tab is hidden.
- **Don't** use songs, photos, logos or lyrics from any artist.
