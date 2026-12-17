# Stats page

Date: 11 Nov 2026. Branch: `feat/stats-page`.

## Goal

Replace the "Coming Soon" placeholder at `/stats` with the season's statistics.
The data is arranged like the reference the owner picked
(https://www.jauhreteg.com/stats), in our own look. Arrange like them, do not
copy their styling.

What the reference does, top to bottom:

1. Title, then a **Season** picker and a **View** switch (Players / Teams).
2. A row of **summary tiles** (one count per division).
3. A toolbar: **Filters**, **Columns**, **Stats Legend**, "Showing 1–25 of 233",
   and a page-size picker (25 / 50 / 100).
4. One wide **sortable table** with grouped column headings (for example
   "Points breakdown"), a name cell with a second line under it, then many
   numeric columns.
5. Numbered **pagination**.

## Data

No database and no API route. A season is one static file,
`src/data/stats/<year>.json`, typed by `src/lib/stats/types.ts` (the contract;
both already exist on this branch and are generated elsewhere, so do not edit
the JSON by hand and do not change the type shapes).

The file holds facts only: each rider's runs with their results, each team
ride's total, and the placings. Everything else is worked out in
`src/lib/stats/compute.ts`, which must be pure and unit-tested.

- Points: carry 4, strike 2, miss 0. An `unknown` run counts as ridden, scores
  0, and is left out of both percentages.
- A team ride with `points: null` counts as a ride and is left out of the
  full houses. It may carry an optional `status` (only with `points: null`;
  the loader rejects it otherwise): `scratched` = the ride was struck out and
  scored nothing (the team set off before it was called, or left a rider
  behind and rode on); `out` = the team was put out and no total was
  announced. No status = the total was simply not recorded.
- Locations are "District, State" (no country). The State filter offers only
  real states or provinces: a location with one part has no state, and a
  trailing country is dropped and never listed.
- Teams were placed on each round's result, not on a running total, so the
  teams view has no total, average or best column (owner, 11 Nov 2026).

### Round names

The full name is what the legend, the Reached column, the Reached filter and
screen readers use (`SINGLE_STAGE_LABELS` / `TEAM_STAGE_LABELS` in
`compute.ts`); a column heading may use the short form.

| Stage | Full name | Heading |
|---|---|---|
| `qualification` | Qualification | Qual |
| `aarhi1` | Aarhi round 1 | Aarhi 1 |
| `aarhi2` | Aarhi round 2 | Aarhi 2 |
| `third` | 3rd place ride-off (singles; decides 3rd) | 3rd place |
| `final` | Final (singles; decides 1st and 2nd) | Final |
| `round1` | Round 1 | Round 1 |
| `round2` | Round 2 | Round 2 |
| `third` | 3rd place ride-off | 3rd place |
| `final1` | Final | Final |
| `final2` | Final tie-break (the final finished level, so both teams rode again) | Tie-break |

Changed 18 Nov 2026: the singles "Placing ride" was one stage for both
deciding rides, so 2nd place (12 points, missed in the Final) sat above 3rd
(14 points, carried in the ride-off) with the same label and a spectator could
not tell why. They are now two stages named as the team ones are, a line above
the table says places are won in the last ride and not on total points
(`PLACES_DECIDED`), and the key (`legend.ts`) is back on the page as a closed
"Key" section above the table.
- Only 2026 exists. `src/lib/stats/seasons.ts` lists the seasons that have a
  file (newest first) and loads one, so adding a year later is adding a file
  and one line.

### Rider numbers

| Column | Meaning |
|---|---|
| Runs | runs ridden, unknown ones included |
| C / S / M | carries, strikes, misses |
| Qual, Aarhi 1, Aarhi 2, 3rd place, Final | points in that stage; blank if the rider did not ride it; a dash if they rode it and no result is known |
| Pts | 4 × C + 2 × S |
| Pts/Run | Pts ÷ runs with a known result, 2 decimals |
| Carry % | C ÷ runs with a known result |
| Hit % | (C + S) ÷ runs with a known result |
| Reached | the last stage the rider rode |
| Place | 1st, 2nd, 3rd where set |

Rank (the default order): placed riders first (1, 2, 3); then by the furthest
stage reached; then total points; then name. Riders who went out in the same
stage on the same total share a rank number (4, 4, 4, 7), so the three who
lost the 2026 3rd place ride-off on 10 points are all 4th.

### Team numbers

| Column | Meaning |
|---|---|
| Round 1, Round 2, 3rd place, Final, Tie-break | the ride's total out of 16; blank if not ridden; "Scratched" or "Out" (small, quiet; the full meaning in a title and for screen readers: "Scratched: this ride did not count" / "Out: no total was announced"); a dash if ridden and not recorded with no status |
| Reached | the last stage the team rode |
| Place | 1st, 2nd, 3rd where set |

Rank: placed teams first; then furthest stage; then points in that stage; then
name. There is no total-points tie-break (there was no running total), so
teams level on points in their last round share a rank number.

The Reached filter for teams reads "3rd place ride-off or the Final" for that
step, because the ride-off and the Final were ridden side by side. The Reached
filter has no option for the first round (everyone rode it, so it is the same
as "Any round") or for the tie-break (the same teams as the Final).

## Page

Server component `src/app/stats/page.tsx` keeps the existing `PageHeader` and
metadata (update the description: it is no longer "coming soon"), loads the
season, and renders one client component that owns the interaction.

1. **Season and view.** Season pills (only 2026 today, still rendered) and a
   Riders / Teams switch. Both live in the query string (`?season=2026&view=teams`)
   so a link opens the same view; everything else is local state.
2. **Provisional strip** when `season.provisional`: one calm line saying the
   results are still being checked.
3. **Summary tiles**, four plain counts per view.
   Riders: Riders, Runs ridden, Pegs carried ("4 points each"), Through
   qualification ("Went on to the Aarhi rounds"). Teams: Teams, Rides,
   Through Round 1 ("Went on to Round 2"), Full houses ("16 out of 16").
   The Best ride tile was removed (third pass): with any full house it is
   always 16, so it repeated Full houses.
4. **Toolbar.** A search box (rider, horse or place; team or rider name in the
   team view); **Filters** (riders: Reached, State; teams: Reached); **Columns**
   (switch column groups on and off); **Stats legend**; "Showing 1–25 of N
   riders"; page size 25 / 50 / 100.

   The **legend** teaches the event to a first-time visitor, laid out like the
   reference: short titled sections, each a list of a term and one plain line,
   a header with a Close button, scrolling inside itself when tall, brought
   into view on open. The words live in `src/lib/stats/legend.ts`. Sections,
   in order, with only what applies to the view: "How points work" (carry 4,
   strike 2, miss 0); riders: "How a rider goes through" (Qualification,
   Aarhi round 1, Aarhi round 2, Placing ride); teams: "How a team goes
   through" (a ride out of 16, full house, Round 1, Round 2, Final); "Reading
   the table" (every column heading of the view, then what a dash, a blank
   and, for teams, "Scratched" and "Out" mean). No em dashes; no group named.
5. **Table.** A real `<table>` with a caption, two header rows (group, then
   column), `scope` on headers, sortable columns (click toggles descending /
   ascending, `aria-sort` set, a visible indicator), numbers right-aligned in
   tabular figures. The name cell has the horse (riders) or the four riders
   (teams) on a second, quieter line.
6. **Pagination.** Previous, numbered pages, Next. Changing search, filters,
   sort or page size goes back to page 1.
7. **Notes.** `season.notes` under the table, then "Last updated <date>".
8. **Footnote** under the table for the marks on that page only: the dash,
   and for teams "Scratched" and "Out".
9. **Empty states.** No rows after filtering: say so and offer "Clear filters".

### Phones

- The page itself must never scroll sideways at 375px (PR 78 fixed this for
  standings; do not bring it back).
- The table sits in its own horizontally scrollable region with the rank and
  name columns sticky on the left, and a visible hint that it scrolls.
- A phone (820px and under) gets one short table that fits the screen: rank,
  name (medal under it for 1st, 2nd and 3rd, then horse and place) and each
  round's points under short headings (Qual, A1, A2, 3rd, Final; teams R1,
  R2, 3rd, Final, T-B). No switch. Tapping a row slides up that rider's or
  team's card: name, horse and place or the team's riders, the medal, round
  reached and points, every round across, each run in words, and the run
  counts. Nothing scrolls sideways (owner, 19 Nov 2026).
- The Rates columns (Pts/Run, Carry %, Hit %) were removed on 19 Nov 2026
  (owner: not needed).
- Popovers (Filters, Columns, Legend) must be usable by touch and keyboard and
  close on Escape and on outside click.

## Rules that are not negotiable

- **Do not name any club, organisation, sponsor or organiser in any copy you
  write.** Team names come from the data file only. Do not add headings,
  examples or alt text that name a group.
- Do not touch the navbar, `src/lib/site.ts`, `/live`, or any scoring code.
  The Stats tab already exists.
- No new dependencies.
- Keep it simple to read: plain words, no jargon in the interface.

## Files

Owned by this work: `src/app/stats/**`, `src/components/stats/**`,
`src/lib/stats/**` (not `types.ts`'s shapes), and the `test` list in
`package.json`.

## Checks

`npx tsc --noEmit`, `npm run lint`, `npm test` (new test files added to the
`test` script), `npm run build`. Tests to write: `compute.test.mts` (points,
rates with unknown runs, rank order and shared ranks, team totals with a null
ride, sorting helpers) and a page test in the style of the other page tests
that pins the things above that must not regress (no "Coming Soon", the season
file loads, both views present).
