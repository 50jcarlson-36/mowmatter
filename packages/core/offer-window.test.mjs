import { test } from "node:test";
import assert from "node:assert/strict";
import {
  offerWindow,
  remaining,
  formatRemaining,
  serverOffset,
} from "./offer-window.mjs";

const at = (s) => new Date(s).toISOString();

test("AI recommendation closes halfway to the visit (owner's example)", () => {
  const w = offerWindow({
    kind: "ai_recommendation",
    offeredAt: "2026-12-14T15:00:00Z",
    arrivalAt: "2026-12-17T15:00:00Z",
  });
  assert.equal(w.rule, "halfway");
  assert.equal(at(w.deadlineAt), "2026-12-16T03:00:00.000Z");
});

test("stops-away offer uses halfway only with a live route estimate", () => {
  const live = offerWindow({
    kind: "approaching_offer",
    offeredAt: "2026-12-17T14:00:00Z",
    arrivalAt: "2026-12-17T15:00:00Z",
    liveEstimate: true,
  });
  assert.equal(at(live.deadlineAt), "2026-12-17T14:30:00.000Z");
  const fallback = offerWindow({
    kind: "approaching_offer",
    offeredAt: "2026-12-17T14:00:00Z",
    arrivalAt: "2026-12-17T15:00:00Z",
  });
  assert.equal(fallback.rule, "fallback");
  assert.equal(at(fallback.deadlineAt), "2026-12-17T14:15:00.000Z");
});

test("on-site proposals use the company's response minutes", () => {
  assert.equal(
    at(
      offerWindow({
        kind: "onsite_proposal",
        offeredAt: "2026-12-17T14:00:00Z",
      }).deadlineAt,
    ),
    "2026-12-17T14:20:00.000Z",
  );
  assert.equal(
    at(
      offerWindow({
        kind: "onsite_proposal",
        offeredAt: "2026-12-17T14:00:00Z",
        settings: { onsite_response_minutes: 45 },
      }).deadlineAt,
    ),
    "2026-12-17T14:45:00.000Z",
  );
});

test("a window shorter than the minimum is not offered", () => {
  assert.throws(
    () =>
      offerWindow({
        kind: "approaching_offer",
        offeredAt: "2026-12-17T14:00:00Z",
        arrivalAt: "2026-12-17T14:15:00Z",
        liveEstimate: true,
      }),
    /too short/,
  );
  assert.throws(
    () => offerWindow({ kind: "ai_recommendation", offeredAt: Date.now() }),
    /Arrival estimate required/,
  );
  assert.throws(
    () => offerWindow({ kind: "quote", offeredAt: Date.now() }),
    /Unknown offer kind/,
  );
});

test("countdown follows the server clock and never goes negative", () => {
  const offset = serverOffset(
    "2026-12-17T14:00:30Z",
    Date.parse("2026-12-17T14:00:00Z"),
  );
  assert.equal(offset, 30_000);
  assert.equal(
    remaining(
      "2026-12-17T14:10:00Z",
      offset,
      Date.parse("2026-12-17T14:00:00Z"),
    ),
    570_000,
  );
  assert.equal(
    remaining("2026-12-17T13:00:00Z", 0, Date.parse("2026-12-17T14:00:00Z")),
    0,
  );
  assert.equal(formatRemaining(0), "Closed");
  assert.equal(formatRemaining(45_000), "45 s");
  assert.equal(formatRemaining(28 * 60_000), "28 min");
  assert.equal(formatRemaining((14 * 60 + 22) * 60_000), "14 h 22 m");
  assert.equal(formatRemaining(28 * 3_600_000), "1 d 4 h");
});
