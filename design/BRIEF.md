# Phase 0 — Design brief for Claude Design

Owner: Ryan (with Nicole). Tool: Claude Design (claude.ai/design). Output lands in this folder.

## What to produce

1. A **design system** for the paper:
   - Masthead treatment (name, ornaments, dateline strip, price/edition line)
   - Type pairing: display face for headlines, text face for body, a sans for captions/bylines/ads (self-hostable fonts only, e.g. Google Fonts)
   - Column grid: 5- and 6-column variants for an 11×17 in tabloid page, gutter width, rule weights
   - Ink and paper colors (near-black on warm newsprint), one optional spot color
   - Ad frames (display ad, classified column, sponsor strip)
   - Extras styling: weather box, horoscope column, schedule table, menu card, crossword grid
   - Era/look: pick one (1920s broadsheet, 1950s small-town weekly, 1970s tabloid, modern) and commit
2. **Five page mockups** as HTML/CSS at true size (11×17 in, 0.125 in bleed):
   - Front page (masthead, lead story with hero photo, two secondary stories, one ad)
   - Features spread (two facing pages: three human-interest pieces, pull quote, photos)
   - Ads & classifieds page
   - Extras page (weather, horoscope, schedule of events, menu, letters)
   - Crossword / back page (grid, clues, answer key stub)

## Fill in before you start

- Masthead name candidates: (e.g. "The Lawyer-Nicole Gazette", "The Wedding Tribune") →
- Era / look →
- Tone (deadpan small-town paper, tabloid sensational, dignified broadsheet) →
- Wedding date, venue, town →
- Spot color, if any →

## Export

- Put the exported HTML/CSS in `design/system/` and `design/mockups/<page-name>/`.
- Export the design-system skill to `.claude/skills/gazette-design/SKILL.md` (same pattern as the Mission Control design-system export).
- List the fonts used and their Google Fonts URLs in `design/FONTS.md`.

The code phases port these into React templates (`src/domain/templates/`) and theme tokens (`src/domain/theme.ts`). Nothing in the app blocks on this until Phase 2, task "Templates".
