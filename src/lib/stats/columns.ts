/* The Stats table's columns: their headings, groups, how each sorts and what
   each cell shows. Pure, so the page test and compute.test.mts can check them.

   A cell is one of:
   - blank: the rider or team did not ride that stage;
   - dash: ridden, but no result is known (with the reason, read aloud);
   - status: a team ride with no total because it was scratched or the team
     was put out ("Scratched" / "Out", with the full meaning read aloud);
   - a value. */

import {
  SINGLE_STAGE_LABELS,
  TEAM_STAGE_LABELS,
  formatStanding,
  type RiderRow,
  type SortDirection,
  type SortValue,
  type StageCell,
  type TeamRow,
} from "./compute.ts";
import {
  SINGLE_STAGES,
  TEAM_STAGES,
  type SingleStage,
  type StatRideStatus,
  type TeamStage,
} from "./types.ts";

export type Cell =
  | { kind: "blank"; reason: string }
  | { kind: "dash"; reason: string }
  | { kind: "status"; text: string; reason: string }
  | { kind: "value"; text: string };

/* What a team ride's status shows: a short word, and its full meaning for
   the tooltip and screen readers. */
export const RIDE_STATUS_TEXT: Record<StatRideStatus, { text: string; meaning: string }> = {
  scratched: { text: "Scratched", meaning: "this ride did not count" },
  out: { text: "Out", meaning: "no total was announced" },
};

const statusCell = (status: StatRideStatus): Cell => {
  const { text, meaning } = RIDE_STATUS_TEXT[status];
  return { kind: "status", text, reason: `${text}: ${meaning}` };
};

export interface ColumnGroup {
  id: string;
  label: string;
}

export interface StatColumn<T> {
  id: string;
  /* Short heading. */
  label: string;
  /* Full name, for screen readers and the tooltip, when it differs. */
  title?: string;
  group: string;
  numeric: boolean;
  /* The direction of the first click on the heading. */
  firstDirection: SortDirection;
  sortValue: (row: T) => SortValue;
  cell: (row: T) => Cell;
}

const value = (text: string | number): Cell => ({ kind: "value", text: String(text) });

const NOT_RIDDEN: Cell = { kind: "blank", reason: "did not ride" };

const stageCell = (cell: StageCell, missing: string): Cell =>
  cell === undefined ? NOT_RIDDEN : cell === null ? { kind: "dash", reason: missing } : value(cell);

/* A medal for the podium, otherwise the shared rank ("Tied 4th"). */
const placeCell = (row: Parameters<typeof formatStanding>[0]): Cell => {
  const text = formatStanding(row);
  return text === null ? NOT_RIDDEN : value(text);
};

/* ---------- riders ---------- */

export const RIDER_GROUPS: readonly ColumnGroup[] = [
  { id: "runs", label: "Runs" },
  { id: "rounds", label: "Points by round" },
  { id: "totals", label: "Total" },
  { id: "result", label: "Result" },
];

/* Short headings where the full round name is too wide for the table. The
   full name is still what a screen reader hears (the column title). */
const SHORT_SINGLE: Record<SingleStage, string> = {
  qualification: "Qual",
  aarhi1: "Aarhi 1",
  aarhi2: "Aarhi 2",
  third: "3rd place",
  final: "Final",
};

const SHORT_TEAM: Record<TeamStage, string> = {
  round1: "Round 1",
  round2: "Round 2",
  third: "3rd place",
  final1: "Final",
  final2: "Tie-break",
};

const NO_KNOWN_RUN = "no run with a known result";

export const RIDER_COLUMNS: readonly StatColumn<RiderRow>[] = [
  {
    id: "runs",
    label: "Runs",
    title: "Runs ridden",
    group: "runs",
    numeric: true,
    firstDirection: "descending",
    sortValue: (row) => row.runs,
    cell: (row) => value(row.runs),
  },
  {
    id: "carries",
    label: "C",
    title: "Carries",
    group: "runs",
    numeric: true,
    firstDirection: "descending",
    sortValue: (row) => row.carries,
    cell: (row) => value(row.carries),
  },
  {
    id: "strikes",
    label: "S",
    title: "Strikes",
    group: "runs",
    numeric: true,
    firstDirection: "descending",
    sortValue: (row) => row.strikes,
    cell: (row) => value(row.strikes),
  },
  {
    id: "misses",
    label: "M",
    title: "Misses",
    group: "runs",
    numeric: true,
    firstDirection: "descending",
    sortValue: (row) => row.misses,
    cell: (row) => value(row.misses),
  },
  ...SINGLE_STAGES.map(
    (stage): StatColumn<RiderRow> => ({
      id: `stage-${stage}`,
      label: SHORT_SINGLE[stage],
      title: `Points in ${SINGLE_STAGE_LABELS[stage]}`,
      group: "rounds",
      numeric: true,
      firstDirection: "descending",
      sortValue: (row) => row.stages[stage],
      cell: (row) => stageCell(row.stages[stage], "ridden, result not recorded"),
    })
  ),
  {
    id: "points",
    label: "Pts",
    title: "Points",
    group: "totals",
    numeric: true,
    firstDirection: "descending",
    // A rider whose every run went unrecorded shows a dash, not a zero.
    sortValue: (row) => (row.known > 0 || row.runs === 0 ? row.points : null),
    cell: (row) =>
      row.known > 0 || row.runs === 0 ? value(row.points) : { kind: "dash", reason: NO_KNOWN_RUN },
  },
  {
    id: "reached",
    label: "Reached",
    title: "Furthest round reached",
    group: "result",
    numeric: false,
    firstDirection: "descending",
    sortValue: (row) => (row.reachedIndex >= 0 ? row.reachedIndex : null),
    cell: (row) => (row.reached ? value(SINGLE_STAGE_LABELS[row.reached]) : NOT_RIDDEN),
  },
  {
    id: "place",
    label: "Place",
    group: "result",
    numeric: true,
    firstDirection: "ascending",
    sortValue: (row) => (row.reachedIndex >= 0 ? row.rank : null),
    cell: (row) => placeCell(row),
  },
];

/* ---------- teams ---------- */

export const TEAM_GROUPS: readonly ColumnGroup[] = [
  { id: "rounds", label: "Points by round" },
  { id: "result", label: "Result" },
];

export const TEAM_COLUMNS: readonly StatColumn<TeamRow>[] = [
  ...TEAM_STAGES.map(
    (stage): StatColumn<TeamRow> => ({
      id: `stage-${stage}`,
      label: SHORT_TEAM[stage],
      title: `Points in ${TEAM_STAGE_LABELS[stage]}, out of 16`,
      group: "rounds",
      numeric: true,
      firstDirection: "descending",
      sortValue: (row) => row.stages[stage],
      cell: (row) => {
        const status = row.statuses[stage];
        return status
          ? statusCell(status)
          : stageCell(row.stages[stage], "ridden, total not recorded");
      },
    })
  ),
  {
    id: "reached",
    label: "Reached",
    title: "Furthest round reached",
    group: "result",
    numeric: false,
    firstDirection: "descending",
    sortValue: (row) => (row.reachedIndex >= 0 ? row.reachedIndex : null),
    cell: (row) => (row.reached ? value(TEAM_STAGE_LABELS[row.reached]) : NOT_RIDDEN),
  },
  {
    id: "place",
    label: "Place",
    group: "result",
    numeric: true,
    firstDirection: "ascending",
    sortValue: (row) => (row.reachedIndex >= 0 ? row.rank : null),
    cell: (row) => placeCell(row),
  },
];
