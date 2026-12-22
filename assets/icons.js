import { jsxRuntime as f } from "./vendor-react.js";

/**
 * Unified 1.75px-stroke Lucide-grade vector icon registry.
 * Replaces 100% of legacy OS/system emojis across all views, chips, and modals.
 */
const ICON_PATHS = {
  play: (sw) => [
    f.jsx("polygon", { points: "6 4 20 12 6 20 6 4", fill: "currentColor", stroke: "currentColor", strokeWidth: sw, strokeLinejoin: "round" }, "p1")
  ],
  pause: (sw) => [
    f.jsx("rect", { x: "6", y: "4", width: "4", height: "16", rx: "1", fill: "currentColor" }, "r1"),
    f.jsx("rect", { x: "14", y: "4", width: "4", height: "16", rx: "1", fill: "currentColor" }, "r2")
  ],
  square: () => [
    f.jsx("rect", { x: "5", y: "5", width: "14", height: "14", rx: "2", fill: "currentColor" }, "s1")
  ],
  sun: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "4", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41", strokeWidth: sw }, "r")
  ],
  moon: (sw) => [
    f.jsx("path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z", strokeWidth: sw }, "m")
  ],
  globe: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "10", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20", strokeWidth: sw }, "p")
  ],
  externalLink: (sw) => [
    f.jsx("path", { d: "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6", strokeWidth: sw }, "e")
  ],
  helpCircle: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "10", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01", strokeWidth: sw }, "q")
  ],
  moreHorizontal: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "1.25", fill: "currentColor", strokeWidth: sw }, "c1"),
    f.jsx("circle", { cx: "19", cy: "12", r: "1.25", fill: "currentColor", strokeWidth: sw }, "c2"),
    f.jsx("circle", { cx: "5", cy: "12", r: "1.25", fill: "currentColor", strokeWidth: sw }, "c3")
  ],
  film: (sw) => [
    f.jsx("rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", strokeWidth: sw }, "r"),
    f.jsx("path", { d: "M7 3v18M17 3v18M3 7.5h4M17 7.5h4M3 12h18M3 16.5h4M17 16.5h4", strokeWidth: sw }, "p")
  ],
  image: (sw) => [
    f.jsx("rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", ry: "2", strokeWidth: sw }, "r"),
    f.jsx("circle", { cx: "9", cy: "9", r: "2", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21", strokeWidth: sw }, "p")
  ],
  layers: (sw) => [
    f.jsx("path", { d: "m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z", strokeWidth: sw }, "p1"),
    f.jsx("path", { d: "m22 12.5-8.97 4.08a2 2 0 0 1-1.66 0L2 12.5", strokeWidth: sw }, "p2"),
    f.jsx("path", { d: "m22 17.5-8.97 4.08a2 2 0 0 1-1.66 0L2 17.5", strokeWidth: sw }, "p3")
  ],
  userPlus: (sw) => [
    f.jsx("path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", strokeWidth: sw }, "p1"),
    f.jsx("circle", { cx: "9", cy: "7", r: "4", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "M19 8v6M22 11h-6", strokeWidth: sw }, "p2")
  ],
  bot: (sw) => [
    f.jsx("path", { d: "M12 8V4H8", strokeWidth: sw }, "p1"),
    f.jsx("rect", { width: "16", height: "12", x: "4", y: "8", rx: "2", strokeWidth: sw }, "r"),
    f.jsx("path", { d: "M2 14h2M20 14h2M15 13v2M9 13v2", strokeWidth: sw }, "p2")
  ],
  sparkles: (sw) => [
    f.jsx("path", { d: "m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z", strokeWidth: sw }, "s1"),
    f.jsx("path", { d: "M5 3v4M3 5h4M19 17v4M17 19h4", strokeWidth: sw }, "s2")
  ],
  zap: (sw) => [
    f.jsx("path", { d: "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z", strokeWidth: sw }, "z")
  ],
  timer: (sw) => [
    f.jsx("line", { x1: "10", x2: "14", y1: "2", y2: "2", strokeWidth: sw }, "l"),
    f.jsx("line", { x1: "12", x2: "15", y1: "14", y2: "11", strokeWidth: sw }, "h"),
    f.jsx("circle", { cx: "12", cy: "14", r: "8", strokeWidth: sw }, "c")
  ],
  clock: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "10", strokeWidth: sw }, "c"),
    f.jsx("polyline", { points: "12 6 12 12 16 14", strokeWidth: sw }, "p")
  ],
  loader: (sw) => [
    f.jsx("path", { d: "M21 12a9 9 0 1 1-6.219-8.56", strokeWidth: sw }, "l")
  ],
  checkCircle: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "10", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "m9 12 2 2 4-4", strokeWidth: sw }, "p")
  ],
  check: (sw) => [
    f.jsx("path", { d: "M20 6 9 17l-5-5", strokeWidth: sw }, "c")
  ],
  alertTriangle: (sw) => [
    f.jsx("path", { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z", strokeWidth: sw }, "t"),
    f.jsx("path", { d: "M12 9v4M12 17h.01", strokeWidth: sw }, "l")
  ],
  alertOctagon: (sw) => [
    f.jsx("polygon", { points: "7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2", strokeWidth: sw }, "o"),
    f.jsx("line", { x1: "12", x2: "12", y1: "8", y2: "12", strokeWidth: sw }, "l1"),
    f.jsx("line", { x1: "12", x2: "12.01", y1: "16", y2: "16", strokeWidth: sw }, "l2")
  ],
  shieldAlert: (sw) => [
    f.jsx("path", { d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z", strokeWidth: sw }, "s"),
    f.jsx("path", { d: "M12 8v4M12 16h.01", strokeWidth: sw }, "a")
  ],
  shieldCheck: (sw) => [
    f.jsx("path", { d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z", strokeWidth: sw }, "s"),
    f.jsx("path", { d: "m9 12 2 2 4-4", strokeWidth: sw }, "c")
  ],
  crosshair: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "10", strokeWidth: sw }, "c"),
    f.jsx("line", { x1: "22", x2: "18", y1: "12", y2: "12", strokeWidth: sw }, "l1"),
    f.jsx("line", { x1: "6", x2: "2", y1: "12", y2: "12", strokeWidth: sw }, "l2"),
    f.jsx("line", { x1: "12", x2: "12", y1: "6", y2: "2", strokeWidth: sw }, "l3"),
    f.jsx("line", { x1: "12", x2: "12", y1: "22", y2: "18", strokeWidth: sw }, "l4")
  ],
  info: (sw) => [
    f.jsx("circle", { cx: "12", cy: "12", r: "10", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "M12 16v-4M12 8h.01", strokeWidth: sw }, "i")
  ],
  upload: (sw) => [
    f.jsx("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", strokeWidth: sw }, "b"),
    f.jsx("polyline", { points: "17 8 12 3 7 8", strokeWidth: sw }, "a"),
    f.jsx("line", { x1: "12", x2: "12", y1: "3", y2: "15", strokeWidth: sw }, "l")
  ],
  download: (sw) => [
    f.jsx("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", strokeWidth: sw }, "b"),
    f.jsx("polyline", { points: "7 10 12 15 17 10", strokeWidth: sw }, "a"),
    f.jsx("line", { x1: "12", x2: "12", y1: "15", y2: "3", strokeWidth: sw }, "l")
  ],
  fileText: (sw) => [
    f.jsx("path", { d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", strokeWidth: sw }, "f"),
    f.jsx("path", { d: "M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8", strokeWidth: sw }, "l")
  ],
  table: (sw) => [
    f.jsx("rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", strokeWidth: sw }, "r"),
    f.jsx("path", { d: "M3 9h18M3 15h18M9 3v18M15 3v18", strokeWidth: sw }, "g")
  ],
  folder: (sw) => [
    f.jsx("path", { d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z", strokeWidth: sw }, "f")
  ],
  refreshCw: (sw) => [
    f.jsx("path", { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", strokeWidth: sw }, "p1"),
    f.jsx("path", { d: "M21 3v5h-5", strokeWidth: sw }, "p2"),
    f.jsx("path", { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", strokeWidth: sw }, "p3"),
    f.jsx("path", { d: "M8 16H3v5", strokeWidth: sw }, "p4")
  ],
  database: (sw) => [
    f.jsx("ellipse", { cx: "12", cy: "5", rx: "9", ry: "3", strokeWidth: sw }, "e"),
    f.jsx("path", { d: "M3 5V19A9 3 0 0 0 21 19V5M3 12A9 3 0 0 0 21 12", strokeWidth: sw }, "p")
  ],
  sliders: (sw) => [
    f.jsx("line", { x1: "4", x2: "20", y1: "6", y2: "6", strokeWidth: sw }, "l1"),
    f.jsx("line", { x1: "4", x2: "20", y1: "12", y2: "12", strokeWidth: sw }, "l2"),
    f.jsx("line", { x1: "4", x2: "20", y1: "18", y2: "18", strokeWidth: sw }, "l3"),
    f.jsx("circle", { cx: "9", cy: "6", r: "2", fill: "var(--surface-2-card)", strokeWidth: sw }, "c1"),
    f.jsx("circle", { cx: "15", cy: "12", r: "2", fill: "var(--surface-2-card)", strokeWidth: sw }, "c2"),
    f.jsx("circle", { cx: "10", cy: "18", r: "2", fill: "var(--surface-2-card)", strokeWidth: sw }, "c3")
  ],
  terminal: (sw) => [
    f.jsx("polyline", { points: "4 17 10 11 4 5", strokeWidth: sw }, "p"),
    f.jsx("line", { x1: "12", x2: "20", y1: "19", y2: "19", strokeWidth: sw }, "l")
  ],
  listOrdered: (sw) => [
    f.jsx("line", { x1: "10", x2: "21", y1: "6", y2: "6", strokeWidth: sw }, "l1"),
    f.jsx("line", { x1: "10", x2: "21", y1: "12", y2: "12", strokeWidth: sw }, "l2"),
    f.jsx("line", { x1: "10", x2: "21", y1: "18", y2: "18", strokeWidth: sw }, "l3"),
    f.jsx("path", { d: "M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1", strokeWidth: sw }, "n")
  ],
  code: (sw) => [
    f.jsx("polyline", { points: "16 18 22 12 16 6", strokeWidth: sw }, "r"),
    f.jsx("polyline", { points: "8 6 2 12 8 18", strokeWidth: sw }, "l")
  ],
  chevronDown: (sw) => [
    f.jsx("path", { d: "m6 9 6 6 6-6", strokeWidth: sw }, "c")
  ],
  plus: (sw) => [
    f.jsx("path", { d: "M5 12h14M12 5v14", strokeWidth: sw }, "p")
  ],
  minus: (sw) => [
    f.jsx("path", { d: "M5 12h14", strokeWidth: sw }, "m")
  ],
  x: (sw) => [
    f.jsx("path", { d: "M18 6 6 18M6 6l12 12", strokeWidth: sw }, "x")
  ],
  trash: (sw) => [
    f.jsx("path", { d: "M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2", strokeWidth: sw }, "t")
  ],
  copy: (sw) => [
    f.jsx("rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2", strokeWidth: sw }, "r"),
    f.jsx("path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2", strokeWidth: sw }, "p")
  ],
  search: (sw) => [
    f.jsx("circle", { cx: "11", cy: "11", r: "8", strokeWidth: sw }, "c"),
    f.jsx("path", { d: "m21 21-4.3-4.3", strokeWidth: sw }, "l")
  ],
  coins: (sw) => [
    f.jsx("circle", { cx: "8", cy: "8", r: "6", strokeWidth: sw }, "c1"),
    f.jsx("path", { d: "M18.09 10.37A6 6 0 1 1 10.34 18", strokeWidth: sw }, "c2"),
    f.jsx("path", { d: "M7 6h1v4", strokeWidth: sw }, "n")
  ],
  bookmark: (sw) => [
    f.jsx("path", { d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z", strokeWidth: sw }, "b")
  ],
  wand: (sw) => [
    f.jsx("path", { d: "M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h.01M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5", strokeWidth: sw }, "w")
  ],
  arrowUp: (sw) => [
    f.jsx("path", { d: "m18 15-6-6-6 6", strokeWidth: sw }, "u")
  ],
  arrowDown: (sw) => [
    f.jsx("path", { d: "m6 9 6 6 6-6", strokeWidth: sw }, "d")
  ],
  chevronLeft: (sw) => [
    f.jsx("path", { d: "m15 18-6-6 6-6", strokeWidth: sw }, "l")
  ],
  chevronRight: (sw) => [
    f.jsx("path", { d: "m9 18 6-6-6-6", strokeWidth: sw }, "r")
  ],
  history: (sw) => [
    f.jsx("path", { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", strokeWidth: sw }, "a"),
    f.jsx("path", { d: "M3 3v5h5M12 7v5l4 2", strokeWidth: sw }, "b")
  ],
  hash: (sw) => [
    f.jsx("line", { x1: "4", x2: "20", y1: "9", y2: "9", strokeWidth: sw }, "l1"),
    f.jsx("line", { x1: "4", x2: "20", y1: "15", y2: "15", strokeWidth: sw }, "l2"),
    f.jsx("line", { x1: "10", x2: "8", y1: "3", y2: "21", strokeWidth: sw }, "l3"),
    f.jsx("line", { x1: "16", x2: "14", y1: "3", y2: "21", strokeWidth: sw }, "l4")
  ],
  edit: (sw) => [
    f.jsx("path", { d: "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z", strokeWidth: sw }, "e")
  ],
  undo: (sw) => [
    f.jsx("path", { d: "M3 7v6h6", strokeWidth: sw }, "p1"),
    f.jsx("path", { d: "M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13", strokeWidth: sw }, "p2")
  ]
};

export function UiIcon({
  name,
  size = 15,
  strokeWidth = 1.75,
  spin = false,
  directional = false,
  className = "",
  style
}) {
  const render = ICON_PATHS[name] || ICON_PATHS.info;
  const cls = [
    "veo-icon",
    spin ? "veo-icon-spin" : "",
    directional ? "veo-icon-dir" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return f.jsx("svg", {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    focusable: "false",
    className: cls,
    style,
    children: render(strokeWidth)
  });
}
