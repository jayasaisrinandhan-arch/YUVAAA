import test from "node:test";
import assert from "node:assert/strict";
import { buildPlan, tripError } from "../src/lib/planner.js";
import { passwordError } from "../src/lib/validation.js";
const t = { start: "2027-01-01", end: "2027-01-05", travelers: 3, budget: 40000, stay: 2000, food: 600, transport: 1500, tickets: 200, places: ["A", "B"] };
test("budget and days", () => { const p = buildPlan(t); assert.equal(p.itinerary.length, 5); assert.equal(p.total, 16000 + 9000 + 7500 + 3000); assert.equal(p.itinerary[4].date, "2027-01-05"); });
test("places that do not fit are reported", () => assert.deepEqual(buildPlan({ ...t, end: t.start }).unplaced, ["B"]));
test("invalid input", () => { assert.ok(tripError({ ...t, end: "2026-01-01" })); assert.ok(tripError({ ...t, places: [] })); assert.ok(tripError({ ...t, travelers: 0 })); assert.equal(tripError(t), ""); });
test("confirm password", () => { assert.equal(passwordError("abcd1234", "abcd1235"), "Passwords do not match."); assert.equal(passwordError("abcd1234", "abcd1234"), ""); });
