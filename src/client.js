/**
 * Browser half of dsh-liangpv-time.
 *
 * The pill is intentionally DOM-only rather than a slot occupant: the Windows
 * caption is a native titlebar overlay, not a React region. Fixed positioning
 * keeps it in the caption while the app frame scrolls or changes panels.
 */

var PILL_ID = "dsh-liangpv-time";
var STYLE_ID = "dsh-liangpv-time-style";

var CSS = [
  "#dsh-liangpv-time {",
  "  position: fixed;",
  "  top: calc(min(var(--dsh-windows-titlebar-height, 40px), 32px) / 2 - 11px);",
  "  right: 141px;",
  "  z-index: 1300;",
  "  box-sizing: border-box;",
  "  display: inline-flex;",
  "  align-items: center;",
  "  gap: 6px;",
  "  height: 22px;",
  "  padding: 0 10px;",
  "  margin: 0;",
  "  border: 1px solid rgba(255, 255, 255, 0.16);",
  "  border-radius: 999px;",
  "  background: rgba(15, 17, 21, 0.84);",
  "  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.22);",
  "  color: #ffd60a;",
  '  font-family: "Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif;',
  "  font-size: 12px;",
  "  font-weight: 500;",
  "  line-height: 1;",
  "  letter-spacing: 0.02em;",
  "  white-space: nowrap;",
  "  pointer-events: none;",
  "  user-select: none;",
  "  -webkit-app-region: no-drag;",
  "}",
  '#dsh-liangpv-time[data-state="feng"] { color: #ffd60a; }',
  '#dsh-liangpv-time[data-state="gu"] { color: #55ff55; }',
  "#dsh-liangpv-time .dsh-liangpv-time__dot {",
  "  width: 4px;",
  "  height: 4px;",
  "  border-radius: 50%;",
  "  background: currentColor;",
  "  flex: none;",
  "}",
  "#dsh-liangpv-time .dsh-liangpv-time__label {",
  "  display: block;",
  "}",
].join("\n");

function ensureStyle() {
  var existing = document.getElementById(STYLE_ID);
  if (existing !== null) {
    // A survivor from an earlier module generation keeps the new rules in sync;
    // returning early would pin the page to outdated geometry after a rebuild.
    if (existing.textContent !== CSS) existing.textContent = CSS;
    return existing;
  }
  var style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
  return style;
}

/**
 * Create and mount the pill, returning its disposer.
 * @returns {() => void}
 */
function mount() {
  // An earlier generation may have left its node behind when the entry was
  // replaced without running its disposer; remove it before re-mounting.
  var stale = document.getElementById(PILL_ID);
  if (stale !== null) stale.remove();

  var styleElement = ensureStyle();

  var pill = document.createElement("div");
  pill.id = PILL_ID;
  pill.setAttribute("role", "status");
  pill.setAttribute("aria-live", "polite");

  var dot = document.createElement("span");
  dot.className = "dsh-liangpv-time__dot";
  dot.setAttribute("aria-hidden", "true");

  var label = document.createElement("span");
  label.className = "dsh-liangpv-time__label";

  pill.appendChild(dot);
  pill.appendChild(label);
  document.body.appendChild(pill);

  var timer = 0;

  function paint(state) {
    if (pill.getAttribute("data-state") === state.key) return;
    pill.setAttribute("data-state", state.key);
    pill.style.color = state.color;
    label.textContent = state.label;
    pill.setAttribute("aria-label", state.label);
    pill.title =
      state.key === "feng"
        ? "北京时间工作日 9:00–12:00、14:00–18:00"
        : "北京时间休息时段";
  }

  function update() {
    var now = new Date();
    paint(stateFor(beijingParts(now)));
    window.clearTimeout(timer);
    timer = window.setTimeout(update, nextChangeDelayMs(now));
  }

  function wake() {
    if (!document.hidden) update();
  }

  document.addEventListener("visibilitychange", wake);
  window.addEventListener("focus", wake);
  window.addEventListener("pageshow", wake);
  update();

  return function dispose() {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("focus", wake);
    window.removeEventListener("pageshow", wake);
    pill.remove();
    if (document.getElementById(PILL_ID) === null && styleElement.parentNode !== null) {
      styleElement.remove();
    }
  };
}

/**
 * Cordis browser plugin body.
 * @returns {() => void} disposer for the pill and its timer
 */
function apply() {
  var disposed = false;
  var dispose = null;

  function start() {
    if (disposed) return;
    dispose = mount();
  }

  if (document.body !== null) {
    start();
  } else {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  }

  return function () {
    disposed = true;
    document.removeEventListener("DOMContentLoaded", start);
    if (dispose !== null) dispose();
  };
}
