// Timed add-on offer windows, shared by the apps and the API.
// Mirrors public.mow_offer_window in supabase/migrations/20261218150000_properties_and_timed_offers.sql;
// api/commerce/timed-offers-database.test.mjs checks that both give the same answers.
// The database is the authority: these helpers are for display and for building requests.

export const DEFAULT_OFFER_SETTINGS = Object.freeze({
  addon_owner_review: "every_addon",
  property_invoicing: "per_property",
  offer_window_fraction: 0.5,
  offer_min_window_minutes: 10,
  approach_offer_fallback_minutes: 15,
  onsite_response_minutes: 20,
});

const MINUTE = 60_000;
const fail = (message) => Object.assign(new Error(message), { status: 422 });

/**
 * @param {{kind: "ai_recommendation"|"approaching_offer"|"onsite_proposal", offeredAt: Date|string|number,
 *   arrivalAt?: Date|string|number|null, liveEstimate?: boolean, settings?: Partial<typeof DEFAULT_OFFER_SETTINGS>}} input
 * @returns {{deadlineAt: Date, rule: "halfway"|"fallback"|"onsite"}}
 */
export function offerWindow({
  kind,
  offeredAt,
  arrivalAt = null,
  liveEstimate = false,
  settings = {},
}) {
  const s = { ...DEFAULT_OFFER_SETTINGS, ...settings };
  const offered = new Date(offeredAt).getTime();
  if (!Number.isFinite(offered)) throw fail("Invalid offer time");
  if (kind === "onsite_proposal")
    return {
      deadlineAt: new Date(offered + s.onsite_response_minutes * MINUTE),
      rule: "onsite",
    };
  if (kind === "approaching_offer" && !liveEstimate)
    return {
      deadlineAt: new Date(
        offered + s.approach_offer_fallback_minutes * MINUTE,
      ),
      rule: "fallback",
    };
  if (kind !== "ai_recommendation" && kind !== "approaching_offer")
    throw fail("Unknown offer kind");
  if (arrivalAt == null) throw fail("Arrival estimate required");
  const arrival = new Date(arrivalAt).getTime();
  if (!Number.isFinite(arrival)) throw fail("Invalid arrival estimate");
  const deadline =
    offered + (arrival - offered) * Number(s.offer_window_fraction);
  if (deadline - offered < s.offer_min_window_minutes * MINUTE)
    throw fail("Offer window too short");
  return { deadlineAt: new Date(deadline), rule: "halfway" };
}

/** Milliseconds the server clock is ahead of this device, from a response's Date header. */
export function serverOffset(serverDate, receivedAt = Date.now()) {
  const server = new Date(serverDate).getTime();
  return Number.isFinite(server) ? server - receivedAt : 0;
}

/** Time left on an offer, by the server's clock. Never negative. */
export function remaining(deadlineAt, offsetMs = 0, now = Date.now()) {
  return Math.max(0, new Date(deadlineAt).getTime() - (now + offsetMs));
}

/** "1 d 4 h", "14 h 22 m", "28 min", "45 s", or "Closed". */
export function formatRemaining(ms) {
  if (ms <= 0) return "Closed";
  const totalMinutes = Math.floor(ms / MINUTE);
  if (totalMinutes < 1) return `${Math.ceil(ms / 1000)} s`;
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) return `${hours} h ${totalMinutes % 60} m`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}
