import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../src/time.js", import.meta.url), "utf8");
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: "src/time.js" });

const {
  HOLIDAYS,
  beijingParts,
  hasHolidayData,
  isActive,
  isHoliday,
  nextChangeDelayMs,
  stateFor,
} = sandbox;

/** @param {string} iso */
function partsAt(iso) {
  const parts = beijingParts(new Date(iso));
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/** @param {string} iso */
function stateAt(iso) {
  const state = stateFor(partsAt(iso));
  return { key: state.key, label: state.label, color: state.color };
}

// A 08:59:59.999 Beijing on Tuesday 2026-11-17.
assert.deepEqual(partsAt("2026-11-17T00:59:59.999Z"), {
  year: 2026,
  month: 11,
  day: 17,
  hour: 8,
  minute: 59,
  second: 59,
});
assert.equal(stateAt("2026-11-17T00:59:59.999Z").key, "gu");

// Work-window edges: both ends are half-open.
assert.equal(stateAt("2026-11-17T01:00:00.000Z").key, "feng"); // 09:00
assert.equal(stateAt("2026-11-17T03:59:59.999Z").key, "feng"); // 11:59:59.999
assert.equal(stateAt("2026-11-17T04:00:00.000Z").key, "gu"); // 12:00
assert.equal(stateAt("2026-11-17T05:59:59.999Z").key, "gu"); // 13:59:59.999
assert.equal(stateAt("2026-11-17T06:00:00.000Z").key, "feng"); // 14:00
assert.equal(stateAt("2026-11-17T09:59:59.999Z").key, "feng"); // 17:59:59.999
assert.equal(stateAt("2026-11-17T10:00:00.000Z").key, "gu"); // 18:00
assert.equal(stateAt("2026-11-17T15:59:59.999Z").key, "gu"); // 23:59:59.999

assert.deepEqual(stateAt("2026-11-17T01:00:00.000Z"), {
  key: "feng",
  label: "梁文峰时间",
  color: "#ffd60a",
});
assert.deepEqual(stateAt("2026-11-17T04:00:00.000Z"), {
  key: "gu",
  label: "梁文谷时间",
  color: "#55ff55",
});

// Weekends are idle all day, including a 10:00 slot.
assert.equal(stateAt("2026-11-21T02:00:00.000Z").key, "gu"); // Saturday
assert.equal(stateAt("2026-11-22T02:00:00.000Z").key, "gu"); // Sunday
assert.equal(stateAt("2026-11-23T02:00:00.000Z").key, "feng"); // Monday

// Statutory holidays across both notices, including weekdays.
assert.equal(stateAt("2026-02-15T02:00:00.000Z").key, "gu"); // Spring Festival first day (Sunday)
assert.equal(stateAt("2026-02-23T02:00:00.000Z").key, "gu"); // Spring Festival last day (Monday)
assert.equal(stateAt("2026-02-24T02:00:00.000Z").key, "feng"); // first workday after
assert.equal(stateAt("2026-10-01T02:00:00.000Z").key, "gu"); // National Day (Thursday)
assert.equal(stateAt("2026-10-08T02:00:00.000Z").key, "feng"); // first workday after
assert.equal(stateAt("2027-06-09T02:00:00.000Z").key, "gu"); // Dragon Boat (Wednesday)
assert.equal(stateAt("2027-06-10T02:00:00.000Z").key, "feng"); // next day
assert.equal(stateAt("2027-10-07T02:00:00.000Z").key, "gu"); // National Day last day
assert.equal(stateAt("2027-10-08T02:00:00.000Z").key, "feng"); // next day

// Range endpoints are exact and the expanded set matches the two notices.
assert.equal(isHoliday(partsAt("2026-02-14T02:00:00.000Z")), false);
assert.equal(isHoliday(partsAt("2026-02-15T02:00:00.000Z")), true);
assert.equal(isHoliday(partsAt("2026-02-23T02:00:00.000Z")), true);
assert.equal(isHoliday(partsAt("2026-02-24T02:00:00.000Z")), false);
assert.equal(HOLIDAYS.size, 33 + 29);
assert.equal(hasHolidayData(2026), true);
assert.equal(hasHolidayData(2027), true);
assert.equal(hasHolidayData(2028), false);

// The alarm lands on the next boundary, never on an interval poll.
assert.equal(nextChangeDelayMs(new Date("2026-11-17T00:59:59.999Z")), 51); // -> 09:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T01:00:00.000Z")), 3 * 60 * 60 * 1000 + 50); // -> 12:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T03:59:59.999Z")), 51); // -> 12:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T04:00:00.000Z")), 2 * 60 * 60 * 1000 + 50); // -> 14:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T05:59:59.999Z")), 51); // -> 14:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T06:00:00.000Z")), 4 * 60 * 60 * 1000 + 50); // -> 18:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T09:59:59.999Z")), 51); // -> 18:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T10:00:00.000Z")), 6 * 60 * 60 * 1000 + 50); // -> 00:00
assert.equal(nextChangeDelayMs(new Date("2026-11-17T15:59:59.999Z")), 51); // -> 00:00
assert.equal(nextChangeDelayMs(new Date("2026-11-16T16:00:00.000Z")), 9 * 60 * 60 * 1000 + 50); // 00:00 -> 09:00
assert.equal(isActive(partsAt("2026-11-17T01:00:00.000Z")), true);
assert.equal(isActive(partsAt("2026-11-17T04:00:00.000Z")), false);

console.log("dsh-liangpv-time: all time-rule assertions passed");

// Guard the product contract: no polling, exact caption geometry, exact colors.
const clientSource = await readFile(new URL("../src/client.js", import.meta.url), "utf8");
assert.match(clientSource, /setTimeout/u);
assert.doesNotMatch(clientSource, /setInterval|requestAnimationFrame/u);
assert.match(clientSource, /right: 141px/u);
assert.doesNotMatch(clientSource, /right: 131px/u);
assert.match(clientSource, /z-index: 1300/u);
assert.match(clientSource, /min\(var\(--dsh-windows-titlebar-height, 40px\), 32px\) \/ 2 - 11px/u);
assert.match(clientSource, /height: 22px/u);
assert.match(clientSource, /width: 4px/u);
assert.match(clientSource, /#ffd60a/u);
assert.match(clientSource, /#55ff55/u);
console.log("dsh-liangpv-time: all bundle-contract assertions passed");
