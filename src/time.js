/**
 * Pure Beijing-time rules for dsh-liangpv-time.
 *
 * This file is concatenated into the browser bundle by `scripts/build.mjs`;
 * it deliberately uses top-level `var`/function declarations so the test
 * harness can evaluate it in a VM without a module loader.
 *
 * State changes only at 00:00, 09:00, 12:00, 14:00 and 18:00 Beijing time.
 * 12:00 and 18:00 are already idle; 09:00 and 14:00 are already active.
 */

var BEIJING_TIME_ZONE = "Asia/Shanghai";

var MORNING_START_SECONDS = 9 * 60 * 60;
var NOON_START_SECONDS = 12 * 60 * 60;
var AFTERNOON_START_SECONDS = 14 * 60 * 60;
var EVENING_START_SECONDS = 18 * 60 * 60;

/**
 * Every instant at which the displayed state can flip. 00:00 changes the
 * calendar day (weekday/holiday), the other four are the work-window edges.
 */
var CHANGE_SECONDS = [
  0,
  MORNING_START_SECONDS,
  NOON_START_SECONDS,
  AFTERNOON_START_SECONDS,
  EVENING_START_SECONDS,
];

/**
 * Statutory holiday closures from the State Council notices:
 *
 * - 国办发明电〔2025〕7号 (2026): https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm
 *   元旦 1/1-1/3, 春节 2/15-2/23, 清明 4/4-4/6, 劳动节 5/1-5/5,
 *   端午 6/19-6/21, 中秋 9/25-9/27, 国庆 10/1-10/7.
 * - 国办发明电〔2026〕10号 (2027): https://www.gov.cn/zhengce/content/202611/content_7085101.htm
 *   元旦 1/1-1/3, 春节 2/5-2/13, 清明 4/3-4/5, 劳动节 5/1-5/5,
 *   端午 6/9, 中秋 9/15, 国庆 10/1-10/7.
 *
 * Weekend make-up workdays are intentionally absent: weekends stay idle all
 * day by the product rule, regardless of 调休.
 */
var HOLIDAY_RANGES = [
  ["2026-01-01", "2026-01-03"],
  ["2026-02-15", "2026-02-23"],
  ["2026-04-04", "2026-04-06"],
  ["2026-05-01", "2026-05-05"],
  ["2026-06-19", "2026-06-21"],
  ["2026-09-25", "2026-09-27"],
  ["2026-10-01", "2026-10-07"],
  ["2027-01-01", "2027-01-03"],
  ["2027-02-05", "2027-02-13"],
  ["2027-04-03", "2027-04-05"],
  ["2027-05-01", "2027-05-05"],
  ["2027-06-09", "2027-06-09"],
  ["2027-09-15", "2027-09-15"],
  ["2027-10-01", "2027-10-07"],
];

var HOLIDAY_YEARS = [2026, 2027];

var BEIJING_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: BEIJING_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/**
 * Expand inclusive `YYYY-MM-DD` ranges into a lookup set.
 * @param {Array<[string, string]>} ranges
 * @returns {Set<string>}
 */
function expandHolidayRanges(ranges) {
  var days = new Set();
  for (var index = 0; index < ranges.length; index += 1) {
    var cursor = new Date(ranges[index][0] + "T00:00:00.000Z");
    var last = new Date(ranges[index][1] + "T00:00:00.000Z");
    while (cursor.getTime() <= last.getTime()) {
      days.add(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return days;
}

var HOLIDAYS = expandHolidayRanges(HOLIDAY_RANGES);

/**
 * Read the Beijing calendar fields of an instant.
 * @param {Date} now
 * @returns {{year: number, month: number, day: number, hour: number, minute: number, second: number}}
 */
function beijingParts(now) {
  var fields = BEIJING_FORMATTER.formatToParts(now);
  var values = {};
  for (var index = 0; index < fields.length; index += 1) {
    if (fields[index].type !== "literal") values[fields[index].type] = fields[index].value;
  }
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

/**
 * @param {{year: number, month: number, day: number}} parts
 * @returns {string}
 */
function dateKey(parts) {
  return (
    String(parts.year).padStart(4, "0") +
    "-" +
    String(parts.month).padStart(2, "0") +
    "-" +
    String(parts.day).padStart(2, "0")
  );
}

/**
 * 0 = Sunday … 6 = Saturday, computed from the Beijing calendar date.
 * @param {{year: number, month: number, day: number}} parts
 * @returns {number}
 */
function weekdayOf(parts) {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

/**
 * @param {{year: number, month: number, day: number}} parts
 * @returns {boolean}
 */
function isWeekend(parts) {
  var weekday = weekdayOf(parts);
  return weekday === 0 || weekday === 6;
}

/**
 * @param {{year: number, month: number, day: number}} parts
 * @returns {boolean}
 */
function isHoliday(parts) {
  return HOLIDAYS.has(dateKey(parts));
}

/**
 * @param {number} year
 * @returns {boolean}
 */
function hasHolidayData(year) {
  return HOLIDAY_YEARS.indexOf(year) !== -1;
}

/**
 * A weekday that is not a statutory holiday. Weekend make-up workdays remain
 * weekends here by the product rule.
 * @param {{year: number, month: number, day: number}} parts
 * @returns {boolean}
 */
function isWorkday(parts) {
  return !isWeekend(parts) && !isHoliday(parts);
}

/**
 * @param {{hour: number, minute: number}} parts
 * @returns {number}
 */
function minuteOfDay(parts) {
  return parts.hour * 60 + parts.minute;
}

/**
 * [09:00, 12:00) or [14:00, 18:00) on a workday.
 * @param {{year: number, month: number, day: number, hour: number, minute: number}} parts
 * @returns {boolean}
 */
function isActive(parts) {
  if (!isWorkday(parts)) return false;
  var minute = minuteOfDay(parts);
  return (minute >= 540 && minute < 720) || (minute >= 840 && minute < 1080);
}

/**
 * @param {{year: number, month: number, day: number, hour: number, minute: number}} parts
 * @returns {{key: "feng" | "gu", label: string, color: string}}
 */
function stateFor(parts) {
  if (isActive(parts)) {
    return { key: "feng", label: "梁文峰时间", color: "#ffd60a" };
  }
  return { key: "gu", label: "梁文谷时间", color: "#55ff55" };
}

/**
 * Milliseconds until the next 00:00/09:00/12:00/14:00/18:00 boundary.
 * The extra 50ms makes the callback observe the new side of the boundary
 * even when the host clock and timer rounding disagree by a few milliseconds.
 * @param {Date} now
 * @returns {number}
 */
function nextChangeDelayMs(now) {
  var parts = beijingParts(now);
  var seconds = parts.hour * 3600 + parts.minute * 60 + parts.second;
  var target = 24 * 3600;
  for (var index = 0; index < CHANGE_SECONDS.length; index += 1) {
    if (CHANGE_SECONDS[index] > seconds) {
      target = CHANGE_SECONDS[index];
      break;
    }
  }
  var delay = (target - seconds) * 1000 - now.getMilliseconds() + 50;
  return delay > 50 ? delay : 50;
}
