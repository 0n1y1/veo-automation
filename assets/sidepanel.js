import { React, ReactDefault, jsxRuntime as f, ReactDOMClient } from "./vendor-react.js";
import { readWorkbook, xlsxUtils } from "./vendor-xlsx.js";
import { LANGUAGES, TRANSLATIONS, interpolate } from "./i18n.js";
import { UiIcon } from "./icons.js";
import {
  VIDEO_MODES,
  CHARACTER_MODES,
  IMAGE_INPUT_MODES,
  DISABLED_MODES,
  VIDEO_MODELS,
  ULTRA_ONLY_MODELS,
  IMAGE_MODELS,
  THINKING_MODEL,
  MODEL_SUNSET_TAG,
  VIDEO_RATIOS,
  IMAGE_RATIOS,
  OMNI_11_DURATIONS,
  OMNI_12_MIN,
  OMNI_12_MAX,
  DRAFT_STORAGE_KEY,
  DRAFT_IMAGES_KEY,
  PRESETS_STORAGE_KEY,
  FOLDER_TOKEN_CHIPS,
  STUDIO_PALETTES,
  BUILTIN_PRESETS,
  STYLE_QUICK_CHIPS,
  SELECTOR_DESCRIPTIONS,
  SELECTOR_GROUPS,
  isOmniModel,
  normalizeOmniDuration,
  expandFolderTemplate,
  remapIndexMapOnDelete,
  remapIndexMapOnSwap,
  stripLeadingListMarker,
  parsePrompts,
  composeFinalPrompt,
  resolveAssetPairing,
  countDrawerOverrides,
  estimateBatchSeconds,
  formatDurationCompact,
  formatClockMMSS,
  validatePreFlight,
  ObjectUrlRegistry,
  useChromeStorage,
  useAutomationEngine
} from "./engine.js";

/* ==========================================================================
   FILE DOWNLOAD HELPER & SELF-HEALING ROOT ERROR BOUNDARY (GEN 4)
   ========================================================================== */

function triggerLocalDownload(content, filename, mimeType = "text/plain;charset=utf-8;") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export class StudioErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, copied: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  handleRescuePrompts = () => {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      chrome.storage.local.get(DRAFT_STORAGE_KEY, (res) => {
        const rawText = String(res?.[DRAFT_STORAGE_KEY]?.promptsText || "");
        navigator.clipboard?.writeText(rawText).then(() => {
          this.setState({ copied: true });
        });
      });
    }
  };
  handleSafeReset = () => {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      chrome.storage.local.remove([DRAFT_STORAGE_KEY, DRAFT_IMAGES_KEY], () => {
        this.setState({ hasError: false, copied: false });
        if (typeof window !== "undefined" && window.location?.reload) {
          window.location.reload();
        }
      });
    } else {
      this.setState({ hasError: false });
    }
  };
  render() {
    if (!this.state.hasError) return this.props.children;
    const t = TRANSLATIONS.en;
    return f.jsx("div", {
      className: "veo-shell",
      style: { padding: "16px", display: "flex", alignItems: "center", justifyContent: "center" },
      children: f.jsxs("div", {
        className: "veo-error-rescue",
        role: "alert",
        children: [
          f.jsxs("div", {
            style: { display: "flex", alignItems: "center", gap: "10px" },
            children: [
              f.jsx(UiIcon, { name: "shieldAlert", size: 20, style: { color: "var(--status-error-fg)" } }),
              f.jsx("strong", { style: { fontSize: "0.88rem" }, children: t.errorBoundaryTitle })
            ]
          }),
          f.jsx("p", {
            style: { fontSize: "0.75rem", color: "var(--ink-secondary)", lineHeight: 1.45 },
            children: t.errorBoundarySub
          }),
          f.jsxs("div", {
            style: { display: "flex", flexDirection: "column", gap: "8px" },
            children: [
              f.jsxs("button", {
                type: "button",
                className: "veo-btn-secondary",
                style: { height: "34px", width: "100%" },
                onClick: this.handleRescuePrompts,
                children: [
                  f.jsx(UiIcon, { name: this.state.copied ? "check" : "copy", size: 13 }),
                  this.state.copied ? "Copied Saved Prompts!" : t.copySavedPromptsBtn
                ]
              }),
              f.jsxs("button", {
                type: "button",
                className: "veo-btn-primary",
                style: { height: "36px", width: "100%" },
                onClick: this.handleSafeReset,
                children: [f.jsx(UiIcon, { name: "refreshCw", size: 13 }), t.safeResetReloadBtn]
              })
            ]
          })
        ]
      })
    });
  }
}

/* ==========================================================================
   CONTEXT PROVIDERS
   ========================================================================== */

function detectInitialLocale() {
  try {
    const nav = (navigator.language || "en").slice(0, 2).toLowerCase();
    return LANGUAGES.some((l) => l.code === nav) ? nav : "en";
  } catch {
    return "en";
  }
}

const LanguageContext = React.createContext(null);
function LanguageProvider({ children }) {
  const [lang, setLang] = useChromeStorage("language", detectInitialLocale());
  const t = TRANSLATIONS[lang] ?? TRANSLATIONS.en;
  const isRtl = ["ar", "ur", "fa"].includes(lang);

  React.useEffect(() => {
    document.documentElement.setAttribute("lang", lang);
    document.documentElement.setAttribute("dir", isRtl ? "rtl" : "ltr");
  }, [lang, isRtl]);

  const value = React.useMemo(
    () => ({ lang, setLang, t, itp: interpolate, isRtl }),
    [lang, setLang, t, isRtl]
  );
  return f.jsx(LanguageContext.Provider, { value, children });
}
function useLang() {
  return React.useContext(LanguageContext);
}

const ThemeContext = React.createContext({ theme: "dark", toggleTheme: () => {} });
function ThemeProvider({ children }) {
  const [theme, setTheme] = useChromeStorage("theme", "dark");
  const resolved = theme === "light" ? "light" : "dark";

  React.useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolved);
  }, [resolved]);

  const toggleTheme = React.useCallback(() => {
    setTheme(resolved === "dark" ? "light" : "dark");
  }, [resolved, setTheme]);

  return f.jsx(ThemeContext.Provider, { value: { theme: resolved, toggleTheme }, children });
}
function useTheme() {
  return React.useContext(ThemeContext);
}

const VALID_PALETTES = STUDIO_PALETTES.map((p) => p.id);
const PaletteContext = React.createContext({ palette: "amber", setPalette: () => {}, cyclePalette: () => {} });
function PaletteProvider({ children }) {
  const [palette, setPalette] = useChromeStorage("colorPalette", "amber");
  const resolved = VALID_PALETTES.includes(palette) ? palette : "amber";

  React.useEffect(() => {
    document.documentElement.setAttribute("data-palette", resolved);
  }, [resolved]);

  const cyclePalette = React.useCallback(() => {
    const idx = VALID_PALETTES.indexOf(resolved);
    const next = VALID_PALETTES[(idx + 1) % VALID_PALETTES.length];
    setPalette(next);
  }, [resolved, setPalette]);

  return f.jsx(PaletteContext.Provider, {
    value: { palette: resolved, setPalette, cyclePalette },
    children
  });
}
function usePalette() {
  return React.useContext(PaletteContext);
}

const DENSITY_STEPS = ["small", "medium", "max"];
const DensityContext = React.createContext(null);
function DensityProvider({ children }) {
  const [size, setSize] = useChromeStorage("panelSize", "medium");
  const validSize = DENSITY_STEPS.includes(size) ? size : "medium";

  React.useEffect(() => {
    document.documentElement.setAttribute("data-density", validSize);
  }, [validSize]);

  return f.jsx(DensityContext.Provider, {
    value: { size: validSize, setSize },
    children
  });
}
function useDensity() {
  return React.useContext(DensityContext);
}

function useToasts() {
  const [toasts, setToasts] = React.useState([]);
  const timersRef = React.useRef(new Map());

  const dismissToast = React.useCallback((id) => {
    const tm = timersRef.current.get(id);
    if (tm) {
      clearTimeout(tm);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = React.useCallback(
    ({ id, tone = "info", text, actionLabel, onAction, duration = 4500 }) => {
      const key = id || `toast-${Date.now()}`;
      setToasts((prev) => {
        const filtered = prev.filter((item) => item.id !== key);
        return [...filtered.slice(-1), { id: key, tone, text, actionLabel, onAction }];
      });
      const existing = timersRef.current.get(key);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => dismissToast(key), duration);
      timersRef.current.set(key, timer);
    },
    [dismissToast]
  );

  React.useEffect(() => {
    return () => {
      for (const tm of timersRef.current.values()) clearTimeout(tm);
      timersRef.current.clear();
    };
  }, []);

  return { toasts, pushToast, dismissToast };
}

function useModalFocusTrap(modalRef) {
  React.useEffect(() => {
    const previousFocus = document.activeElement;
    const el = modalRef.current;
    if (!el) return;

    const focusables = el.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusables.length > 0) focusables[0].focus();

    const onKeyDown = (e) => {
      if (e.key !== "Tab" || !focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    el.addEventListener("keydown", onKeyDown);
    return () => {
      el.removeEventListener("keydown", onKeyDown);
      if (previousFocus && typeof previousFocus.focus === "function") {
        try {
          previousFocus.focus();
        } catch {}
      }
    };
  }, [modalRef]);
}

function ToggleSwitch({ checked, onChange, label }) {
  return f.jsxs("label", {
    style: { display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer", userSelect: "none" },
    children: [
      f.jsx("button", {
        type: "button",
        role: "switch",
        "aria-checked": !!checked,
        onClick: () => onChange(!checked),
        className: "veo-switch",
        children: f.jsx("span", { className: "veo-switch-thumb" })
      }),
      label && f.jsx("span", { style: { fontSize: "0.75rem", fontWeight: 500 }, children: label })
    ]
  });
}

function ToastViewport({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return f.jsx("div", {
    className: "veo-toast-stack",
    role: "status",
    "aria-live": "polite",
    children: toasts.map((item) => {
      const iconName =
        item.tone === "success"
          ? "checkCircle"
          : item.tone === "error"
          ? "alertOctagon"
          : item.tone === "warn"
          ? "alertTriangle"
          : "info";
      return f.jsxs(
        "div",
        {
          className: "veo-toast",
          "data-tone": item.tone,
          children: [
            f.jsx(UiIcon, { name: iconName, size: 15 }),
            f.jsx("span", { style: { flex: 1, minWidth: 0 }, children: item.text }),
            item.actionLabel &&
              item.onAction &&
              f.jsx("button", {
                type: "button",
                className: "veo-toast-action",
                onClick: () => {
                  item.onAction();
                  onDismiss(item.id);
                },
                children: item.actionLabel
              }),
            f.jsx("button", {
              type: "button",
              onClick: () => onDismiss(item.id),
              "aria-label": "Dismiss",
              style: { color: "var(--ink-muted)", display: "flex" },
              children: f.jsx(UiIcon, { name: "x", size: 13 })
            })
          ]
        },
        item.id
      );
    })
  });
}

/* ==========================================================================
   HEADER, 3-STATE CONNECTION STRIP & WAI-ARIA ROVING-TABINDEX NAVBAR
   ========================================================================== */

function StudioHeader({
  status,
  isPaused,
  hasOverrides,
  onResetSettings,
  onOpenGuide,
  onClearCache,
  isClearingCache,
  onExportDiagnostics
}) {
  const { lang, setLang, t } = useLang();
  const { theme, toggleTheme } = useTheme();
  const { palette, setPalette, cyclePalette } = usePalette();
  const { size, setSize } = useDensity();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const menuRef = React.useRef(null);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const effectiveStatus = isPaused && status === "running" ? "paused" : status;
  const statusLabel = {
    idle: t.statusIdle,
    queued: t.statusQueued,
    running: t.statusRunning,
    paused: t.statusPaused,
    completed: t.statusDone,
    cancelled: t.statusCancelled,
    error: t.statusError
  }[effectiveStatus] || t.statusIdle;

  const manifestVersion =
    typeof chrome !== "undefined" && chrome.runtime?.getManifest
      ? chrome.runtime.getManifest().version
      : "2.4.0";

  const logoUrl =
    typeof chrome !== "undefined" && chrome.runtime?.getURL
      ? chrome.runtime.getURL("icons/icon48.png")
      : "../../icons/icon48.png";

  const openPopoutWindow = () => {
    if (typeof chrome !== "undefined" && chrome.windows?.create) {
      chrome.windows.create({
        url: chrome.runtime.getURL("src/sidepanel/index.html"),
        type: "popup",
        width: 960,
        height: 780
      });
    }
  };

  return f.jsxs("header", {
    className: "veo-header",
    children: [
      f.jsx("img", { src: logoUrl, alt: "Veo Automation", className: "veo-brand-logo" }),
      f.jsxs("div", {
        className: "veo-brand-meta",
        children: [
          f.jsxs("div", {
            className: "veo-brand-title-row",
            children: [
              f.jsx("span", { className: "veo-brand-title", children: "Veo Automation" }),
              f.jsxs("span", { className: "veo-brand-version ltr-island", children: ["v", manifestVersion] })
            ]
          })
        ]
      }),
      f.jsxs("div", {
        className: "veo-header-actions",
        children: [
          f.jsxs("span", {
            className: "veo-chip",
            "data-tone": effectiveStatus,
            children: [
              effectiveStatus === "running" && f.jsx(UiIcon, { name: "loader", size: 11, spin: true }),
              statusLabel
            ]
          }),
          f.jsx("select", {
            value: lang,
            onChange: (e) => setLang(e.target.value),
            "aria-label": t.languageLabel,
            title: t.languageLabel,
            className: "veo-select",
            style: {
              width: "54px",
              height: "var(--control-sm)",
              padding: "0 6px",
              fontSize: "0.69rem",
              fontWeight: 700,
              textAlign: "center",
              textTransform: "uppercase"
            },
            children: LANGUAGES.map((item) =>
              f.jsx("option", { value: item.code, children: `${item.code.toUpperCase()} · ${item.nativeName}` }, item.code)
            )
          }),
          f.jsx("button", {
            type: "button",
            className: "veo-icon-btn",
            onClick: cyclePalette,
            title: t.paletteSectionLabel,
            "aria-label": t.paletteSectionLabel,
            children: f.jsx(UiIcon, { name: "palette", size: 14, style: { color: "var(--accent-primary)" } })
          }),
          f.jsx("button", {
            type: "button",
            className: "veo-icon-btn",
            onClick: toggleTheme,
            title: theme === "dark" ? "Light Mode" : "Dark Mode",
            "aria-label": "Toggle theme",
            children: f.jsx(UiIcon, { name: theme === "dark" ? "sun" : "moon", size: 14 })
          }),
          f.jsx("button", {
            type: "button",
            className: "veo-icon-btn",
            onClick: onOpenGuide,
            title: t.guideTitle,
            "aria-label": t.guideTitle,
            children: f.jsx(UiIcon, { name: "helpCircle", size: 14 })
          }),
          f.jsxs("div", {
            className: "veo-popover-wrap",
            ref: menuRef,
            children: [
              f.jsx("button", {
                type: "button",
                className: "veo-icon-btn",
                "data-active": menuOpen,
                onClick: () => setMenuOpen((v) => !v),
                "aria-label": "Display & Tools",
                title: "Display & Tools",
                children: f.jsx(UiIcon, { name: "sliders", size: 14 })
              }),
              menuOpen &&
                f.jsxs("div", {
                  className: "veo-popover",
                  children: [
                    f.jsxs("div", {
                      style: { padding: "4px 8px", display: "flex", flexDirection: "column", gap: "5px" },
                      children: [
                        f.jsx("span", { className: "veo-section-kicker", children: t.paletteSectionLabel }),
                        f.jsx("div", {
                          className: "veo-swatch-grid",
                          children: STUDIO_PALETTES.map((pal) =>
                            f.jsxs(
                              "button",
                              {
                                type: "button",
                                className: "veo-swatch-btn",
                                "data-active": palette === pal.id,
                                onClick: () => setPalette(pal.id),
                                children: [
                                  f.jsx("span", {
                                    className: "veo-swatch-dot",
                                    style: { backgroundColor: pal.swatch }
                                  }),
                                  f.jsx("span", {
                                    style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
                                    children: t[pal.labelKey]
                                  })
                                ]
                              },
                              pal.id
                            )
                          )
                        }),
                        f.jsx("span", { className: "veo-section-kicker", style: { marginTop: "4px" }, children: "UI Scale" }),
                        f.jsx("div", {
                          className: "veo-segmented",
                          children: [
                            ["small", t.densityCompact],
                            ["medium", t.densityDefault],
                            ["max", t.densityComfort]
                          ].map(([val, lbl]) =>
                            f.jsx(
                              "button",
                              {
                                type: "button",
                                className: "veo-seg-item",
                                style: { height: "24px", fontSize: "0.7rem" },
                                "data-active": size === val,
                                onClick: () => setSize(val),
                                children: lbl
                              },
                              val
                            )
                          )
                        })
                      ]
                    }),
                    f.jsx("div", { className: "veo-menu-divider" }),
                    hasOverrides &&
                      f.jsxs("button", {
                        type: "button",
                        className: "veo-menu-item",
                        onClick: () => {
                          onResetSettings();
                          setMenuOpen(false);
                        },
                        children: [f.jsx(UiIcon, { name: "undo", size: 14 }), t.resetSettingsBtn]
                      }),
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-menu-item",
                      onClick: () => {
                        setMenuOpen(false);
                        openPopoutWindow();
                      },
                      children: [
                        f.jsx(UiIcon, { name: "externalLink", size: 14, directional: true }),
                        t.openInWindow
                      ]
                    }),
                    onExportDiagnostics &&
                      f.jsxs("button", {
                        type: "button",
                        className: "veo-menu-item",
                        onClick: () => {
                          onExportDiagnostics();
                          setMenuOpen(false);
                        },
                        children: [f.jsx(UiIcon, { name: "activity", size: 14 }), t.exportDiagBtn]
                      }),
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-menu-item",
                      disabled: isClearingCache,
                      onClick: () => {
                        onClearCache();
                        setMenuOpen(false);
                      },
                      title: t.clearCacheTooltip,
                      children: [
                        f.jsx(UiIcon, { name: "database", size: 14 }),
                        isClearingCache ? t.clearCachedBtn : `${t.clearCacheBtn} (Flow Tab)`
                      ]
                    }),
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-menu-item",
                      onClick: () => {
                        setMenuOpen(false);
                        if (typeof chrome !== "undefined" && chrome.tabs?.create) {
                          chrome.tabs.create({
                            url: "mailto:veosupport@devoveagency.com?subject=Bug%20Report%20-%20Veo%20Automation"
                          });
                        }
                      },
                      children: [
                        f.jsx(UiIcon, { name: "shieldAlert", size: 14 }),
                        t.reportBugBtn
                      ]
                    })
                  ]
                })
            ]
          })
        ]
      })
    ]
  });
}

function FlowConnectionBanner({ flowConn, armedAutoStart, onDisarm, isRunning, onConnect }) {
  const { t } = useLang();

  if (armedAutoStart) {
    const armedMsg = flowConn.subState === "hub" ? t.armedFlowHub : t.armedWaitingFlow;
    return f.jsxs("div", {
      className: "veo-conn-strip",
      "data-state": "background",
      role: "alert",
      children: [
        f.jsxs("div", {
          className: "veo-conn-indicator",
          children: [
            f.jsx(UiIcon, { name: "loader", size: 13, spin: true }),
            f.jsx("span", {
              style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
              children: armedMsg
            })
          ]
        }),
        f.jsx("button", {
          type: "button",
          className: "veo-btn-secondary",
          style: { height: "22px", fontSize: "0.68rem" },
          onClick: onDisarm,
          children: t.cancelArmedBtn
        })
      ]
    });
  }

  const midRunDropped = isRunning && flowConn.state === "offline";
  const onHub = flowConn.state !== "offline" && flowConn.subState === "hub";
  const visualState = midRunDropped
    ? "offline"
    : onHub || flowConn.state === "background"
    ? "background"
    : flowConn.state;

  const label = midRunDropped
    ? "Flow tab disconnected mid-run — reconnect to resume"
    : onHub
    ? t.connFlowHub
    : flowConn.state === "active"
    ? t.connReady
    : flowConn.state === "background"
    ? t.connBackground
    : t.connOffline;

  return f.jsxs("div", {
    className: "veo-conn-strip",
    "data-state": visualState,
    role: midRunDropped ? "alert" : "status",
    children: [
      f.jsxs("div", {
        className: "veo-conn-indicator",
        children: [
          f.jsx("span", { className: "veo-conn-dot" }),
          f.jsx("span", {
            style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
            children: label
          })
        ]
      }),
      flowConn.state !== "active" &&
        f.jsxs("button", {
          type: "button",
          className: "veo-conn-cta",
          onClick: onConnect,
          children: [
            flowConn.state === "background" ? t.connFocusTab : t.connOpenFlow,
            f.jsx(UiIcon, { name: "externalLink", size: 11, directional: true })
          ]
        })
    ]
  });
}

function StudioNavbar({ activeTab, onTabChange, queueCount, logCount, isProMode }) {
  const { t, isRtl } = useLang();
  const tabRefs = React.useRef([]);
  const allTabs = [
    { id: "run", label: t.tabControl, icon: "sliders" },
    { id: "queue", label: t.tabQueue, icon: "listOrdered", badge: queueCount },
    { id: "logs", label: t.tabLogs, icon: "terminal", badge: logCount },
    { id: "settings", label: t.tabSelectors, icon: "code", proOnly: true }
  ];
  const tabs = allTabs.filter((tb) => !tb.proOnly || isProMode || activeTab === tb.id);

  const handleKeyDown = (e, idx) => {
    const dirNext = isRtl ? "ArrowLeft" : "ArrowRight";
    const dirPrev = isRtl ? "ArrowRight" : "ArrowLeft";
    let nextIdx = null;
    if (e.key === dirNext) nextIdx = (idx + 1) % tabs.length;
    else if (e.key === dirPrev) nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      onTabChange(tabs[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return f.jsx("nav", {
    className: "veo-navbar",
    children: f.jsx("div", {
      className: "veo-tabs",
      role: "tablist",
      "aria-label": "Workspace Views",
      children: tabs.map((tab, idx) => {
        const selected = activeTab === tab.id;
        return f.jsxs(
          "button",
          {
            ref: (el) => (tabRefs.current[idx] = el),
            id: `veo-tab-${tab.id}`,
            type: "button",
            role: "tab",
            tabIndex: selected ? 0 : -1,
            "aria-selected": selected,
            "aria-controls": `veo-panel-${tab.id}`,
            title: `${tab.label} (Alt+${idx + 1})`,
            onClick: () => onTabChange(tab.id),
            onKeyDown: (e) => handleKeyDown(e, idx),
            className: "veo-tab",
            children: [
              f.jsx(UiIcon, { name: tab.icon, size: 13, className: "veo-tab-icon-optional" }),
              f.jsx("span", { className: "veo-tab-label", children: tab.label }),
              !!tab.badge &&
                tab.badge > 0 &&
                f.jsx("span", {
                  className: "veo-badge tnum",
                  children: tab.badge > 99 ? "99+" : tab.badge
                })
            ]
          },
          tab.id
        );
      })
    })
  });
}

/* ==========================================================================
   QUEUE INSPECTOR (Gen 4: 1-Click CSV Export per Run History Ledger Item)
   ========================================================================== */

function resolveRowVisual(result, isCurrentlyRunning, progress, t, itp, isPaused) {
  if (isPaused && !result && !isCurrentlyRunning) {
    return { label: t.rowPaused, tone: "paused", pct: 0, indeterminate: false, icon: "pause", barColor: "var(--status-cooldown-fg)" };
  }
  const activeOrPendingDl =
    isCurrentlyRunning || (!!result?.success && !result.downloadComplete);
  const st = progress?.status;

  if (activeOrPendingDl && st === "cooldown") {
    return {
      label: itp(t.chipCooldown, { sec: progress.cooldownSeconds ?? 0 }),
      tone: "cooldown",
      pct: 0,
      indeterminate: false,
      icon: "shieldAlert",
      barColor: "var(--status-cooldown-fg)"
    };
  }
  if (activeOrPendingDl && st === "reviewing") {
    return { label: t.chipReviewing, tone: "generating", pct: 8, indeterminate: true, icon: "fileText", barColor: "var(--accent-primary)" };
  }
  if (activeOrPendingDl && st === "uploading") {
    return {
      label: itp(t.chipUploadingImage, { idx: progress.uploadIndex ?? 1, total: progress.uploadTotal ?? 1 }),
      tone: "generating",
      pct: 15,
      indeterminate: true,
      icon: "upload",
      barColor: "var(--accent-primary)"
    };
  }
  if (activeOrPendingDl && st === "generating" && (progress.estimatedWaitSeconds ?? 0) > 0) {
    return {
      label: itp(t.chipGeneratingWait, { sec: progress.estimatedWaitSeconds ?? 0 }),
      tone: "generating",
      pct: progress.percentage ?? 0,
      indeterminate: false,
      icon: "zap",
      barColor: "var(--accent-primary)"
    };
  }
  if (activeOrPendingDl) {
    const detail = progress?.detail;
    const qLabel = progress?.qualityLabel;
    if (st === "configuring") return { label: detail ?? t.chipConfiguring, tone: "generating", pct: 0, indeterminate: true, icon: "sliders", barColor: "var(--accent-primary)" };
    if (st === "submitting") return { label: t.chipSubmitting, tone: "generating", pct: 0, indeterminate: true, icon: "play", barColor: "var(--accent-primary)" };
    if (st === "locating") return { label: detail ?? t.chipLocating, tone: "generating", pct: 0, indeterminate: true, icon: "search", barColor: "var(--accent-primary)" };
    if (st === "retrying" || (st === "downloading" && !result?.success)) {
      return { label: detail ?? t.chipRetrying, tone: "cooldown", pct: 0, indeterminate: true, icon: "refreshCw", barColor: "var(--status-cooldown-fg)" };
    }
    if (st === "upscaling") {
      return {
        label: `${t.chipUpscaling}${qLabel ? ` ${qLabel}` : ""}…`,
        tone: "upscaling",
        pct: 0,
        indeterminate: true,
        icon: "sparkles",
        barColor: "var(--status-upscale-fg)"
      };
    }
    if (st === "saving") return { label: detail ?? t.chipSaving, tone: "generating", pct: 0, indeterminate: true, icon: "download", barColor: "var(--accent-primary)" };
    if (st === "downloading") {
      return {
        label: `${t.chipDownloadingLabel}${qLabel ? ` ${qLabel}` : ""}…`,
        tone: "generating",
        pct: 85,
        indeterminate: true,
        icon: "download",
        barColor: "var(--accent-primary)"
      };
    }
  }
  if (result?.success && result.downloadComplete) {
    const lost = (result.unusualActivityLost ?? 0) + (result.terminalFailedLost ?? 0);
    const dl = result.outputsDownloaded ?? 0;
    if (lost > 0 && dl > 0) {
      return { label: t.rowPartial, tone: "partial", pct: 100, indeterminate: false, icon: "alertTriangle", barColor: "var(--status-cooldown-fg)" };
    }
    return { label: t.rowCompleted, tone: "completed", pct: 100, indeterminate: false, icon: "check", barColor: "var(--status-done-fg)" };
  }
  if (activeOrPendingDl) {
    const pct = progress?.percentage ?? 0;
    const lbl =
      result?.success && !result.downloadComplete && st !== "generating"
        ? t.rowDownloading
        : itp(t.rowGenerating, { pct });
    return { label: lbl, tone: "generating", pct, indeterminate: false, icon: "loader", barColor: "var(--accent-primary)" };
  }
  if (result && !result.success && result.cancelled) {
    return { label: t.statusCancelled, tone: "idle", pct: 0, indeterminate: false, icon: "square", barColor: "var(--status-idle-fg)" };
  }
  if (result && !result.success) {
    return { label: t.rowFailed, tone: "error", pct: 0, indeterminate: false, icon: "x", barColor: "var(--status-error-fg)" };
  }
  return { label: t.rowQueued, tone: "queued", pct: 0, indeterminate: false, icon: "clock", barColor: "var(--status-queued-fg)" };
}

const QueueItemRow = React.memo(function QueueItemRow({
  index,
  promptPreview,
  result,
  retryCount,
  isCurrentlyRunning,
  videoProgress,
  isPaused
}) {
  const { t, itp } = useLang();
  const vis = resolveRowVisual(result, isCurrentlyRunning, videoProgress, t, itp, isPaused);

  return f.jsxs("div", {
    className: "veo-queue-row",
    "data-active": isCurrentlyRunning,
    children: [
      f.jsxs("div", {
        className: "veo-queue-top",
        children: [
          f.jsx("span", {
            className: "tnum",
            style: { fontSize: "0.7rem", fontWeight: 700, color: "var(--ink-muted)", minWidth: "2.2ch" },
            children: `${index + 1}.`
          }),
          f.jsx("span", {
            className: "veo-queue-prompt",
            title: promptPreview,
            children: promptPreview || "(empty)"
          }),
          retryCount > 0 &&
            f.jsxs("span", {
              className: "veo-chip tnum",
              "data-tone": "cooldown",
              children: [f.jsx(UiIcon, { name: "refreshCw", size: 10 }), retryCount]
            }),
          f.jsxs("span", {
            className: "veo-chip tnum",
            "data-tone": vis.tone,
            children: [
              f.jsx(UiIcon, {
                name: vis.icon,
                size: 11,
                spin: isCurrentlyRunning && vis.icon === "loader"
              }),
              vis.label
            ]
          })
        ]
      }),
      f.jsxs("div", {
        className: "veo-progress-track",
        children: [
          f.jsx("div", {
            className: "veo-progress-fill",
            style: {
              "--progress-ratio": vis.indeterminate ? 0.35 : Math.max(0, Math.min(1, vis.pct / 100)),
              "--bar-color": vis.barColor
            }
          }),
          vis.indeterminate && f.jsx("div", { className: "veo-progress-shimmer" })
        ]
      })
    ]
  });
});

function exportLedgerRunCsv(run) {
  const header = [
    "row_index",
    "run_status",
    "continuity_mode",
    "resolved_prompt",
    "mode",
    "model",
    "aspect_ratio",
    "resolved_folder",
    "run_timestamp"
  ];
  const iso = new Date(run.timestamp).toISOString();
  const items = Array.isArray(run.items) && run.items.length
    ? run.items
    : (run.prompts || []).map((p, i) => ({ idx: i + 1, prompt: p, continuity: "create-new" }));

  const rows = [header];
  for (const item of items) {
    rows.push([
      String(item.idx),
      run.status || "completed",
      item.continuity || "create-new",
      `"${String(item.prompt || "").replace(/"/g, '""')}"`,
      run.mode || "",
      `"${String(run.model || "").replace(/"/g, '""')}"`,
      run.aspectRatio || "",
      `"${String(run.folderName || "").replace(/"/g, '""')}"`,
      iso
    ]);
  }
  const csvWithBom = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
  triggerLocalDownload(csvWithBom, `veo-ledger-${run.id}.csv`, "text/csv;charset=utf-8;");
}

function QueuePanel({
  groupStatus,
  videoProgress,
  isRunning,
  isPaused,
  elapsedSeconds = 0,
  runHistory = [],
  onClearHistory,
  onReloadHistoryPrompts,
  onRetryFailed,
  onGoToStudio,
  compact = false
}) {
  const { t, itp } = useLang();
  const [statusFilter, setStatusFilter] = React.useState("all");
  const cooldownEntry = Object.values(videoProgress).find((p) => p?.status === "cooldown");

  const hasActiveGroup = groupStatus && groupStatus.promptPreviews?.length > 0;

  if (!hasActiveGroup) {
    return f.jsxs("div", {
      className: "veo-scroll-area",
      style: { display: "flex", flexDirection: "column", gap: "14px" },
      children: [
        f.jsxs("div", {
          className: "veo-empty",
          children: [
            f.jsx("div", {
              className: "veo-empty-icon",
              children: f.jsx(UiIcon, { name: "listOrdered", size: 20 })
            }),
            f.jsx("div", { className: "veo-empty-title", children: t.emptyQueueTitle }),
            f.jsx("p", { className: "veo-empty-sub", children: t.emptyQueueSub }),
            onGoToStudio &&
              f.jsxs("button", {
                type: "button",
                className: "veo-btn-secondary",
                onClick: onGoToStudio,
                children: [f.jsx(UiIcon, { name: "sliders", size: 13 }), t.goToStudioBtn]
              })
          ]
        }),

        !compact &&
          runHistory.length > 0 &&
          f.jsxs("section", {
            className: "veo-card",
            children: [
              f.jsxs("div", {
                className: "veo-card-header",
                children: [
                  f.jsxs("span", {
                    className: "veo-card-title",
                    children: [f.jsx(UiIcon, { name: "history", size: 14 }), t.historyTitle]
                  }),
                  onClearHistory &&
                    f.jsx("button", {
                      type: "button",
                      className: "veo-btn-secondary",
                      style: { height: "22px", fontSize: "0.68rem" },
                      onClick: onClearHistory,
                      children: t.logClear
                    })
                ]
              }),
              runHistory.map((run) =>
                f.jsxs(
                  "div",
                  {
                    className: "veo-well",
                    style: { padding: "8px 10px", display: "flex", flexDirection: "column", gap: "6px" },
                    children: [
                      f.jsxs("div", {
                        style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" },
                        children: [
                          f.jsx("span", {
                            style: { fontSize: "0.74rem", fontWeight: 600 },
                            children: `${run.model} · ${run.aspectRatio}${run.folderName ? ` · /${run.folderName}` : ""}`
                          }),
                          f.jsx("span", {
                            className: "veo-chip tnum",
                            "data-tone": run.totalFailed > 0 ? "partial" : "completed",
                            children: `${run.totalDownloaded}/${run.totalExpected}`
                          })
                        ]
                      }),
                      f.jsxs("div", {
                        style: {
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "6px",
                          flexWrap: "wrap",
                          fontSize: "0.68rem",
                          color: "var(--ink-muted)"
                        },
                        children: [
                          f.jsx("span", {
                            className: "tnum",
                            children: new Date(run.timestamp).toLocaleString([], {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit"
                            })
                          }),
                          f.jsxs("div", {
                            style: { display: "flex", alignItems: "center", gap: "5px" },
                            children: [
                              f.jsxs("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "22px", fontSize: "0.67rem", padding: "0 7px" },
                                onClick: () => exportLedgerRunCsv(run),
                                children: [f.jsx(UiIcon, { name: "download", size: 10 }), "CSV"]
                              }),
                              run.prompts?.length > 0 &&
                                onReloadHistoryPrompts &&
                                f.jsxs("button", {
                                  type: "button",
                                  className: "veo-btn-secondary",
                                  style: { height: "22px", fontSize: "0.67rem", padding: "0 7px" },
                                  onClick: () => onReloadHistoryPrompts(run.prompts),
                                  children: [
                                    f.jsx(UiIcon, { name: "refreshCw", size: 10 }),
                                    `${t.reloadBatchBtn} (${run.prompts.length})`
                                  ]
                                })
                            ]
                          })
                        ]
                      })
                    ]
                  },
                  run.id
                )
              )
            ]
          })
      ]
    });
  }

  const processed = groupStatus.processedCount ?? 0;
  const total = groupStatus.totalCount ?? groupStatus.promptPreviews.length;
  const overallRatio = total > 0 ? Math.min(1, processed / total) : 0;

  const avgPerDone = processed > 0 && elapsedSeconds > 5 ? elapsedSeconds / processed : 35;
  const remainingSec = Math.max(0, Math.round((total - processed) * avgPerDone));

  const failedRowsCount = (groupStatus.results || []).filter(
    (r) => !r.success || (r.terminalFailedLost ?? 0) > 0
  ).length;
  const completedRowsCount = (groupStatus.results || []).filter(
    (r) => r.success && r.downloadComplete
  ).length;

  const visibleIndices = groupStatus.promptPreviews
    .map((_, idx) => idx)
    .filter((idx) => {
      if (statusFilter === "all") return true;
      const res = groupStatus.results?.find((r) => r.index === idx);
      const active = groupStatus.currentPromptIndex === idx;
      if (statusFilter === "active") return active || (!res && isRunning);
      if (statusFilter === "completed") return !!(res?.success && res.downloadComplete);
      if (statusFilter === "failed") return !!(res && (!res.success || (res.terminalFailedLost ?? 0) > 0));
      return true;
    });

  return f.jsxs("div", {
    style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 },
    children: [
      cooldownEntry &&
        f.jsxs("div", {
          style: {
            margin: "10px var(--frame-pad) 0",
            padding: "9px 11px",
            borderRadius: "var(--radius-subpanel)",
            background: "var(--status-cooldown-bg)",
            border: "1px solid var(--status-cooldown-border)",
            display: "flex",
            alignItems: "flex-start",
            gap: "9px"
          },
          children: [
            f.jsx(UiIcon, {
              name: "shieldAlert",
              size: 16,
              style: { color: "var(--status-cooldown-fg)", marginTop: "1px" }
            }),
            f.jsxs("div", {
              style: { flex: 1, minWidth: 0 },
              children: [
                f.jsx("div", {
                  style: { fontSize: "0.75rem", fontWeight: 700, color: "var(--status-cooldown-fg)" },
                  children: t.toastUaTitle
                }),
                f.jsx("div", {
                  style: { fontSize: "0.7rem", color: "var(--ink-secondary)", marginTop: "2px" },
                  children: itp(t.toastUaBody, { sec: cooldownEntry.cooldownSeconds ?? 0 })
                })
              ]
            })
          ]
        }),

      f.jsxs("div", {
        style: {
          padding: "10px var(--frame-pad)",
          borderBottom: "1px solid var(--border-subtle)",
          display: "flex",
          flexDirection: "column",
          gap: "7px",
          backgroundColor: "var(--surface-2-card)"
        },
        children: [
          f.jsxs("div", {
            style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" },
            children: [
              f.jsxs("div", {
                style: { display: "flex", alignItems: "center", gap: "7px", minWidth: 0 },
                children: [
                  f.jsx(UiIcon, { name: "listOrdered", size: 14, style: { color: "var(--accent-primary)" } }),
                  f.jsx("span", { style: { fontWeight: 700, fontSize: "0.78rem" }, children: t.promptQueue }),
                  f.jsx("span", {
                    className: "tnum ltr-island",
                    style: { fontSize: "0.7rem", color: "var(--ink-secondary)" },
                    children: `${t.elapsedLabel} ${formatClockMMSS(elapsedSeconds)}`
                  }),
                  isRunning &&
                    total > processed &&
                    f.jsx("span", {
                      className: "tnum ltr-island",
                      style: { fontSize: "0.7rem", color: "var(--ink-muted)" },
                      children: `· ${formatDurationCompact(remainingSec)} ${t.remainingLabel}`
                    })
                ]
              }),
              f.jsxs("div", {
                style: { display: "flex", alignItems: "center", gap: "6px" },
                children: [
                  !isRunning &&
                    failedRowsCount > 0 &&
                    onRetryFailed &&
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-btn-secondary",
                      style: { height: "22px", fontSize: "0.68rem", color: "var(--status-error-fg)" },
                      onClick: onRetryFailed,
                      children: [f.jsx(UiIcon, { name: "refreshCw", size: 10 }), `${t.retryFailedBtn} (${failedRowsCount})`]
                    }),
                  f.jsxs("span", {
                    className: "veo-chip tnum",
                    "data-tone": isRunning ? (isPaused ? "paused" : "running") : groupStatus.status,
                    children: [`${processed} / ${total}`]
                  })
                ]
              })
            ]
          }),
          f.jsx("div", {
            className: "veo-progress-track",
            children: f.jsx("div", {
              className: "veo-progress-fill",
              style: { "--progress-ratio": overallRatio }
            })
          }),
          !compact &&
            f.jsx("div", {
              className: "veo-segmented",
              children: [
                ["all", `${t.filterAll} (${total})`],
                ["completed", `${t.filterCompleted} (${completedRowsCount})`],
                ["failed", `${t.filterFailed} (${failedRowsCount})`]
              ].map(([id, lbl]) =>
                f.jsx(
                  "button",
                  {
                    type: "button",
                    className: "veo-seg-item tnum",
                    style: { height: "23px", fontSize: "0.68rem" },
                    "data-active": statusFilter === id,
                    onClick: () => setStatusFilter(id),
                    children: lbl
                  },
                  id
                )
              )
            })
        ]
      }),

      f.jsx("div", {
        style: { flex: 1, minHeight: 0, overflowY: "auto" },
        children: visibleIndices.map((idx) =>
          f.jsx(
            QueueItemRow,
            {
              index: idx,
              promptPreview: groupStatus.promptPreviews[idx],
              result: groupStatus.results?.find((r) => r.index === idx),
              retryCount: groupStatus.retryCountByIndex?.[idx] ?? 0,
              isCurrentlyRunning: groupStatus.currentPromptIndex === idx,
              videoProgress: videoProgress[groupStatus.promptIndexes?.[idx] ?? idx + 1],
              isPaused: isPaused && groupStatus.currentPromptIndex !== idx
            },
            idx
          )
        )
      })
    ]
  });
}

/* ==========================================================================
   GENERATION 4 FLAGSHIP POWER STUDIO CONTROL VIEW
   ========================================================================== */

const SAMPLE_PROMPTS_LINE = [
  "Aerial tracking shot over a rain-slicked neon cybernetic harbor at dusk, volumetric fog, 35mm anamorphic lens.",
  "Close-up macro studio portrait of an artisan watchmaker assembling brass gears, warm tungsten rim light, shallow depth of field.",
  "Wide kinematic shot of bioluminescent waves crashing against black basalt cliffs under a starry sky, smooth gimbal motion."
];

function StudioControlView({
  uxMode = "simple",
  onUxModeChange,
  form,
  onFormChange,
  onResetSettings,
  uploadedImageCount,
  restoredFiles,
  missingCachedImagesMeta,
  skippedIndices,
  setSkippedIndices,
  perRowContinuity,
  setPerRowContinuity,
  onStart,
  onArmOpenAndStart,
  onCancel,
  onPause,
  onResume,
  onRetryFailed,
  elapsedSeconds,
  isRunning,
  isCancelling,
  isPaused,
  flowConn,
  onConnectFlow,
  onIsolateFlowWindow,
  subscription,
  groupStatus,
  videoProgress,
  undoStackRef,
  announcePolite,
  pushToast
}) {
  const { t, itp } = useLang();
  const txtInputRef = React.useRef(null);
  const csvInputRef = React.useRef(null);
  const imgInputRef = React.useRef(null);
  const presetJsonInputRef = React.useRef(null);
  const urlRegistryRef = React.useRef(null);
  if (!urlRegistryRef.current) urlRegistryRef.current = new ObjectUrlRegistry();

  const [userPresets, setUserPresets] = useChromeStorage(PRESETS_STORAGE_KEY, []);
  const [activePresetId, setActivePresetId] = React.useState(null);
  const [savingPreset, setSavingPreset] = React.useState(false);
  const [presetName, setPresetName] = React.useState("");

  const [images, setImages] = React.useState([]);
  const [sortOrder, setSortOrder] = React.useState("custom");
  const [dragIdx, setDragIdx] = React.useState(null);
  const [dragOverIdx, setDragOverIdx] = React.useState(null);
  const [isDropActive, setIsDropActive] = React.useState(false);

  const [pendingImport, setPendingImport] = React.useState(null);
  const [confirmStop, setConfirmStop] = React.useState(false);
  const [openBatchTools, setOpenBatchTools] = React.useState(false);
  const [findText, setFindText] = React.useState("");
  const [replaceText, setReplaceText] = React.useState("");
  const [editingRowIdx, setEditingRowIdx] = React.useState(null);
  const [editingRowVal, setEditingRowVal] = React.useState("");

  const [openContinuity, setOpenContinuity] = React.useState(false);
  const [openPacing, setOpenPacing] = React.useState(false);
  const [openBatchPreview, setOpenBatchPreview] = React.useState(false);

  const hydratedThumbsRef = React.useRef(false);
  React.useEffect(() => {
    if (!hydratedThumbsRef.current && restoredFiles && restoredFiles.length > 0) {
      hydratedThumbsRef.current = true;
      const hydrated = restoredFiles.map((file) => {
        const id = `restored-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const preview = urlRegistryRef.current.register(id, file);
        return { id, file, preview };
      });
      setImages(hydrated);
    }
  }, [restoredFiles]);

  React.useEffect(() => {
    return () => urlRegistryRef.current?.revokeAll();
  }, []);

  React.useEffect(() => {
    if (!confirmStop) return;
    const tm = setTimeout(() => setConfirmStop(false), 4000);
    return () => clearTimeout(tm);
  }, [confirmStop]);

  React.useEffect(() => {
    if (!isRunning) setConfirmStop(false);
  }, [isRunning]);

  const snapshotAndSetPrompts = React.useCallback(
    (nextText, toastMsg, nextSkipped, nextContinuity) => {
      const prevText = form.promptsText;
      const prevSnap = {
        text: prevText,
        skipped: { ...skippedIndices },
        continuity: { ...perRowContinuity }
      };
      if (prevText && prevText !== nextText) {
        undoStackRef.current = [...undoStackRef.current.slice(-6), prevSnap];
      }
      onFormChange({ promptsText: nextText });
      if (nextSkipped !== undefined) setSkippedIndices(nextSkipped);
      if (nextContinuity !== undefined) setPerRowContinuity(nextContinuity);

      if (toastMsg && prevText) {
        pushToast({
          id: "prompt-undo",
          tone: "info",
          text: toastMsg,
          actionLabel: t.undoLabel,
          duration: 7500,
          onAction: () => {
            const restored = undoStackRef.current.pop();
            if (restored !== undefined) {
              const rText = typeof restored === "string" ? restored : restored.text;
              onFormChange({ promptsText: rText });
              if (typeof restored === "object") {
                setSkippedIndices(restored.skipped || {});
                setPerRowContinuity(restored.continuity || {});
              }
            }
          }
        });
      }
    },
    [
      form.promptsText,
      skippedIndices,
      perRowContinuity,
      onFormChange,
      setSkippedIndices,
      setPerRowContinuity,
      pushToast,
      t.undoLabel,
      undoStackRef
    ]
  );

  const isVideo = VIDEO_MODES.includes(form.mode);
  const usesImages = IMAGE_INPUT_MODES.includes(form.mode);
  const isIngredients = form.mode === "componentsToVideo";
  const isCharacterCreate = form.mode === "createCharacter";
  const isAgent = form.mode === "agent";

  const modes = React.useMemo(
    () => [
      { value: "textToVideo", label: t.textToVideo, icon: "film", desc: t.modeDesc_textToVideo },
      { value: "imageToVideo", label: t.frameToVideo, icon: "image", desc: t.modeDesc_imageToVideo },
      { value: "componentsToVideo", label: t.ingredientsToVideo, icon: "layers", desc: t.modeDesc_componentsToVideo },
      { value: "textToImage", label: t.textToImage, icon: "sparkles", desc: t.modeDesc_textToImage },
      { value: "imageToImage", label: t.imageToImage, icon: "refreshCw", desc: t.modeDesc_imageToImage },
      { value: "createCharacter", label: t.createCharacterMode, icon: "userPlus", desc: t.modeDesc_createCharacter }
    ],
    [t]
  );

  const activeModeDesc = modes.find((m) => m.value === form.mode)?.desc || "";

  const isPro = uxMode === "pro";
  const lastActiveVideoQualRef = React.useRef("720p");
  const lastActiveImageQualRef = React.useRef("default");
  React.useEffect(() => {
    if (form.downloadQuality && form.downloadQuality !== "no-download") {
      if (isVideo) lastActiveVideoQualRef.current = form.downloadQuality;
      else lastActiveImageQualRef.current = form.downloadQuality;
    }
  }, [form.downloadQuality, isVideo]);

  const videoQualities = React.useMemo(
    () => [
      {
        value: "720p",
        label: "720p",
        sub: isOmniModel(form.model) && form.videoResolution === "360p" ? t.qualUpscaled : t.qualOriginalSize
      },
      { value: "1080p", label: "1080p", sub: t.qualUpscaled },
      { value: "4k", label: "4K", sub: t.qualUpscaled },
      { value: "gif", label: "GIF", sub: t.qualAnimatedGif },
      { value: "no-download", label: t.qualNoDownload, sub: t.qualNoDownloadSub, icon: "cloudOff" }
    ],
    [t, form.model, form.videoResolution]
  );

  const imageQualities = React.useMemo(
    () => [
      { value: "default", label: "1K", sub: t.qualOriginalSize },
      { value: "2k", label: "2K", sub: t.qualUpscaled },
      { value: "4k", label: "4K", sub: t.qualUpscaled },
      { value: "no-download", label: t.qualNoDownload, sub: t.qualNoDownloadSub, icon: "cloudOff" }
    ],
    [t]
  );

  const availableModels = isVideo ? VIDEO_MODELS : IMAGE_MODELS;
  const availableRatios = isVideo ? VIDEO_RATIOS : IMAGE_RATIOS;
  const availableQualities = isVideo ? videoQualities : imageQualities;

  const allPresets = React.useMemo(() => [...BUILTIN_PRESETS, ...(userPresets || [])], [userPresets]);

  const applyPreset = (preset) => {
    setActivePresetId(preset.id);
    onFormChange(preset.config);
    pushToast({ id: "preset-load", tone: "success", text: `Loaded preset "${preset.name}"` });
  };

  const handleSaveCustomPreset = () => {
    const cleanName = presetName.trim();
    if (!cleanName) return;
    const newPreset = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      builtin: false,
      config: {
        mode: form.mode,
        model: form.model,
        aspectRatio: form.aspectRatio,
        outputCount: form.outputCount,
        downloadQuality: form.downloadQuality,
        delayMin: form.delayMin,
        delayMax: form.delayMax,
        maxRetries: form.maxRetries,
        folderName: form.folderName,
        stylePrefix: form.stylePrefix,
        styleSuffix: form.styleSuffix,
        applyStyleWrapper: form.applyStyleWrapper
      }
    };
    setUserPresets([...(userPresets || []), newPreset]);
    setActivePresetId(newPreset.id);
    setPresetName("");
    setSavingPreset(false);
    pushToast({ id: "preset-save", tone: "success", text: `Saved preset "${cleanName}"` });
  };

  const deleteCustomPreset = (id) => {
    setUserPresets((userPresets || []).filter((p) => p.id !== id));
    if (activePresetId === id) setActivePresetId(null);
  };

  const handleExportPresetsJson = () => {
    const payload = {
      schema: "veo-automation-presets-v4",
      exportedAt: new Date().toISOString(),
      presets: userPresets || []
    };
    triggerLocalDownload(
      JSON.stringify(payload, null, 2),
      `veo-presets-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json;charset=utf-8;"
    );
    pushToast({ id: "preset-exp", tone: "success", text: "Exported custom presets JSON." });
  };

  const handleImportPresetsJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || "{}"));
        const list = Array.isArray(parsed) ? parsed : parsed?.presets;
        if (!Array.isArray(list)) throw new Error("Invalid preset JSON structure");
        const existingByName = new Map((userPresets || []).map((p) => [p.name, p]));
        let importedCount = 0;
        for (const item of list) {
          if (!item || typeof item.name !== "string" || !item.config || typeof item.config !== "object") continue;
          const cleanName = item.name.trim().slice(0, 48);
          if (!cleanName) continue;
          const { promptsText, ...safeCfg } = item.config;
          existingByName.set(cleanName, {
            id: existingByName.get(cleanName)?.id || `custom-${Date.now()}-${importedCount}`,
            name: cleanName,
            builtin: false,
            config: safeCfg
          });
          importedCount++;
        }
        setUserPresets(Array.from(existingByName.values()));
        pushToast({ id: "preset-imp", tone: "success", text: `Imported ${importedCount} preset(s).` });
      } catch (err) {
        pushToast({
          id: "preset-imp-err",
          tone: "error",
          text: err instanceof Error ? err.message : "Invalid preset JSON"
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleModeSelect = (nextMode) => {
    if (DISABLED_MODES.has(nextMode)) return;
    const nextIsVideo = VIDEO_MODES.includes(nextMode);
    const nextIsSpecial = nextMode === "agent" || nextMode === "createCharacter";
    const patch = { mode: nextMode };
    if (nextIsVideo && !VIDEO_MODELS.includes(form.model)) patch.model = "Veo 3.1 - Lite";
    if (!nextIsVideo && !nextIsSpecial && !IMAGE_MODELS.includes(form.model)) patch.model = "Nano Banana 2 Lite";
    if (nextIsVideo && !VIDEO_RATIOS.includes(form.aspectRatio)) patch.aspectRatio = "16:9";

    const vq = videoQualities.map((q) => q.value);
    const iq = imageQualities.map((q) => q.value);
    if (nextIsVideo && !vq.includes(form.downloadQuality)) patch.downloadQuality = "720p";
    if (!nextIsVideo && !iq.includes(form.downloadQuality)) patch.downloadQuality = "default";
    onFormChange(patch);
  };

  const handleModelChange = (e) => {
    const model = e.target.value;
    const patch = { model };
    const normDur = normalizeOmniDuration(model, form.omniFlashDuration);
    if (normDur !== form.omniFlashDuration) patch.omniFlashDuration = normDur;
    if (model === "Nano Banana Pro" && form.outputCount > 1) {
      patch.outputCount = 1;
      pushToast({ id: "nbp-1", tone: "warn", text: t.outputRestrictionToast });
    }
    onFormChange(patch);
  };

  const syncImagesToEngine = (list) => {
    onFormChange({ _imageFiles: list.map((item) => item.file) });
  };

  const ingestImageFiles = (fileList) => {
    const valid = Array.from(fileList).filter((fObj) => fObj.type.startsWith("image/"));
    if (!valid.length) return;
    const added = valid.map((file) => {
      const id = `thumb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const preview = urlRegistryRef.current.register(id, file);
      return { id, file, preview };
    });
    setImages((prev) => {
      const next = [...prev, ...added];
      syncImagesToEngine(next);
      return next;
    });
    setSortOrder("custom");
  };

  const removeImageAt = (index) => {
    setImages((prev) => {
      const target = prev[index];
      if (target) urlRegistryRef.current.revoke(target.id);
      const next = prev.filter((_, i) => i !== index);
      syncImagesToEngine(next);
      return next;
    });
  };

  const moveImageByOffset = (index, delta, focusDir = null) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= images.length) return;
    const movedItem = images[index];
    const totalCount = images.length;

    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      syncImagesToEngine(next);
      return next;
    });
    setSortOrder("custom");

    if (movedItem && announcePolite) {
      announcePolite(`Moved ${movedItem.file.name} to position ${targetIdx + 1} of ${totalCount}`);
    }

    if (movedItem) {
      requestAnimationFrame(() => {
        const card = document.querySelector(`[data-thumb-id="${movedItem.id}"]`);
        if (!card) return;
        if (focusDir === "prev" || focusDir === "next") {
          const desired = card.querySelector(`[data-move-dir="${focusDir}"]:not([disabled])`);
          const sibling = card.querySelector(`[data-move-dir]:not([disabled])`);
          (desired || sibling || card).focus();
        } else {
          card.focus();
        }
      });
    }
  };

  const clearAllImages = () => {
    urlRegistryRef.current.revokeAll();
    setImages([]);
    syncImagesToEngine([]);
  };

  const changeSortOrder = (order) => {
    setSortOrder(order);
    if (order === "custom") return;
    setImages((prev) => {
      const sorted = [...prev].sort((a, b) =>
        order === "name-asc"
          ? a.file.name.localeCompare(b.file.name)
          : b.file.name.localeCompare(a.file.name)
      );
      syncImagesToEngine(sorted);
      return sorted;
    });
  };

  const handleDropReorder = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      syncImagesToEngine(next);
      return next;
    });
    setDragIdx(null);
    setDragOverIdx(null);
    setSortOrder("custom");
  };

  const splitMode = form.splitMode || "line";

  const commitImportedItems = (items, sourceName) => {
    if (!items.length) return;
    if (form.promptsText.trim().length > 0) {
      setPendingImport({ items, source: sourceName });
      return;
    }
    const sep = splitMode === "line" ? "\n" : "\n\n";
    onFormChange({ promptsText: items.join(sep) });
    pushToast({ id: "import-ok", tone: "success", text: `Imported ${items.length} prompts from ${sourceName}` });
  };

  const resolveImportConflict = (strategy) => {
    if (!pendingImport) return;
    const sep = splitMode === "line" ? "\n" : "\n\n";
    if (strategy === "append") {
      const existing = parsePrompts(form.promptsText, splitMode, false);
      const merged = [...existing, ...pendingImport.items].join(sep);
      snapshotAndSetPrompts(merged, `Appended ${pendingImport.items.length} prompts.`);
    } else if (strategy === "replace") {
      snapshotAndSetPrompts(
        pendingImport.items.join(sep),
        `Replaced with ${pendingImport.items.length} prompts.`,
        {},
        {}
      );
    }
    setPendingImport(null);
  };

  const handleTxtUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "").trim();
      if (text) commitImportedItems(parsePrompts(text, splitMode, false), file.name);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleSheetUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const bytes = new Uint8Array(ev.target.result);
        const wb = readWorkbook(bytes, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = xlsxUtils.sheet_to_json(sheet, { header: 1, defval: "" });
        const headerSkip = new Set(["prompt", "prompts", "text", "description", "content"]);
        const extracted = [];
        for (const row of rows) {
          const cell = String(row[0] ?? "").trim();
          if (!cell) continue;
          if (extracted.length === 0 && headerSkip.has(cell.toLowerCase())) continue;
          extracted.push(cell);
        }
        commitImportedItems(extracted, file.name);
      } catch {
        const lines = new TextDecoder()
          .decode(new Uint8Array(ev.target.result))
          .split("\n")
          .map((line) => line.split(",")[0]?.replace(/^"|"$/g, "").trim() ?? "")
          .filter(Boolean);
        commitImportedItems(lines, file.name);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  const deferredPromptsText = React.useDeferredValue(form.promptsText);
  const parsedPrompts = React.useMemo(
    () => parsePrompts(deferredPromptsText, splitMode, form.autoCleanPrefixes),
    [deferredPromptsText, splitMode, form.autoCleanPrefixes]
  );
  const totalParsedCount = parsedPrompts.length;
  const activePromptCount = parsedPrompts.filter((_, idx) => !skippedIndices[idx]).length;

  const singleLineCount = React.useMemo(
    () => parsePrompts(deferredPromptsText, "line", false).length,
    [deferredPromptsText]
  );
  const showMultilineTrapHint = splitMode === "paragraph" && totalParsedCount === 1 && singleLineCount >= 3;

  const handleStripNumbersInPlace = () => {
    const rawList = parsePrompts(form.promptsText, splitMode, false);
    const cleaned = rawList.map(stripLeadingListMarker).filter(Boolean);
    const sep = splitMode === "line" ? "\n" : "\n\n";
    snapshotAndSetPrompts(cleaned.join(sep), "Cleaned leading numbers & bullets.");
  };

  const handleBatchReplace = () => {
    if (!findText) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "gi");
    const matches = (form.promptsText.match(regex) || []).length;
    if (matches === 0) {
      pushToast({ id: "replace-0", tone: "info", text: `No matches for "${findText}".` });
      return;
    }
    const next = form.promptsText.replace(regex, replaceText);
    snapshotAndSetPrompts(next, `Replaced ${matches} occurrence(s).`);
  };

  const handleDedupePrompts = () => {
    const blocks = parsePrompts(form.promptsText, splitMode, form.autoCleanPrefixes);
    const seen = new Set();
    const unique = [];
    const nextSkip = {};
    const nextCont = {};
    blocks.forEach((b, oldIdx) => {
      if (!seen.has(b)) {
        const newIdx = unique.length;
        seen.add(b);
        unique.push(b);
        if (skippedIndices[oldIdx]) nextSkip[newIdx] = true;
        if (perRowContinuity[oldIdx]) nextCont[newIdx] = perRowContinuity[oldIdx];
      }
    });
    const removed = blocks.length - unique.length;
    const sep = splitMode === "line" ? "\n" : "\n\n";
    if (removed > 0) {
      snapshotAndSetPrompts(
        unique.join(sep),
        `Removed ${removed} duplicate prompt(s).`,
        nextSkip,
        nextCont
      );
    } else {
      pushToast({ id: "dedupe", tone: "info", text: "No duplicate prompts found." });
    }
  };

  const updatePromptRowAt = (idx, newVal) => {
    const rawList = parsePrompts(form.promptsText, splitMode, form.autoCleanPrefixes);
    const trimmed = newVal.trim();
    if (!trimmed) {
      const nextList = rawList.filter((_, i) => i !== idx);
      const sep = splitMode === "line" ? "\n" : "\n\n";
      snapshotAndSetPrompts(
        nextList.join(sep),
        "Removed empty prompt row.",
        remapIndexMapOnDelete(skippedIndices, idx),
        remapIndexMapOnDelete(perRowContinuity, idx)
      );
      setEditingRowIdx(null);
      return;
    }
    const next = [...rawList];
    next[idx] = trimmed;
    const sep = splitMode === "line" ? "\n" : "\n\n";
    snapshotAndSetPrompts(next.join(sep), "Updated prompt row.");
    setEditingRowIdx(null);
  };

  const movePromptRow = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= parsedPrompts.length) return;
    const next = [...parsedPrompts];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    const sep = splitMode === "line" ? "\n" : "\n\n";
    snapshotAndSetPrompts(
      next.join(sep),
      null,
      remapIndexMapOnSwap(skippedIndices, idx, target),
      remapIndexMapOnSwap(perRowContinuity, idx, target)
    );
  };

  const deletePromptRowAt = (idx) => {
    const sep = splitMode === "line" ? "\n" : "\n\n";
    const nextList = parsedPrompts.filter((_, i) => i !== idx);
    snapshotAndSetPrompts(
      nextList.join(sep),
      "Removed prompt.",
      remapIndexMapOnDelete(skippedIndices, idx),
      remapIndexMapOnDelete(perRowContinuity, idx)
    );
  };

  const buildActiveBatchPayloadsText = () => {
    const activeFinal = parsedPrompts
      .filter((_, idx) => !skippedIndices[idx])
      .map((p) => composeFinalPrompt(p, form));
    const sep = splitMode === "line" ? "\n" : "\n\n";
    return { text: activeFinal.join(sep), count: activeFinal.length };
  };

  const handleCopyProcessedPayloads = () => {
    const { text, count } = buildActiveBatchPayloadsText();
    if (!count) return;
    navigator.clipboard?.writeText(text).then(() => {
      pushToast({ id: "copy-batch", tone: "success", text: `Copied ${count} final prompt payload(s).` });
    });
  };

  const handleExportProcessedTxt = () => {
    const { text, count } = buildActiveBatchPayloadsText();
    if (!count) return;
    triggerLocalDownload(text, `veo-prompts-${new Date().toISOString().slice(0, 10)}.txt`);
    pushToast({ id: "exp-txt", tone: "success", text: `Exported ${count} prompt(s) to .txt.` });
  };

  const handleEnableAllRows = () => setSkippedIndices({});
  const handleInvertSkippedRows = () => {
    const next = {};
    for (let i = 0; i < totalParsedCount; i++) {
      if (!skippedIndices[i]) next[i] = true;
    }
    setSkippedIndices(next);
  };
  const handleBulkChainReuse = () => {
    const next = {};
    for (let i = 1; i < totalParsedCount; i++) next[i] = "reuse";
    setPerRowContinuity(next);
    pushToast({ id: "chain-reuse", tone: "success", text: "Chained shots 2..N to Reuse frame." });
  };
  const handleBulkAllCreateNew = () => {
    setPerRowContinuity({});
  };

  const insertFolderToken = (token) => {
    const cur = form.folderName || "";
    const sep = cur && !cur.endsWith("/") && !cur.endsWith("_") && !cur.endsWith("-") ? "_" : "";
    onFormChange({ folderName: `${cur}${sep}${token}` });
  };

  const resolvedFolderPreview = expandFolderTemplate(form.folderName, form);
  const overrides = countDrawerOverrides(form);
  const pairing = resolveAssetPairing(totalParsedCount, uploadedImageCount, form);
  const preflight = validatePreFlight(form, activePromptCount, uploadedImageCount, flowConn, t);
  const isLockedModel = ULTRA_ONLY_MODELS.includes(form.model) && subscription !== "ultra";
  const canRunNow =
    !isRunning && !isCancelling && preflight.ok && !isLockedModel && !DISABLED_MODES.has(form.mode);
  const canArmOfflineRun =
    !isRunning &&
    !isCancelling &&
    !flowConn.isFlowPage &&
    activePromptCount > 0 &&
    preflight.code === "flow_offline" &&
    !isLockedModel;

  const estSeconds = estimateBatchSeconds(activePromptCount, form);

  const pairingSummaryText =
    pairing.type === "exact"
      ? itp(t.pairingExact, { n: uploadedImageCount })
      : pairing.type === "cycling"
      ? itp(t.pairingCycling, { imgs: uploadedImageCount, prompts: totalParsedCount })
      : pairing.type === "unused"
      ? itp(t.pairingUnused, { imgs: uploadedImageCount, unused: pairing.unused })
      : null;

  const continuitySummary =
    [
      form.characterNames.trim() ? form.characterNames.split(",").filter((s) => s.trim()).length + " char" : null,
      isVideo && form.sceneName.trim() ? form.sceneName.trim() : null
    ]
      .filter(Boolean)
      .join(" · ") || "Optional";

  const pacingSummary = `${form.delayMin}–${form.delayMax}s · ${form.maxRetries}x${
    resolvedFolderPreview ? ` · /${resolvedFolderPreview}` : ""
  }`;

  const sampleExt = isVideo ? (form.downloadQuality === "gif" ? "gif" : "mp4") : "png";
  const startIdxPad = String(form.fileNameStartIndex ?? 1).padStart(2, "0");

  const step1Done = flowConn.isFlowPage && flowConn.subState === "editor";
  const step1Warn = flowConn.isFlowPage && flowConn.subState === "hub";
  const step2NeedsImgs = usesImages && uploadedImageCount < (form.mode !== "componentsToVideo" && form.frameProcessingMode === "startAndEnd" ? 2 : 1);
  const step2Done = activePromptCount > 0 && !step2NeedsImgs;
  const isAutoDownloadOn = form.downloadQuality !== "no-download";
  const toggleAutoDownload = (nextOn) => {
    if (!nextOn) {
      onFormChange({ downloadQuality: "no-download" });
    } else {
      onFormChange({
        downloadQuality: isVideo
          ? lastActiveVideoQualRef.current || "720p"
          : lastActiveImageQualRef.current || "default"
      });
    }
  };
  const formatRatioLabel = (ratio) => {
    if (ratio === "16:9") return `16:9 (${t.ratioWideSuffix})`;
    if (ratio === "9:16") return `9:16 (${t.ratioTallSuffix})`;
    if (ratio === "1:1") return `1:1 (${t.ratioSquareSuffix})`;
    return ratio;
  };
  const videoModeItems = modes.filter((m) => VIDEO_MODES.includes(m.value));
  const imageModeItems = modes.filter((m) => !VIDEO_MODES.includes(m.value));

  return f.jsxs("div", {
    style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 },
    children: [
      f.jsx("div", {
        className: "veo-scroll-area",
        children: f.jsxs("div", {
          className: "veo-studio-grid",
          children: [
            /* LEFT COLUMN */
            f.jsxs("div", {
              className: "veo-studio-col",
              children: [
                /* Simple (1-2-3 Guided) vs Pro Tools Switch */
                f.jsxs("div", {
                  className: "veo-ux-bar",
                  children: [
                    f.jsx("span", {
                      style: { fontSize: "0.72rem", fontWeight: 600, color: "var(--ink-secondary)" },
                      children: t.uxModeLabel
                    }),
                    f.jsx("div", {
                      className: "veo-segmented",
                      style: { padding: "2px" },
                      children: [
                        ["simple", t.uxSimpleMode],
                        ["pro", t.uxProMode]
                      ].map(([val, lbl]) =>
                        f.jsx(
                          "button",
                          {
                            type: "button",
                            className: "veo-seg-item",
                            style: { height: "23px", fontSize: "0.7rem", padding: "0 9px" },
                            "data-active": uxMode === val,
                            onClick: () => onUxModeChange && onUxModeChange(val),
                            children: lbl
                          },
                          val
                        )
                      )
                    })
                  ]
                }),

                /* STEP 1: Guided Google Flow Project Setup Card */
                f.jsxs("section", {
                  className: "veo-step-card-guided",
                  "data-done": step1Done,
                  "data-warn": step1Warn,
                  children: [
                    f.jsxs("div", {
                      className: "veo-step-header",
                      children: [
                        f.jsxs("div", {
                          className: "veo-step-title-wrap",
                          children: [
                            f.jsx("span", {
                              className: "veo-step-num-badge tnum",
                              "data-done": step1Done,
                              "data-warn": step1Warn,
                              children: step1Done ? f.jsx(UiIcon, { name: "check", size: 12 }) : "1"
                            }),
                            f.jsx("span", {
                              style: {
                                fontSize: "0.78rem",
                                fontWeight: 700,
                                color: step1Done ? "var(--status-done-fg)" : "var(--ink-primary)"
                              },
                              children: step1Done ? t.step1ReadyBody : t.step1Title
                            })
                          ]
                        }),
                        !step1Done &&
                          f.jsxs("button", {
                            type: "button",
                            className: "veo-btn-secondary",
                            style: {
                              height: "26px",
                              borderColor: "var(--accent-primary)",
                              color: "var(--accent-primary)",
                              flexShrink: 0
                            },
                            onClick: onConnectFlow,
                            children: [
                              flowConn.state === "background" ? t.connFocusTab : t.connOpenFlow,
                              f.jsx(UiIcon, { name: "externalLink", size: 11, directional: true })
                            ]
                          })
                      ]
                    }),
                    !step1Done &&
                      f.jsx("p", {
                        style: { fontSize: "0.72rem", color: "var(--ink-secondary)", lineHeight: 1.45 },
                        children: step1Warn
                          ? t.step1HubBody
                          : flowConn.state === "background"
                          ? t.step1BgBody
                          : t.step1OfflineBody
                      }),
                    f.jsxs("div", {
                      className: "veo-bg-runner-box",
                      children: [
                        f.jsxs("div", {
                          style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" },
                          children: [
                            f.jsx(ToggleSwitch, {
                              checked: form.bgMultiTask !== false,
                              onChange: (val) => onFormChange({ bgMultiTask: val }),
                              label: t.bgModeSwitch
                            }),
                            flowConn.isFlowPage &&
                              onIsolateFlowWindow &&
                              f.jsxs("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "23px", fontSize: "0.67rem", padding: "0 7px" },
                                onClick: () =>
                                  onIsolateFlowWindow({
                                    isolated: t.isolateWindowToast,
                                    already: t.alreadyIsolatedToast
                                  }),
                                children: [f.jsx(UiIcon, { name: "appWindow", size: 11 }), t.isolateWindowBtn]
                              })
                          ]
                        }),
                        form.bgMultiTask !== false &&
                          f.jsx("span", {
                            style: { fontSize: "0.67rem", color: "var(--ink-muted)", lineHeight: 1.38 },
                            children: t.bgModeTip
                          })
                      ]
                    })
                  ]
                }),

                /* PRO TOOLS ONLY: Saved Presets & JSON Backup */
                isPro && f.jsxs("section", {
                  className: "veo-card",
                  style: { padding: "9px var(--card-pad)", gap: "7px" },
                  children: [
                    f.jsxs("div", {
                      className: "veo-card-header",
                      style: { flexWrap: "wrap", rowGap: "5px" },
                      children: [
                        f.jsxs("span", {
                          className: "veo-section-kicker",
                          style: { display: "flex", alignItems: "center", gap: "5px" },
                          children: [f.jsx(UiIcon, { name: "bookmark", size: 12 }), t.presetsLabel]
                        }),
                        f.jsxs("div", {
                          style: { display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" },
                          children: [
                            overrides.total > 0 &&
                              f.jsx("button", {
                                type: "button",
                                onClick: onResetSettings,
                                style: { fontSize: "0.68rem", color: "var(--ink-muted)", fontWeight: 600 },
                                children: t.resetSettingsBtn
                              }),
                            f.jsx("input", {
                              ref: presetJsonInputRef,
                              type: "file",
                              accept: ".json",
                              hidden: true,
                              onChange: handleImportPresetsJson
                            }),
                            (userPresets || []).length > 0 &&
                              f.jsxs("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "22px", fontSize: "0.66rem", padding: "0 6px" },
                                onClick: handleExportPresetsJson,
                                title: t.exportJsonBtn,
                                children: [f.jsx(UiIcon, { name: "download", size: 10 }), "JSON"]
                              }),
                            f.jsxs("button", {
                              type: "button",
                              className: "veo-btn-secondary",
                              style: { height: "22px", fontSize: "0.66rem", padding: "0 6px" },
                              onClick: () => presetJsonInputRef.current?.click(),
                              title: t.importJsonBtn,
                              children: [f.jsx(UiIcon, { name: "upload", size: 10 }), "JSON"]
                            }),
                            f.jsxs("button", {
                              type: "button",
                              className: "veo-btn-secondary",
                              style: { height: "22px", fontSize: "0.68rem", padding: "0 7px" },
                              onClick: () => setSavingPreset((v) => !v),
                              children: [f.jsx(UiIcon, { name: "plus", size: 11 }), t.savePresetBtn]
                            })
                          ]
                        })
                      ]
                    }),
                    f.jsx("div", {
                      className: "veo-preset-bar",
                      children: allPresets.map((p) =>
                        f.jsxs(
                          "div",
                          {
                            style: { display: "inline-flex", alignItems: "center", gap: "2px" },
                            children: [
                              f.jsx("button", {
                                type: "button",
                                className: "veo-preset-pill",
                                "data-active": activePresetId === p.id,
                                onClick: () => applyPreset(p),
                                children: p.name
                              }),
                              !p.builtin &&
                                f.jsx("button", {
                                  type: "button",
                                  "aria-label": `Delete preset ${p.name}`,
                                  onClick: () => deleteCustomPreset(p.id),
                                  style: { color: "var(--ink-muted)", padding: "2px" },
                                  children: f.jsx(UiIcon, { name: "x", size: 10 })
                                })
                            ]
                          },
                          p.id
                        )
                      )
                    }),
                    savingPreset &&
                      f.jsxs("div", {
                        style: { display: "flex", gap: "6px" },
                        children: [
                          f.jsx("input", {
                            type: "text",
                            className: "veo-input",
                            style: { height: "28px", fontSize: "0.74rem" },
                            placeholder: t.presetNamePlaceholder,
                            value: presetName,
                            onChange: (e) => setPresetName(e.target.value),
                            onKeyDown: (e) => e.key === "Enter" && handleSaveCustomPreset()
                          }),
                          f.jsx("button", {
                            type: "button",
                            className: "veo-btn-secondary",
                            style: { height: "28px" },
                            onClick: handleSaveCustomPreset,
                            children: "Save"
                          })
                        ]
                      })
                  ]
                }),

                /* STEP 2A: Categorized Mode Selector (Video vs Image clearly separated) */
                f.jsxs("section", {
                  className: "veo-card",
                  children: [
                    f.jsx("div", {
                      className: "veo-step-header",
                      children: f.jsxs("div", {
                        className: "veo-step-title-wrap",
                        children: [
                          f.jsx("span", {
                            className: "veo-step-num-badge tnum",
                            "data-done": step2Done,
                            "data-warn": activePromptCount > 0 && step2NeedsImgs,
                            children: step2Done ? f.jsx(UiIcon, { name: "check", size: 12 }) : "2"
                          }),
                          f.jsx("span", {
                            style: { fontSize: "0.78rem", fontWeight: 700 },
                            children: t.step2Title
                          })
                        ]
                      })
                    }),
                    f.jsxs("div", {
                      children: [
                        f.jsxs("div", {
                          className: "veo-cat-kicker",
                          children: [f.jsx(UiIcon, { name: "film", size: 12 }), t.catVideo]
                        }),
                        f.jsx("div", {
                          className: "veo-mode-grid",
                          children: videoModeItems.map((m) =>
                            f.jsxs(
                              "button",
                              {
                                type: "button",
                                className: "veo-mode-btn",
                                "data-active": form.mode === m.value,
                                onClick: () => handleModeSelect(m.value),
                                children: [
                                  f.jsx(UiIcon, { name: m.icon, size: 15 }),
                                  f.jsx("span", { children: m.label })
                                ]
                              },
                              m.value
                            )
                          )
                        })
                      ]
                    }),
                    f.jsxs("div", {
                      children: [
                        f.jsxs("div", {
                          className: "veo-cat-kicker",
                          children: [f.jsx(UiIcon, { name: "sparkles", size: 12 }), t.catImage]
                        }),
                        f.jsx("div", {
                          className: "veo-mode-grid",
                          children: imageModeItems.map((m) =>
                            f.jsxs(
                              "button",
                              {
                                type: "button",
                                className: "veo-mode-btn",
                                "data-active": form.mode === m.value,
                                onClick: () => handleModeSelect(m.value),
                                children: [
                                  f.jsx(UiIcon, { name: m.icon, size: 15 }),
                                  f.jsx("span", { children: m.label })
                                ]
                              },
                              m.value
                            )
                          )
                        })
                      ]
                    }),
                    activeModeDesc &&
                      f.jsx("p", {
                        style: { fontSize: "0.71rem", color: "var(--ink-secondary)", lineHeight: 1.4 },
                        children: activeModeDesc
                      })
                  ]
                }),

                f.jsxs("section", {
                  className: "veo-card",
                  children: [
                    f.jsxs("div", {
                      className: "veo-card-header",
                      style: { flexWrap: "wrap", rowGap: "6px" },
                      children: [
                        f.jsxs("div", {
                          className: "veo-card-title",
                          children: [
                            f.jsx(UiIcon, { name: "fileText", size: 14, style: { color: "var(--accent-primary)" } }),
                            f.jsx("span", { children: t.promptsSection }),
                            f.jsx("span", {
                              className: "veo-badge tnum",
                              children:
                                activePromptCount !== totalParsedCount
                                  ? `${activePromptCount}/${totalParsedCount}`
                                  : totalParsedCount
                            })
                          ]
                        }),
                        f.jsxs("div", {
                          style: { display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" },
                          children: [
                            isPro && f.jsx("div", {
                              className: "veo-segmented",
                              style: { padding: "2px" },
                              children: [
                                ["line", t.splitPerLine],
                                ["paragraph", t.splitBlankLine]
                              ].map(([val, lbl]) =>
                                f.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    className: "veo-seg-item",
                                    style: { height: "22px", fontSize: "0.68rem", padding: "0 7px" },
                                    "data-active": splitMode === val,
                                    onClick: () => onFormChange({ splitMode: val }),
                                    children: lbl
                                  },
                                  val
                                )
                              )
                            }),
                            f.jsx("input", { ref: txtInputRef, type: "file", accept: ".txt", hidden: true, onChange: handleTxtUpload }),
                            f.jsx("input", { ref: csvInputRef, type: "file", accept: ".csv,.xlsx", hidden: true, onChange: handleSheetUpload }),
                            f.jsxs("button", {
                              type: "button",
                              className: "veo-btn-secondary",
                              style: { height: "26px", padding: "0 7px" },
                              onClick: () => txtInputRef.current?.click(),
                              title: t.uploadTxt,
                              children: [f.jsx(UiIcon, { name: "upload", size: 11 }), ".txt"]
                            }),
                            f.jsxs("button", {
                              type: "button",
                              className: "veo-btn-secondary",
                              style: { height: "26px", padding: "0 7px" },
                              onClick: () => csvInputRef.current?.click(),
                              title: t.uploadCsv,
                              children: [f.jsx(UiIcon, { name: "table", size: 11 }), ".xlsx"]
                            })
                          ]
                        })
                      ]
                    }),

                    pendingImport &&
                      f.jsxs("div", {
                        className: "veo-conflict-bar",
                        role: "alert",
                        children: [
                          f.jsx("span", {
                            style: { fontWeight: 600, color: "var(--status-cooldown-fg)" },
                            children: itp(t.importConflictPrompt, { n: pendingImport.items.length })
                          }),
                          f.jsxs("div", {
                            style: { display: "flex", gap: "5px" },
                            children: [
                              f.jsx("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px", borderColor: "var(--accent-primary)", color: "var(--accent-primary)" },
                                onClick: () => resolveImportConflict("append"),
                                children: itp(t.importAppendBtn, { n: pendingImport.items.length })
                              }),
                              f.jsx("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px" },
                                onClick: () => resolveImportConflict("replace"),
                                children: t.importReplaceBtn
                              }),
                              f.jsx("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px" },
                                onClick: () => setPendingImport(null),
                                children: t.cancelBtn
                              })
                            ]
                          })
                        ]
                      }),

                    usesImages &&
                      f.jsxs("div", {
                        style: { display: "flex", flexDirection: "column", gap: "8px" },
                        children: [
                          missingCachedImagesMeta.length > 0 &&
                            images.length === 0 &&
                            f.jsxs("div", {
                              className: "veo-conflict-bar",
                              role: "alert",
                              children: [
                                f.jsx("span", {
                                  children: itp(t.reattachImagesAlert, {
                                    n: missingCachedImagesMeta.length,
                                    names: missingCachedImagesMeta
                                      .slice(0, 2)
                                      .map((m) => m.name)
                                      .join(", ")
                                  })
                                }),
                                f.jsx("button", {
                                  type: "button",
                                  className: "veo-btn-secondary",
                                  style: { height: "24px" },
                                  onClick: () => imgInputRef.current?.click(),
                                  children: t.addButton
                                })
                              ]
                            }),

                          f.jsxs("div", {
                            className: "veo-label-row",
                            children: [
                              f.jsx("span", {
                                className: "veo-label",
                                children: isIngredients
                                  ? t.ingredientImages
                                  : form.mode === "imageToImage"
                                  ? t.referenceImages
                                  : t.frameImages
                              }),
                              f.jsxs("div", {
                                style: { display: "flex", alignItems: "center", gap: "6px" },
                                children: [
                                  pairingSummaryText &&
                                    f.jsx("span", {
                                      className: "veo-chip tnum",
                                      style: { height: "20px", fontSize: "0.64rem" },
                                      "data-tone": pairing.type === "exact" ? "completed" : "cooldown",
                                      children: pairingSummaryText
                                    }),
                                  images.length > 1 &&
                                    f.jsxs("select", {
                                      value: sortOrder,
                                      onChange: (e) => changeSortOrder(e.target.value),
                                      className: "veo-select",
                                      style: { height: "24px", fontSize: "0.7rem", width: "auto", paddingInlineEnd: "20px" },
                                      children: [
                                        f.jsx("option", { value: "custom", children: t.sortCustom }),
                                        f.jsx("option", { value: "name-asc", children: t.sortNameAsc }),
                                        f.jsx("option", { value: "name-desc", children: t.sortNameDesc })
                                      ]
                                    }),
                                  images.length > 0 &&
                                    f.jsx("button", {
                                      type: "button",
                                      onClick: clearAllImages,
                                      style: { fontSize: "0.7rem", color: "var(--status-error-fg)", fontWeight: 600 },
                                      children: t.clearAll
                                    })
                                ]
                              })
                            ]
                          }),

                          f.jsx("div", {
                            className: "veo-dropzone",
                            "data-drag": isDropActive,
                            onDragOver: (e) => {
                              e.preventDefault();
                              setIsDropActive(true);
                            },
                            onDragLeave: () => setIsDropActive(false),
                            onDrop: (e) => {
                              e.preventDefault();
                              setIsDropActive(false);
                              if (e.dataTransfer.files?.length) ingestImageFiles(e.dataTransfer.files);
                            },
                            children:
                              images.length === 0
                                ? f.jsxs("button", {
                                    type: "button",
                                    onClick: () => imgInputRef.current?.click(),
                                    style: {
                                      width: "100%",
                                      padding: "12px 8px",
                                      display: "flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      gap: "4px",
                                      color: "var(--ink-muted)"
                                    },
                                    children: [
                                      f.jsx(UiIcon, { name: "image", size: 18 }),
                                      f.jsx("span", { style: { fontSize: "0.75rem", fontWeight: 500, color: "var(--ink-secondary)" }, children: t.dropImagesHere }),
                                      f.jsx("span", { style: { fontSize: "0.66rem" }, children: t.dropImagesFormats })
                                    ]
                                  })
                                : f.jsxs("div", {
                                    className: "veo-thumb-grid",
                                    children: [
                                      images.map((img, idx) =>
                                        f.jsxs(
                                          "div",
                                          {
                                            className: "veo-thumb",
                                            "data-thumb-id": img.id,
                                            tabIndex: 0,
                                            draggable: true,
                                            "data-dragging": dragIdx === idx,
                                            "data-drag-over": dragOverIdx === idx && dragIdx !== idx,
                                            onKeyDown: (e) => {
                                              if (e.altKey && e.key === "ArrowLeft") {
                                                e.preventDefault();
                                                moveImageByOffset(idx, -1);
                                              } else if (e.altKey && e.key === "ArrowRight") {
                                                e.preventDefault();
                                                moveImageByOffset(idx, 1);
                                              }
                                            },
                                            onDragStart: (e) => {
                                              setDragIdx(idx);
                                              e.dataTransfer.effectAllowed = "move";
                                            },
                                            onDragOver: (e) => {
                                              e.preventDefault();
                                              setDragOverIdx(idx);
                                            },
                                            onDrop: () => handleDropReorder(idx),
                                            onDragEnd: () => {
                                              setDragIdx(null);
                                              setDragOverIdx(null);
                                            },
                                            children: [
                                              f.jsx("img", { src: img.preview, alt: img.file.name, loading: "lazy" }),
                                              f.jsx("span", { className: "veo-thumb-idx tnum", children: idx + 1 }),
                                              f.jsx("button", {
                                                type: "button",
                                                className: "veo-thumb-del",
                                                onClick: () => removeImageAt(idx),
                                                "aria-label": `Remove image ${idx + 1} of ${images.length}: ${img.file.name}`,
                                                children: f.jsx(UiIcon, { name: "x", size: 10 })
                                              }),
                                              images.length > 1 &&
                                                f.jsxs("div", {
                                                  className: "veo-thumb-nav",
                                                  children: [
                                                    f.jsx("button", {
                                                      type: "button",
                                                      "data-move-dir": "prev",
                                                      className: "veo-thumb-move-btn",
                                                      disabled: idx === 0,
                                                      onClick: () => moveImageByOffset(idx, -1, "prev"),
                                                      "aria-label": `Move image ${idx + 1} of ${images.length} earlier: ${img.file.name}`,
                                                      children: f.jsx(UiIcon, { name: "chevronLeft", size: 11 })
                                                    }),
                                                    f.jsx("button", {
                                                      type: "button",
                                                      "data-move-dir": "next",
                                                      className: "veo-thumb-move-btn",
                                                      disabled: idx === images.length - 1,
                                                      onClick: () => moveImageByOffset(idx, 1, "next"),
                                                      "aria-label": `Move image ${idx + 1} of ${images.length} later: ${img.file.name}`,
                                                      children: f.jsx(UiIcon, { name: "chevronRight", size: 11 })
                                                    })
                                                  ]
                                                })
                                            ]
                                          },
                                          img.id
                                        )
                                      ),
                                      f.jsxs("button", {
                                        type: "button",
                                        onClick: () => imgInputRef.current?.click(),
                                        className: "veo-thumb",
                                        style: {
                                          borderStyle: "dashed",
                                          display: "flex",
                                          flexDirection: "column",
                                          alignItems: "center",
                                          justifyContent: "center",
                                          gap: "2px",
                                          color: "var(--ink-muted)",
                                          cursor: "pointer"
                                        },
                                        children: [
                                          f.jsx(UiIcon, { name: "plus", size: 15 }),
                                          f.jsx("span", { style: { fontSize: "0.64rem", fontWeight: 600 }, children: t.addButton })
                                        ]
                                      })
                                    ]
                                  })
                          }),

                          !isIngredients
                            ? f.jsx("div", {
                                className: "veo-choice-grid",
                                children: [
                                  {
                                    value: "startOnly",
                                    label: form.mode === "imageToImage" ? t.oneReferenceImage : t.startFrameOnly,
                                    sub: form.mode === "imageToImage" ? t.oneReferenceImageSub : t.startFrameOnlySub
                                  },
                                  {
                                    value: "startAndEnd",
                                    label: form.mode === "imageToImage" ? t.twoReferenceImages : t.startAndEndFrame,
                                    sub: form.mode === "imageToImage" ? t.twoReferenceImagesSub : t.startAndEndFrameSub
                                  }
                                ].map((opt) =>
                                  f.jsxs(
                                    "button",
                                    {
                                      type: "button",
                                      className: "veo-choice-card",
                                      "data-active": form.frameProcessingMode === opt.value,
                                      onClick: () => onFormChange({ frameProcessingMode: opt.value }),
                                      children: [
                                        f.jsx("div", { className: "veo-choice-top", children: opt.label }),
                                        f.jsx("div", { className: "veo-choice-sub", children: opt.sub })
                                      ]
                                    },
                                    opt.value
                                  )
                                )
                              })
                            : f.jsxs("div", {
                                className: "veo-field",
                                children: [
                                  f.jsx("label", { className: "veo-label", children: t.maxImagesPerPrompt }),
                                  f.jsxs("div", {
                                    className: "veo-select-wrap",
                                    children: [
                                      f.jsx("select", {
                                        className: "veo-select",
                                        value: form.maxImagesPerPrompt,
                                        onChange: (e) => onFormChange({ maxImagesPerPrompt: Number(e.target.value) }),
                                        children: [1, 2, 3, 4, 5, 6].map((num) =>
                                          f.jsx(
                                            "option",
                                            {
                                              value: num,
                                              children:
                                                num === 1
                                                  ? t.ingredientCountSingular
                                                  : itp(t.ingredientCountPlural, { n: num })
                                            },
                                            num
                                          )
                                        )
                                      }),
                                      f.jsx(UiIcon, { name: "chevronDown", size: 14, className: "veo-select-chevron" })
                                    ]
                                  })
                                ]
                              }),
                          f.jsx("input", {
                            ref: imgInputRef,
                            type: "file",
                            multiple: true,
                            accept: "image/*",
                            hidden: true,
                            onChange: (e) => {
                              if (e.target.files?.length) ingestImageFiles(e.target.files);
                              e.target.value = "";
                            }
                          })
                        ]
                      }),

                    !isPro &&
                      f.jsx("span", {
                        style: { fontSize: "0.7rem", color: "var(--ink-secondary)" },
                        children: t.simplePromptGuide
                      }),
                    f.jsx("textarea", {
                      className: "veo-textarea",
                      rows: 6,
                      placeholder:
                        splitMode === "line"
                          ? "One prompt per line:\nAerial shot of neon harbor at dusk\nMacro portrait of watchmaker gears"
                          : t.promptTextareaPlaceholder,
                      value: form.promptsText,
                      onChange: (e) => onFormChange({ promptsText: e.target.value })
                    }),

                    showMultilineTrapHint &&
                      f.jsxs("div", {
                        className: "veo-conflict-bar",
                        children: [
                          f.jsx("span", { children: itp(t.multilineDetectHint, { lines: singleLineCount }) }),
                          f.jsx("button", {
                            type: "button",
                            className: "veo-btn-secondary",
                            style: { height: "24px", borderColor: "var(--accent-primary)", color: "var(--accent-primary)" },
                            onClick: () => onFormChange({ splitMode: "line" }),
                            children: itp(t.switchPerLineBtn, { lines: singleLineCount })
                          })
                        ]
                      }),

                    f.jsxs("div", {
                      style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", flexWrap: "wrap" },
                      children: [
                        isPro ? f.jsxs("button", {
                          type: "button",
                          className: "veo-btn-secondary",
                          style: {
                            height: "24px",
                            fontSize: "0.68rem",
                            borderColor: overrides.tools > 0 ? "var(--accent-primary)" : undefined,
                            color: overrides.tools > 0 ? "var(--accent-primary)" : undefined
                          },
                          onClick: () => setOpenBatchTools((v) => !v),
                          children: [
                            f.jsx(UiIcon, { name: "wand", size: 11 }),
                            t.batchToolsTitle,
                            overrides.tools > 0 && f.jsx("span", { className: "veo-override-dot" })
                          ]
                        }) : f.jsx("span", {}),
                        f.jsxs("div", {
                          style: { display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" },
                          children: [
                            totalParsedCount === 0 &&
                              f.jsxs("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px", fontSize: "0.68rem" },
                                onClick: () => {
                                  const sep = splitMode === "line" ? "\n" : "\n\n";
                                  onFormChange({ promptsText: SAMPLE_PROMPTS_LINE.join(sep) });
                                },
                                children: [f.jsx(UiIcon, { name: "sparkles", size: 11 }), t.samplePromptsBtn]
                              }),
                            isPro && totalParsedCount > 0 &&
                              f.jsxs("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px", fontSize: "0.68rem" },
                                onClick: handleStripNumbersInPlace,
                                title: "Strip leading 1., -, * list markers",
                                children: [f.jsx(UiIcon, { name: "hash", size: 11 }), t.stripNumbersBtn]
                              }),
                            totalParsedCount > 1 &&
                              f.jsx("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px", fontSize: "0.68rem" },
                                onClick: handleDedupePrompts,
                                children: t.dedupeBtn
                              }),
                            totalParsedCount > 0 &&
                              f.jsx("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "24px", fontSize: "0.68rem" },
                                onClick: () =>
                                  snapshotAndSetPrompts("", `Cleared ${totalParsedCount} prompt(s).`, {}, {}),
                                children: t.clearPromptsBtn
                              })
                          ]
                        })
                      ]
                    }),

                    openBatchTools &&
                      f.jsxs("div", {
                        className: "veo-well",
                        style: { padding: "10px", display: "flex", flexDirection: "column", gap: "8px" },
                        children: [
                          f.jsxs("div", {
                            style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" },
                            children: [
                              f.jsx(ToggleSwitch, {
                                checked: form.applyStyleWrapper,
                                onChange: (val) => onFormChange({ applyStyleWrapper: val }),
                                label: "Apply Global Style Wrapper"
                              }),
                              f.jsx(ToggleSwitch, {
                                checked: form.autoCleanPrefixes,
                                onChange: (val) => onFormChange({ autoCleanPrefixes: val }),
                                label: "Auto-clean 1./-"
                              })
                            ]
                          }),
                          f.jsxs("div", {
                            className: "veo-field",
                            children: [
                              f.jsx("label", { className: "veo-label", children: t.stylePrefixLabel }),
                              f.jsx("input", {
                                type: "text",
                                className: "veo-input",
                                style: { height: "28px", fontSize: "0.74rem" },
                                placeholder: t.stylePrefixPlaceholder,
                                value: form.stylePrefix,
                                onChange: (e) => onFormChange({ stylePrefix: e.target.value })
                              })
                            ]
                          }),
                          f.jsxs("div", {
                            className: "veo-field",
                            children: [
                              f.jsxs("div", {
                                className: "veo-label-row",
                                style: { flexWrap: "wrap" },
                                children: [
                                  f.jsx("label", { className: "veo-label", children: t.styleSuffixLabel }),
                                  f.jsx("div", {
                                    style: { display: "flex", gap: "4px", flexWrap: "wrap" },
                                    children: STYLE_QUICK_CHIPS.map((chip) =>
                                      f.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          className: "veo-preset-pill",
                                          style: { height: "20px", fontSize: "0.63rem", padding: "0 6px" },
                                          "data-active": form.styleSuffix === chip.suffix,
                                          onClick: () =>
                                            onFormChange({
                                              styleSuffix: form.styleSuffix === chip.suffix ? "" : chip.suffix,
                                              applyStyleWrapper: true
                                            }),
                                          children: chip.label
                                        },
                                        chip.label
                                      )
                                    )
                                  })
                                ]
                              }),
                              f.jsx("input", {
                                type: "text",
                                className: "veo-input",
                                style: { height: "28px", fontSize: "0.74rem" },
                                placeholder: t.styleSuffixPlaceholder,
                                value: form.styleSuffix,
                                onChange: (e) => onFormChange({ styleSuffix: e.target.value })
                              })
                            ]
                          }),
                          f.jsxs("div", {
                            style: { display: "flex", gap: "5px", alignItems: "center" },
                            children: [
                              f.jsx("input", {
                                type: "text",
                                className: "veo-input",
                                style: { height: "28px", fontSize: "0.73rem", flex: 1 },
                                placeholder: t.findPlaceholder,
                                value: findText,
                                onChange: (e) => setFindText(e.target.value)
                              }),
                              f.jsx("input", {
                                type: "text",
                                className: "veo-input",
                                style: { height: "28px", fontSize: "0.73rem", flex: 1 },
                                placeholder: t.replacePlaceholder,
                                value: replaceText,
                                onChange: (e) => setReplaceText(e.target.value)
                              }),
                              f.jsx("button", {
                                type: "button",
                                className: "veo-btn-secondary",
                                style: { height: "28px" },
                                disabled: !findText,
                                onClick: handleBatchReplace,
                                children: t.replaceAllBtn
                              })
                            ]
                          })
                        ]
                      }),

                    isPro && totalParsedCount > 0 &&
                      f.jsxs("div", {
                        className: "veo-well",
                        style: { overflow: "hidden" },
                        children: [
                          f.jsxs("div", {
                            style: {
                              padding: "6px 10px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "6px"
                            },
                            children: [
                              f.jsxs("button", {
                                type: "button",
                                onClick: () => setOpenBatchPreview((v) => !v),
                                "aria-expanded": openBatchPreview,
                                style: {
                                  flex: 1,
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  fontSize: "0.72rem",
                                  fontWeight: 600,
                                  color: "var(--ink-secondary)",
                                  textAlign: "start"
                                },
                                children: [
                                  f.jsx(UiIcon, { name: "listOrdered", size: 13 }),
                                  t.promptList,
                                  f.jsx("span", {
                                    className: "tnum",
                                    style: { color: "var(--ink-muted)", fontWeight: 500 },
                                    children: `(${activePromptCount}/${totalParsedCount})`
                                  }),
                                  f.jsx(UiIcon, {
                                    name: "chevronDown",
                                    size: 13,
                                    style: {
                                      transform: openBatchPreview ? "rotate(180deg)" : "none",
                                      transition: "transform 180ms ease"
                                    }
                                  })
                                ]
                              }),
                              f.jsxs("div", {
                                style: { display: "flex", alignItems: "center", gap: "4px" },
                                children: [
                                  f.jsxs("button", {
                                    type: "button",
                                    className: "veo-btn-secondary",
                                    style: { height: "21px", fontSize: "0.65rem", padding: "0 6px" },
                                    disabled: activePromptCount === 0,
                                    onClick: handleCopyProcessedPayloads,
                                    title: t.copyBatchBtn,
                                    children: [f.jsx(UiIcon, { name: "copy", size: 10 }), t.copyBatchBtn]
                                  }),
                                  f.jsxs("button", {
                                    type: "button",
                                    className: "veo-btn-secondary",
                                    style: { height: "21px", fontSize: "0.65rem", padding: "0 6px" },
                                    disabled: activePromptCount === 0,
                                    onClick: handleExportProcessedTxt,
                                    title: t.exportTxtBtn,
                                    children: [f.jsx(UiIcon, { name: "download", size: 10 }), ".txt"]
                                  })
                                ]
                              })
                            ]
                          }),

                          openBatchPreview &&
                            f.jsxs(f.Fragment, {
                              children: [
                                totalParsedCount > 1 &&
                                  f.jsxs("div", {
                                    className: "veo-preview-toolbar",
                                    children: [
                                      f.jsxs("div", {
                                        style: { display: "flex", gap: "4px", flexWrap: "wrap" },
                                        children: [
                                          Object.keys(skippedIndices).some((k) => skippedIndices[k]) &&
                                            f.jsx("button", {
                                              type: "button",
                                              className: "veo-btn-secondary",
                                              style: { height: "21px", fontSize: "0.65rem", padding: "0 6px" },
                                              onClick: handleEnableAllRows,
                                              children: t.enableAllBtn
                                            }),
                                          f.jsx("button", {
                                            type: "button",
                                            className: "veo-btn-secondary",
                                            style: { height: "21px", fontSize: "0.65rem", padding: "0 6px" },
                                            onClick: handleInvertSkippedRows,
                                            children: t.invertSkipBtn
                                          })
                                        ]
                                      }),
                                      form.mode === "imageToVideo" &&
                                        f.jsxs("div", {
                                          style: { display: "flex", gap: "4px", flexWrap: "wrap" },
                                          children: [
                                            f.jsxs("button", {
                                              type: "button",
                                              className: "veo-btn-secondary",
                                              style: { height: "21px", fontSize: "0.65rem", padding: "0 6px" },
                                              onClick: handleBulkChainReuse,
                                              children: [f.jsx(UiIcon, { name: "link", size: 10 }), t.chainReuseBtn]
                                            }),
                                            Object.values(perRowContinuity).some((v) => v === "reuse") &&
                                              f.jsx("button", {
                                                type: "button",
                                                className: "veo-btn-secondary",
                                                style: { height: "21px", fontSize: "0.65rem", padding: "0 6px" },
                                                onClick: handleBulkAllCreateNew,
                                                children: t.allCreateNewBtn
                                              })
                                          ]
                                        })
                                    ]
                                  }),

                                f.jsx("div", {
                                  style: {
                                    maxHeight: "220px",
                                    overflowY: "auto",
                                    borderTop: "1px solid var(--border-subtle)"
                                  },
                                  children: parsedPrompts.slice(0, 150).map((pText, idx) => {
                                    const isSkipped = !!skippedIndices[idx];
                                    const rowCont = perRowContinuity[idx] || "create-new";
                                    const pairedImg =
                                      usesImages && images.length > 0 && rowCont !== "reuse"
                                        ? images[idx % images.length]
                                        : null;
                                    const finalPreview = composeFinalPrompt(pText, form);

                                    return f.jsxs(
                                      "div",
                                      {
                                        className: "veo-preview-row",
                                        "data-skipped": isSkipped,
                                        children: [
                                          pairedImg
                                            ? f.jsx("img", {
                                                src: pairedImg.preview,
                                                alt: pairedImg.file.name,
                                                title: pairedImg.file.name,
                                                style: {
                                                  width: "24px",
                                                  height: "24px",
                                                  borderRadius: "5px",
                                                  objectFit: "cover",
                                                  flexShrink: 0
                                                }
                                              })
                                            : f.jsx("span", {
                                                className: "tnum",
                                                style: { color: "var(--ink-muted)", fontWeight: 700, minWidth: "2ch" },
                                                children: idx + 1
                                              }),

                                          editingRowIdx === idx
                                            ? f.jsx("input", {
                                                type: "text",
                                                className: "veo-input",
                                                style: { height: "24px", fontSize: "0.72rem", flex: 1 },
                                                autoFocus: true,
                                                value: editingRowVal,
                                                onChange: (e) => setEditingRowVal(e.target.value),
                                                onBlur: () => updatePromptRowAt(idx, editingRowVal),
                                                onKeyDown: (e) => {
                                                  if (e.key === "Enter") updatePromptRowAt(idx, editingRowVal);
                                                  if (e.key === "Escape") setEditingRowIdx(null);
                                                }
                                              })
                                            : f.jsx("span", {
                                                title: `Click to edit · Final payload: ${finalPreview}`,
                                                onClick: () => {
                                                  setEditingRowIdx(idx);
                                                  setEditingRowVal(pText);
                                                },
                                                style: {
                                                  flex: 1,
                                                  minWidth: 0,
                                                  overflow: "hidden",
                                                  textOverflow: "ellipsis",
                                                  whiteSpace: "nowrap",
                                                  cursor: "text",
                                                  textDecoration: isSkipped ? "line-through" : "none"
                                                },
                                                children: finalPreview
                                              }),

                                          form.mode === "imageToVideo" &&
                                            idx > 0 &&
                                            f.jsx("button", {
                                              type: "button",
                                              className: "veo-btn-secondary",
                                              style: {
                                                height: "20px",
                                                padding: "0 5px",
                                                fontSize: "0.62rem",
                                                color: rowCont === "reuse" ? "var(--accent-primary)" : undefined
                                              },
                                              onClick: () =>
                                                setPerRowContinuity((prev) => ({
                                                  ...prev,
                                                  [idx]: rowCont === "reuse" ? "create-new" : "reuse"
                                                })),
                                              title: "Toggle Create new vs Reuse previous generated frame",
                                              children: rowCont === "reuse" ? t.reuse : t.createNew
                                            }),

                                          f.jsx("button", {
                                            type: "button",
                                            "aria-label": "Move row up",
                                            disabled: idx === 0,
                                            onClick: () => movePromptRow(idx, -1),
                                            style: { color: "var(--ink-muted)", display: "flex" },
                                            children: f.jsx(UiIcon, { name: "arrowUp", size: 11 })
                                          }),
                                          f.jsx("button", {
                                            type: "button",
                                            "aria-label": "Move row down",
                                            disabled: idx === parsedPrompts.length - 1,
                                            onClick: () => movePromptRow(idx, 1),
                                            style: { color: "var(--ink-muted)", display: "flex" },
                                            children: f.jsx(UiIcon, { name: "arrowDown", size: 11 })
                                          }),
                                          f.jsx("button", {
                                            type: "button",
                                            onClick: () =>
                                              setSkippedIndices((prev) => ({ ...prev, [idx]: !prev[idx] })),
                                            style: {
                                              fontSize: "0.63rem",
                                              fontWeight: 600,
                                              color: isSkipped ? "var(--status-cooldown-fg)" : "var(--ink-muted)"
                                            },
                                            children: t.skipRowLabel
                                          }),
                                          f.jsx("button", {
                                            type: "button",
                                            "aria-label": "Remove prompt row",
                                            style: { color: "var(--ink-muted)", display: "flex" },
                                            onClick: () => deletePromptRowAt(idx),
                                            children: f.jsx(UiIcon, { name: "x", size: 12 })
                                          })
                                        ]
                                      },
                                      idx
                                    );
                                  })
                                })
                              ]
                            })
                        ]
                      })
                  ]
                })
              ]
            }),

            /* RIGHT COLUMN */
            f.jsxs("div", {
              className: "veo-studio-col",
              children: [
                !isCharacterCreate &&
                  !isAgent &&
                  f.jsxs("section", {
                    className: "veo-card",
                    children: [
                      f.jsx("div", {
                        className: "veo-step-header",
                        children: f.jsxs("div", {
                          className: "veo-step-title-wrap",
                          children: [
                            f.jsx("span", {
                              className: "veo-step-num-badge tnum",
                              "data-done": true,
                              children: "3"
                            }),
                            f.jsx("span", {
                              style: { fontSize: "0.78rem", fontWeight: 700 },
                              children: t.step3Title
                            })
                          ]
                        })
                      }),

                      f.jsxs("div", {
                        className: "veo-field",
                        children: [
                          f.jsx("label", { className: "veo-label", children: t.modelLabel }),
                          f.jsxs("div", {
                            className: "veo-select-wrap",
                            children: [
                              f.jsx("select", {
                                className: "veo-select",
                                value: form.model,
                                onChange: handleModelChange,
                                children: availableModels.map((mdl) => {
                                  const locked = ULTRA_ONLY_MODELS.includes(mdl) && subscription !== "ultra";
                                  const sunset = !locked ? MODEL_SUNSET_TAG[mdl] : null;
                                  return f.jsx(
                                    "option",
                                    {
                                      value: mdl,
                                      disabled: locked,
                                      children: `${mdl}${sunset ? ` (Until ${sunset})` : ""}`
                                    },
                                    mdl
                                  );
                                })
                              }),
                              f.jsx(UiIcon, { name: "chevronDown", size: 14, className: "veo-select-chevron" })
                            ]
                          })
                        ]
                      }),

                      f.jsxs("div", {
                        style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" },
                        children: [
                          f.jsxs("div", {
                            className: "veo-field",
                            children: [
                              f.jsx("label", { className: "veo-label", children: t.aspectRatio }),
                              f.jsxs("div", {
                                className: "veo-select-wrap",
                                children: [
                                  f.jsx("select", {
                                    className: "veo-select ltr-island",
                                    value: form.aspectRatio,
                                    onChange: (e) => onFormChange({ aspectRatio: e.target.value }),
                                    children: availableRatios.map((ratio) =>
                                      f.jsx("option", { value: ratio, children: formatRatioLabel(ratio) }, ratio)
                                    )
                                  }),
                                  f.jsx(UiIcon, { name: "chevronDown", size: 14, className: "veo-select-chevron" })
                                ]
                              })
                            ]
                          }),
                          f.jsxs("div", {
                            className: "veo-field",
                            children: [
                              f.jsx("label", { className: "veo-label", children: t.outputsPerPrompt }),
                              f.jsx("div", {
                                className: "veo-segmented",
                                children: [1, 2, 3, 4].map((cnt) =>
                                  f.jsx(
                                    "button",
                                    {
                                      type: "button",
                                      className: "veo-seg-item tnum",
                                      "data-active": form.outputCount === cnt,
                                      onClick: () => {
                                        if (form.model === "Nano Banana Pro" && cnt > 1) {
                                          pushToast({ id: "nbp-1", tone: "warn", text: t.outputRestrictionToast });
                                          onFormChange({ outputCount: 1 });
                                          return;
                                        }
                                        onFormChange({ outputCount: cnt });
                                      },
                                      children: cnt
                                    },
                                    cnt
                                  )
                                )
                              })
                            ]
                          })
                        ]
                      }),

                      !isVideo &&
                        form.model === THINKING_MODEL &&
                        f.jsxs("div", {
                          className: "veo-field",
                          children: [
                            f.jsx("label", { className: "veo-label", children: t.thinkingLevel }),
                            f.jsx("div", {
                              className: "veo-segmented",
                              children: [
                                ["low", t.thinkingLow],
                                ["medium", t.thinkingMedium],
                                ["high", t.thinkingHigh]
                              ].map(([val, lbl]) =>
                                f.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    className: "veo-seg-item",
                                    "data-active": form.thinkingLevel === val,
                                    onClick: () => onFormChange({ thinkingLevel: val }),
                                    children: lbl
                                  },
                                  val
                                )
                              )
                            })
                          ]
                        }),

                      isVideo &&
                        isOmniModel(form.model) &&
                        f.jsxs("div", {
                          className: "veo-field",
                          children: [
                            f.jsx("label", { className: "veo-label", children: t.videoResolution }),
                            f.jsx("div", {
                              className: "veo-segmented",
                              children: ["360p", "720p"].map((res) =>
                                f.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    className: "veo-seg-item ltr-island",
                                    "data-active": form.videoResolution === res,
                                    onClick: () => onFormChange({ videoResolution: res }),
                                    children: res
                                  },
                                  res
                                )
                              )
                            })
                          ]
                        }),

                      form.model === "Omni 1.2 Flash" &&
                        f.jsxs("div", {
                          className: "veo-field",
                          children: [
                            f.jsxs("div", {
                              className: "veo-label-row",
                              children: [
                                f.jsx("label", { className: "veo-label", children: t.omniFlashDuration }),
                                f.jsxs("span", {
                                  className: "tnum",
                                  style: { fontSize: "0.75rem", fontWeight: 700, color: "var(--accent-primary)" },
                                  children: [form.omniFlashDuration, "s"]
                                })
                              ]
                            }),
                            f.jsx("input", {
                              type: "range",
                              min: OMNI_12_MIN,
                              max: OMNI_12_MAX,
                              step: 1,
                              value: form.omniFlashDuration,
                              onChange: (e) => onFormChange({ omniFlashDuration: Number(e.target.value) }),
                              className: "veo-range",
                              style: {
                                "--progress": `${((form.omniFlashDuration - OMNI_12_MIN) / (OMNI_12_MAX - OMNI_12_MIN)) * 100}%`
                              }
                            })
                          ]
                        }),

                      form.model === "Omni 1.1 Flash" &&
                        f.jsxs("div", {
                          className: "veo-field",
                          children: [
                            f.jsx("label", { className: "veo-label", children: t.omniFlashDuration }),
                            f.jsx("div", {
                              className: "veo-segmented",
                              children: OMNI_11_DURATIONS.map((sec) =>
                                f.jsx(
                                  "button",
                                  {
                                    type: "button",
                                    className: "veo-seg-item tnum",
                                    "data-active": form.omniFlashDuration === sec,
                                    onClick: () => onFormChange({ omniFlashDuration: sec }),
                                    children: `${sec}s`
                                  },
                                  sec
                                )
                              )
                            })
                          ]
                        }),

                      f.jsxs("div", {
                        className: "veo-field",
                        children: [
                          f.jsxs("div", {
                            className: "veo-label-row",
                            children: [
                              f.jsx("label", { className: "veo-label", children: t.downloadQuality }),
                              f.jsx(ToggleSwitch, {
                                checked: isAutoDownloadOn,
                                onChange: toggleAutoDownload,
                                label: t.autoDownloadSwitch
                              })
                            ]
                          }),
                          !isAutoDownloadOn &&
                            f.jsxs("div", {
                              className: "veo-nodl-banner",
                              children: [
                                f.jsx(UiIcon, { name: "cloudOff", size: 16, style: { color: "var(--accent-primary)", flexShrink: 0 } }),
                                f.jsx("span", { children: t.noDownloadActiveHint })
                              ]
                            }),
                          f.jsx("div", {
                            className: "veo-choice-grid",
                            children: availableQualities.map((q) => {
                              const active = form.downloadQuality === q.value;
                              const isNoDlCard = q.value === "no-download";
                              return f.jsxs(
                                "button",
                                {
                                  type: "button",
                                  className: "veo-choice-card",
                                  style: isNoDlCard && isVideo ? { gridColumn: "1 / -1" } : undefined,
                                  "data-active": active,
                                  onClick: () => onFormChange({ downloadQuality: q.value }),
                                  children: [
                                    f.jsxs("div", {
                                      className: "veo-choice-top",
                                      children: [
                                        f.jsxs("span", {
                                          style: { display: "inline-flex", alignItems: "center", gap: "5px" },
                                          children: [
                                            q.icon && f.jsx(UiIcon, { name: q.icon, size: 13 }),
                                            q.label
                                          ]
                                        }),
                                        active && f.jsx(UiIcon, { name: "check", size: 13 })
                                      ]
                                    }),
                                    f.jsx("span", { className: "veo-choice-sub", children: q.sub })
                                  ]
                                },
                                q.value
                              );
                            })
                          })
                        ]
                      })
                    ]
                  }),

                (isPro || overrides.continuity > 0) && (CHARACTER_MODES.includes(form.mode) || isVideo) &&
                  f.jsxs("section", {
                    className: "veo-disclosure",
                    "data-open": openContinuity,
                    children: [
                      f.jsxs("button", {
                        type: "button",
                        className: "veo-disclosure-trigger",
                        "aria-expanded": openContinuity,
                        onClick: () => setOpenContinuity((v) => !v),
                        children: [
                          f.jsxs("span", {
                            className: "veo-card-title",
                            children: [
                              f.jsx(UiIcon, { name: "layers", size: 14, style: { color: "var(--ink-secondary)" } }),
                              t.continuityTitle,
                              overrides.continuity > 0 && f.jsx("span", { className: "veo-override-dot" })
                            ]
                          }),
                          f.jsxs("div", {
                            style: { display: "flex", alignItems: "center", gap: "6px" },
                            children: [
                              f.jsx("span", {
                                className: "veo-disclosure-summary",
                                style:
                                  overrides.continuity > 0
                                    ? { borderColor: "var(--accent-soft-border)", color: "var(--accent-primary)" }
                                    : undefined,
                                children: continuitySummary
                              }),
                              f.jsx(UiIcon, { name: "chevronDown", size: 14, className: "veo-chevron" })
                            ]
                          })
                        ]
                      }),
                      f.jsx("div", {
                        className: "veo-accordion-grid",
                        children: f.jsx("div", {
                          className: "veo-accordion-inner",
                          children: f.jsxs("div", {
                            className: "veo-accordion-body",
                            children: [
                              CHARACTER_MODES.includes(form.mode) &&
                                f.jsxs("div", {
                                  className: "veo-field",
                                  children: [
                                    f.jsx("label", { className: "veo-label", children: t.charactersLabel }),
                                    f.jsx("input", {
                                      type: "text",
                                      className: "veo-input",
                                      placeholder: t.charactersPlaceholder,
                                      value: form.characterNames,
                                      onChange: (e) => onFormChange({ characterNames: e.target.value })
                                    })
                                  ]
                                }),
                              isVideo &&
                                f.jsxs("div", {
                                  className: "veo-field",
                                  children: [
                                    f.jsx("label", { className: "veo-label", children: t.sceneLabel }),
                                    f.jsx("input", {
                                      type: "text",
                                      className: "veo-input",
                                      placeholder: t.scenePlaceholder,
                                      value: form.sceneName,
                                      onChange: (e) => onFormChange({ sceneName: e.target.value })
                                    }),
                                    form.sceneName.trim() !== "" &&
                                      f.jsx("div", {
                                        style: { marginTop: "4px" },
                                        children: f.jsx(ToggleSwitch, {
                                          checked: form.downloadScene,
                                          onChange: (val) => onFormChange({ downloadScene: val }),
                                          label: t.sceneDownload
                                        })
                                      })
                                  ]
                                })
                            ]
                          })
                        })
                      })
                    ]
                  }),

                f.jsxs("section", {
                  className: "veo-disclosure",
                  "data-open": openPacing,
                  children: [
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-disclosure-trigger",
                      "aria-expanded": openPacing,
                      onClick: () => setOpenPacing((v) => !v),
                      children: [
                        f.jsxs("span", {
                          className: "veo-card-title",
                          children: [
                            f.jsx(UiIcon, { name: "timer", size: 14, style: { color: "var(--ink-secondary)" } }),
                            t.advancedTimingTitle,
                            overrides.pacing > 0 && f.jsx("span", { className: "veo-override-dot" })
                          ]
                        }),
                        f.jsxs("div", {
                          style: { display: "flex", alignItems: "center", gap: "6px" },
                          children: [
                            f.jsx("span", {
                              className: "veo-disclosure-summary tnum ltr-island",
                              style:
                                overrides.pacing > 0
                                  ? { borderColor: "var(--accent-soft-border)", color: "var(--accent-primary)" }
                                  : undefined,
                              children: pacingSummary
                            }),
                            f.jsx(UiIcon, { name: "chevronDown", size: 14, className: "veo-chevron" })
                          ]
                        })
                      ]
                    }),
                    f.jsx("div", {
                      className: "veo-accordion-grid",
                      children: f.jsx("div", {
                        className: "veo-accordion-inner",
                        children: f.jsxs("div", {
                          className: "veo-accordion-body",
                          children: [
                            f.jsxs("div", {
                              style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" },
                              children: [
                                f.jsxs("div", {
                                  className: "veo-field",
                                  children: [
                                    f.jsx("label", { className: "veo-label", children: `${t.randomDelay} (s)` }),
                                    f.jsxs("div", {
                                      style: { display: "flex", alignItems: "center", gap: "5px" },
                                      children: [
                                        f.jsx("input", {
                                          type: "number",
                                          min: 0,
                                          className: "veo-input tnum",
                                          style: { textAlign: "center", padding: "0 4px" },
                                          value: form.delayMin,
                                          onChange: (e) => onFormChange({ delayMin: Math.max(0, Number(e.target.value)) })
                                        }),
                                        f.jsx("span", { style: { color: "var(--ink-muted)" }, children: "–" }),
                                        f.jsx("input", {
                                          type: "number",
                                          min: 0,
                                          className: "veo-input tnum",
                                          style: { textAlign: "center", padding: "0 4px" },
                                          value: form.delayMax,
                                          onChange: (e) => onFormChange({ delayMax: Math.max(0, Number(e.target.value)) })
                                        })
                                      ]
                                    })
                                  ]
                                }),
                                f.jsxs("div", {
                                  className: "veo-field",
                                  children: [
                                    f.jsx("label", { className: "veo-label", children: t.maxRetries }),
                                    f.jsx("input", {
                                      type: "number",
                                      min: 1,
                                      max: 10,
                                      className: "veo-input tnum",
                                      value: form.maxRetries,
                                      onChange: (e) => onFormChange({ maxRetries: Math.max(1, Number(e.target.value)) })
                                    })
                                  ]
                                })
                              ]
                            }),
                            f.jsxs("div", {
                              className: "veo-field",
                              children: [
                                f.jsx("label", { className: "veo-label", children: t.saveToFolder }),
                                f.jsx("input", {
                                  type: "text",
                                  className: "veo-input ltr-island",
                                  placeholder: "e.g. veo/{date}_{mode}",
                                  value: form.folderName,
                                  onChange: (e) => onFormChange({ folderName: e.target.value })
                                }),
                                isPro && f.jsx("div", {
                                  className: "veo-token-bar ltr-island",
                                  children: FOLDER_TOKEN_CHIPS.map((tok) =>
                                    f.jsx(
                                      "button",
                                      {
                                        type: "button",
                                        className: "veo-token-chip",
                                        onClick: () => insertFolderToken(tok),
                                        title: `Insert ${tok} token`,
                                        children: `+${tok}`
                                      },
                                      tok
                                    )
                                  )
                                }),
                                f.jsx("div", {
                                  className: "veo-resolved-path ltr-island",
                                  title: `${t.resolvedPathPrefix}${resolvedFolderPreview ? `${resolvedFolderPreview}/` : ""}${startIdxPad}_prompt.${sampleExt}`,
                                  children: `${t.resolvedPathPrefix}${resolvedFolderPreview ? `${resolvedFolderPreview}/` : ""}${startIdxPad}_prompt.${sampleExt}`
                                })
                              ]
                            }),
                            f.jsxs("div", {
                              style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" },
                              children: [
                                f.jsx(ToggleSwitch, {
                                  checked: form.autoChangeFileName,
                                  onChange: (val) => onFormChange({ autoChangeFileName: val }),
                                  label: t.autoRenameFiles
                                }),
                                form.autoChangeFileName &&
                                  f.jsxs("div", {
                                    style: { display: "flex", alignItems: "center", gap: "6px" },
                                    children: [
                                      f.jsx("span", { style: { fontSize: "0.72rem", color: "var(--ink-secondary)" }, children: t.fileNameStartNumber }),
                                      f.jsx("input", {
                                        type: "number",
                                        min: 1,
                                        className: "veo-input tnum",
                                        style: { width: "60px", height: "28px", textAlign: "center" },
                                        value: form.fileNameStartIndex ?? 1,
                                        onChange: (e) => {
                                          const n = parseInt(e.target.value, 10);
                                          onFormChange({ fileNameStartIndex: n >= 1 ? n : 1 });
                                        }
                                      })
                                    ]
                                  })
                              ]
                            })
                          ]
                        })
                      })
                    })
                  ]
                }),

                groupStatus &&
                  f.jsx("section", {
                    className: "veo-card",
                    style: { padding: 0, overflow: "hidden", maxHeight: "310px" },
                    children: f.jsx(QueuePanel, {
                      groupStatus,
                      videoProgress,
                      isRunning,
                      isPaused,
                      elapsedSeconds,
                      onRetryFailed,
                      compact: true
                    })
                  })
              ]
            })
          ]
        })
      }),

      f.jsxs("div", {
        id: "veo-preflight-msg",
        className: "veo-preflight-bar",
        "data-blocked": !isRunning && (!preflight.ok || pairing.type === "cycling"),
        role: "status",
        children: [
          f.jsx("span", {
            style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
            children: !isRunning && !preflight.ok
              ? preflight.reason
              : pairingSummaryText && pairing.type !== "exact"
              ? pairingSummaryText
              : `${form.model} · ${form.aspectRatio} · ${activePromptCount} × ${form.outputCount}${
                  resolvedFolderPreview ? ` · /${resolvedFolderPreview}` : ""
                }${overrides.tools > 0 ? " · +Style" : ""}`
          }),
          activePromptCount > 0 &&
            f.jsxs("span", {
              className: "tnum ltr-island",
              style: { fontWeight: 600, flexShrink: 0 },
              children: [t.estDurationPrefix, " ", formatDurationCompact(estSeconds)]
            })
        ]
      }),

      f.jsx("footer", {
        className: "veo-transport",
        children: !isRunning
          ? canArmOfflineRun
            ? f.jsxs(f.Fragment, {
                children: [
                  f.jsxs("button", {
                    type: "button",
                    className: "veo-btn-connect-outline",
                    onClick: onConnectFlow,
                    children: [f.jsx(UiIcon, { name: "externalLink", size: 13, directional: true }), t.connOpenFlow]
                  }),
                  f.jsxs("button", {
                    type: "button",
                    className: "veo-btn-primary",
                    onClick: onArmOpenAndStart,
                    children: [
                      f.jsx(UiIcon, { name: "zap", size: 14 }),
                      f.jsx("span", { children: `${t.openAndAutoStartBtn} (${activePromptCount})` })
                    ]
                  })
                ]
              })
            : f.jsxs(f.Fragment, {
                children: [
                  !flowConn.isFlowPage &&
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-btn-connect-outline",
                      onClick: onConnectFlow,
                      children: [
                        f.jsx(UiIcon, { name: "externalLink", size: 13, directional: true }),
                        t.connOpenFlow
                      ]
                    }),
                  f.jsxs("button", {
                    type: "button",
                    className: "veo-btn-primary",
                    disabled: !canRunNow,
                    "aria-disabled": !canRunNow,
                    "aria-describedby": "veo-preflight-msg",
                    onClick: () => onStart(),
                    children: [
                      f.jsx(UiIcon, { name: "play", size: 14 }),
                      f.jsx("span", {
                        children: `${t.runAllBtn}${activePromptCount > 0 ? ` (${activePromptCount})` : ""}`
                      }),
                      canRunNow && f.jsx("kbd", { className: "veo-kbd ltr-island", children: "Ctrl+↵" })
                    ]
                  })
                ]
              })
          : f.jsxs(f.Fragment, {
              children: [
                f.jsxs("button", {
                  type: "button",
                  className: "veo-btn-pause",
                  disabled: isCancelling,
                  onClick: isPaused ? onResume : onPause,
                  children: [
                    f.jsx(UiIcon, { name: isPaused ? "play" : "pause", size: 14 }),
                    f.jsx("span", { children: isPaused ? t.resumeBtn : t.pauseBtn })
                  ]
                }),
                !confirmStop
                  ? f.jsxs("button", {
                      type: "button",
                      className: "veo-btn-stop",
                      disabled: isCancelling,
                      onClick: () => setConfirmStop(true),
                      "aria-label": t.stopBtn,
                      children: [
                        f.jsx(UiIcon, { name: "square", size: 13 }),
                        f.jsx("span", { className: "veo-stop-label", children: isCancelling ? t.stoppingBtn : t.stopBtn })
                      ]
                    })
                  : f.jsxs("button", {
                      type: "button",
                      className: "veo-btn-stop",
                      style: { backgroundColor: "var(--status-error-fg)", color: "#ffffff" },
                      onClick: () => {
                        setConfirmStop(false);
                        onCancel();
                      },
                      children: [f.jsx(UiIcon, { name: "alertOctagon", size: 13 }), t.confirmStopLabel]
                    })
              ]
            })
      })
    ]
  });
}

/* ==========================================================================
   SELECTORS CONFIG VIEW
   ========================================================================== */

function SelectorsConfigView({
  activeConfig,
  onSaveSelectors,
  onLoadFromUrl,
  onProbeSelectors,
  onHighlightSelector,
  onExportDiagnostics,
  isFlowConnected,
  pushToast
}) {
  const { t } = useLang();
  const [mode, setMode] = React.useState("fields");
  const [fields, setFields] = React.useState({});
  const [probeResults, setProbeResults] = React.useState({});
  const [probing, setProbing] = React.useState(false);
  const [jsonText, setJsonText] = React.useState("");
  const [jsonErr, setJsonErr] = React.useState(null);
  const [query, setQuery] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [remoteUrl, setRemoteUrl] = React.useState("");
  const [loadingRemote, setLoadingRemote] = React.useState(false);
  const [openRemote, setOpenRemote] = React.useState(false);

  React.useEffect(() => {
    if (activeConfig?.selectors) {
      setFields(activeConfig.selectors);
      setJsonText(JSON.stringify(activeConfig.selectors, null, 2));
    }
  }, [activeConfig]);

  const validateCssSyntax = (sel) => {
    if (!sel || sel.includes("{") || sel.includes(":contains(")) return true;
    try {
      document.createDocumentFragment().querySelector(sel);
      return true;
    } catch {
      return false;
    }
  };

  const handleTestLiveDom = async () => {
    setProbing(true);
    try {
      const report = await onProbeSelectors(fields);
      setProbeResults(report);
      const matched = Object.values(report).filter((r) => r.status === "matched").length;
      pushToast({
        id: "probe-ok",
        tone: "success",
        text: `Probed Flow DOM: ${matched} live elements matched current screen.`
      });
    } catch (err) {
      pushToast({
        id: "probe-err",
        tone: "warn",
        text: err instanceof Error ? err.message : "Live DOM probe unavailable"
      });
    } finally {
      setProbing(false);
    }
  };

  const handleHighlightSingle = async (key, rawSel) => {
    try {
      const res = await onHighlightSelector(key, rawSel);
      setProbeResults((prev) => ({ ...prev, [key]: res }));
      if (res.status === "matched") {
        const visNote =
          res.visibleCount > 0
            ? `${res.visibleCount}/${res.count} visible (<${res.tag || "el"}>)`
            : `Matched ${res.count} element(s), currently hidden in closed menu`;
        pushToast({
          id: "hl-ok",
          tone: res.visibleCount > 0 ? "success" : "warn",
          text: `${key}: ${visNote}`
        });
      } else if (res.status === "template") {
        pushToast({ id: "hl-tpl", tone: "info", text: `${key} is a dynamic template selector.` });
      } else {
        pushToast({ id: "hl-miss", tone: "warn", text: `${key}: 0 elements matched on current Flow screen.` });
      }
    } catch (err) {
      pushToast({
        id: "hl-err",
        tone: "warn",
        text: err instanceof Error ? err.message : "Highlight unavailable"
      });
    }
  };

  const handleSave = async () => {
    let payload;
    if (mode === "json") {
      try {
        payload = JSON.parse(jsonText);
      } catch {
        setJsonErr("Invalid JSON syntax");
        return;
      }
    } else {
      payload = fields;
    }
    setSaving(true);
    try {
      await onSaveSelectors(payload);
      pushToast({ id: "sel-save", tone: "success", text: "DOM selectors saved." });
    } catch (err) {
      pushToast({ id: "sel-err", tone: "error", text: err instanceof Error ? err.message : "Save failed" });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      chrome.storage.local.remove(["cachedConfig", "remoteConfigUrl"], () => {
        chrome.runtime.sendMessage({ type: "INVALIDATE_CONFIG_CACHE" });
        chrome.runtime.sendMessage({ type: "GET_REMOTE_CONFIG" }, (cfg) => {
          if (cfg?.selectors) {
            setFields(cfg.selectors);
            setJsonText(JSON.stringify(cfg.selectors, null, 2));
            setProbeResults({});
          }
        });
      });
      pushToast({ id: "sel-reset", tone: "info", text: "Restored built-in Flow selectors." });
    }
  };

  const handleFetchRemote = async () => {
    if (!remoteUrl.trim()) return;
    setLoadingRemote(true);
    try {
      const cfg = await onLoadFromUrl(remoteUrl.trim());
      if (cfg?.selectors) {
        setFields(cfg.selectors);
        setJsonText(JSON.stringify(cfg.selectors, null, 2));
        pushToast({ id: "sel-remote", tone: "success", text: "Loaded remote selectors." });
      }
    } catch (err) {
      pushToast({
        id: "sel-remote-err",
        tone: "error",
        text: err instanceof Error ? err.message : "Remote fetch failed"
      });
    } finally {
      setLoadingRemote(false);
    }
  };

  const qLower = query.trim().toLowerCase();

  return f.jsxs("div", {
    style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 },
    children: [
      f.jsxs("div", {
        style: {
          padding: "10px var(--frame-pad)",
          borderBottom: "1px solid var(--border-subtle)",
          backgroundColor: "var(--surface-2-card)",
          display: "flex",
          flexDirection: "column",
          gap: "8px"
        },
        children: [
          f.jsxs("div", {
            style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", flexWrap: "wrap" },
            children: [
              f.jsx("div", {
                className: "veo-segmented",
                style: { flex: 1, minWidth: "110px" },
                children: [
                  ["fields", "Fields"],
                  ["json", "JSON"]
                ].map(([id, lbl]) =>
                  f.jsx(
                    "button",
                    {
                      type: "button",
                      className: "veo-seg-item",
                      "data-active": mode === id,
                      onClick: () => {
                        if (id === "json") {
                          setJsonText(JSON.stringify(fields, null, 2));
                          setMode("json");
                        } else {
                          try {
                            const parsed = JSON.parse(jsonText);
                            setFields(parsed);
                            setJsonErr(null);
                            setMode("fields");
                          } catch {
                            setJsonErr("Fix JSON syntax before switching to Fields");
                          }
                        }
                      },
                      children: lbl
                    },
                    id
                  )
                )
              }),
              f.jsxs("button", {
                type: "button",
                className: "veo-btn-secondary",
                disabled: probing || !isFlowConnected,
                onClick: handleTestLiveDom,
                title: isFlowConnected ? "Query selectors on active Google Flow tab" : "Open Flow tab to test",
                children: [f.jsx(UiIcon, { name: "search", size: 12 }), probing ? "Testing..." : "Test Live DOM"]
              }),
              f.jsxs("button", {
                type: "button",
                className: "veo-btn-secondary",
                onClick: handleResetDefaults,
                children: [f.jsx(UiIcon, { name: "undo", size: 12 }), t.resetDefaultsBtn]
              })
            ]
          }),
          mode === "fields" &&
            f.jsx("input", {
              type: "search",
              className: "veo-input",
              placeholder: t.searchSelectorsPlaceholder,
              value: query,
              onChange: (e) => setQuery(e.target.value)
            })
        ]
      }),

      f.jsxs("div", {
        className: "veo-scroll-area",
        style: { display: "flex", flexDirection: "column", gap: "12px" },
        children: [
          mode === "fields"
            ? SELECTOR_GROUPS.map((grp) => {
                const matchingKeys = grp.keys.filter(
                  (k) =>
                    !qLower ||
                    k.toLowerCase().includes(qLower) ||
                    (fields[k] || "").toLowerCase().includes(qLower)
                );
                if (!matchingKeys.length) return null;
                return f.jsxs(
                  "section",
                  {
                    className: "veo-card",
                    children: [
                      f.jsx("span", { className: "veo-section-kicker", children: grp.label }),
                      matchingKeys.map((key) => {
                        const val = fields[key] ?? "";
                        const valid = validateCssSyntax(val);
                        const probe = probeResults[key];
                        const isTemplate = val.includes("{") || val.includes(":contains(");
                        return f.jsxs(
                          "div",
                          {
                            className: "veo-field",
                            children: [
                              f.jsxs("div", {
                                className: "veo-label-row",
                                children: [
                                  f.jsx("label", {
                                    className: "veo-label ltr-island",
                                    style: { fontFamily: "var(--font-mono)", color: "var(--ink-code)" },
                                    children: key
                                  }),
                                  !valid
                                    ? f.jsx("span", {
                                        style: { fontSize: "0.66rem", color: "var(--status-error-fg)" },
                                        children: "Syntax error"
                                      })
                                    : probe &&
                                      f.jsx("span", {
                                        className: "veo-chip tnum",
                                        style: { height: "18px", fontSize: "0.62rem" },
                                        "data-tone":
                                          probe.status === "matched"
                                            ? "completed"
                                            : probe.status === "template"
                                            ? "idle"
                                            : "cooldown",
                                        children:
                                          probe.status === "matched"
                                            ? `Matched (${probe.count})`
                                            : probe.status === "template"
                                            ? "Dynamic"
                                            : "0 on view"
                                      })
                                ]
                              }),
                              f.jsxs("div", {
                                style: { display: "flex", gap: "6px", alignItems: "center" },
                                children: [
                                  f.jsx("input", {
                                    type: "text",
                                    spellCheck: false,
                                    className: "veo-input ltr-island",
                                    style: {
                                      flex: 1,
                                      fontFamily: "var(--font-mono)",
                                      fontSize: "0.73rem",
                                      borderColor: valid ? undefined : "var(--status-error-fg)"
                                    },
                                    value: val,
                                    title: SELECTOR_DESCRIPTIONS[key] || key,
                                    onChange: (e) =>
                                      setFields((prev) => ({ ...prev, [key]: e.target.value }))
                                  }),
                                  !isTemplate &&
                                    f.jsx("button", {
                                      type: "button",
                                      className: "veo-icon-btn",
                                      style: { height: "var(--control-h)", width: "var(--control-h)", flexShrink: 0 },
                                      disabled: !isFlowConnected || !valid,
                                      onClick: () => handleHighlightSingle(key, val),
                                      title: isFlowConnected ? `${t.locateDomBtn}: ${key}` : "Open Google Flow to highlight",
                                      "aria-label": `${t.locateDomBtn}: ${key}`,
                                      children: f.jsx(UiIcon, { name: "crosshair", size: 13 })
                                    })
                                ]
                              })
                            ]
                          },
                          key
                        );
                      })
                    ]
                  },
                  grp.label
                );
              })
            : f.jsxs("section", {
                className: "veo-card",
                children: [
                  f.jsx("textarea", {
                    className: "veo-textarea ltr-island",
                    style: { minHeight: "280px" },
                    spellCheck: false,
                    value: jsonText,
                    onChange: (e) => {
                      setJsonText(e.target.value);
                      setJsonErr(null);
                      try {
                        const obj = JSON.parse(e.target.value);
                        if (obj && typeof obj === "object") setFields(obj);
                      } catch {
                        setJsonErr("Invalid JSON");
                      }
                    }
                  }),
                  jsonErr &&
                    f.jsx("p", {
                      style: { fontSize: "0.74rem", color: "var(--status-error-fg)", fontWeight: 600 },
                      children: jsonErr
                    })
                ]
              }),

          f.jsxs("section", {
            className: "veo-disclosure",
            "data-open": openRemote,
            children: [
              f.jsxs("button", {
                type: "button",
                className: "veo-disclosure-trigger",
                onClick: () => setOpenRemote((v) => !v),
                children: [
                  f.jsxs("span", {
                    className: "veo-card-title",
                    children: [f.jsx(UiIcon, { name: "globe", size: 14 }), "Load Remote HTTPS Config"]
                  }),
                  f.jsx(UiIcon, { name: "chevronDown", size: 14, className: "veo-chevron" })
                ]
              }),
              f.jsx("div", {
                className: "veo-accordion-grid",
                children: f.jsx("div", {
                  className: "veo-accordion-inner",
                  children: f.jsxs("div", {
                    className: "veo-accordion-body",
                    children: [
                      f.jsx("input", {
                        type: "url",
                        className: "veo-input ltr-island",
                        placeholder: "https://example.com/flow-selectors.json",
                        value: remoteUrl,
                        onChange: (e) => setRemoteUrl(e.target.value)
                      }),
                      f.jsx("button", {
                        type: "button",
                        className: "veo-btn-secondary",
                        disabled: loadingRemote || !remoteUrl.trim(),
                        onClick: handleFetchRemote,
                        children: loadingRemote ? "Fetching..." : "Fetch Selectors"
                      })
                    ]
                  })
                })
              })
            ]
          })
        ]
      }),

      f.jsxs("footer", {
        className: "veo-transport",
        children: [
          f.jsxs("button", {
            type: "button",
            className: "veo-btn-secondary",
            style: { height: "38px", padding: "0 11px" },
            onClick: () => onExportDiagnostics(probeResults),
            title: t.exportDiagBtn,
            children: [f.jsx(UiIcon, { name: "activity", size: 14 }), "Diagnostics"]
          }),
          f.jsxs("button", {
            type: "button",
            className: "veo-btn-primary",
            disabled: saving || !!jsonErr,
            onClick: handleSave,
            children: [
              f.jsx(UiIcon, { name: "check", size: 15 }),
              saving ? "Saving..." : "Save Selectors"
            ]
          })
        ]
      })
    ]
  });
}

/* ==========================================================================
   LOGS CONSOLE
   ========================================================================== */

const LogItemRow = React.memo(function LogItemRow({ entry }) {
  const timeStr = new Date(entry.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  return f.jsxs("div", {
    className: "veo-log-row",
    "data-level": entry.level,
    children: [
      f.jsx("span", { className: "veo-log-time tnum ltr-island", children: timeStr }),
      f.jsx("span", { className: "veo-log-msg", children: entry.message })
    ]
  });
});

function LogsConsoleView({ logs, onClear, pushToast }) {
  const { t, itp } = useLang();
  const [levelFilter, setLevelFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [autoScroll, setAutoScroll] = React.useState(true);
  const listRef = React.useRef(null);

  const filteredLogs = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((item) => {
      if (levelFilter === "warn" && item.level !== "warn") return false;
      if (levelFilter === "error" && item.level !== "error") return false;
      if (q && !String(item.message || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, levelFilter, search]);

  React.useEffect(() => {
    if (!autoScroll || !listRef.current) return;
    const raf = requestAnimationFrame(() => {
      if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    });
    return () => cancelAnimationFrame(raf);
  }, [filteredLogs.length, autoScroll]);

  const handleCopy = () => {
    if (!filteredLogs.length) return;
    const text = filteredLogs
      .map(
        (item) =>
          `[${new Date(item.timestamp).toISOString()}] ${String(item.level).toUpperCase()} ${item.message}`
      )
      .join("\n");
    navigator.clipboard?.writeText(text).then(() => {
      pushToast({ id: "copy-logs", tone: "success", text: `Copied ${filteredLogs.length} log entries.` });
    });
  };

  return f.jsxs("div", {
    style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 },
    children: [
      f.jsxs("div", {
        style: {
          padding: "8px var(--frame-pad)",
          borderBottom: "1px solid var(--border-subtle)",
          backgroundColor: "var(--surface-2-card)",
          display: "flex",
          flexDirection: "column",
          gap: "7px"
        },
        children: [
          f.jsxs("div", {
            style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", flexWrap: "wrap" },
            children: [
              f.jsx("div", {
                className: "veo-segmented",
                children: [
                  ["all", t.filterAll],
                  ["warn", t.filterWarn],
                  ["error", t.filterError]
                ].map(([id, lbl]) =>
                  f.jsx(
                    "button",
                    {
                      type: "button",
                      className: "veo-seg-item",
                      style: { height: "24px", fontSize: "0.7rem", padding: "0 8px" },
                      "data-active": levelFilter === id,
                      onClick: () => setLevelFilter(id),
                      children: lbl
                    },
                    id
                  )
                )
              }),
              f.jsxs("div", {
                style: { display: "flex", alignItems: "center", gap: "5px" },
                children: [
                  f.jsx("button", {
                    type: "button",
                    className: "veo-btn-secondary",
                    style: {
                      height: "26px",
                      borderColor: autoScroll ? "var(--accent-soft-border)" : undefined,
                      color: autoScroll ? "var(--accent-primary)" : undefined
                    },
                    onClick: () => setAutoScroll((v) => !v),
                    children: "Auto"
                  }),
                  f.jsx("button", {
                    type: "button",
                    className: "veo-icon-btn",
                    style: { width: "26px", height: "26px" },
                    disabled: filteredLogs.length === 0,
                    onClick: handleCopy,
                    title: t.logCopy,
                    "aria-label": t.logCopy,
                    children: f.jsx(UiIcon, { name: "copy", size: 13 })
                  }),
                  f.jsx("button", {
                    type: "button",
                    className: "veo-icon-btn",
                    style: { width: "26px", height: "26px" },
                    disabled: logs.length === 0,
                    onClick: onClear,
                    title: t.logClear,
                    "aria-label": t.logClear,
                    children: f.jsx(UiIcon, { name: "trash", size: 13 })
                  })
                ]
              })
            ]
          }),
          f.jsxs("div", {
            style: { display: "flex", alignItems: "center", gap: "8px" },
            children: [
              f.jsx("input", {
                type: "search",
                className: "veo-input",
                style: { height: "28px", fontSize: "0.74rem" },
                placeholder: t.searchLogsPlaceholder,
                value: search,
                onChange: (e) => setSearch(e.target.value)
              }),
              f.jsx("span", {
                className: "tnum",
                style: { fontSize: "0.68rem", color: "var(--ink-muted)", whiteSpace: "nowrap" },
                children:
                  filteredLogs.length === 1
                    ? t.logEntrySingular
                    : itp(t.logEntriesPlural, { n: filteredLogs.length })
              })
            ]
          })
        ]
      }),
      filteredLogs.length === 0
        ? f.jsxs("div", {
            className: "veo-empty",
            style: { flex: 1 },
            children: [
              f.jsx("div", {
                className: "veo-empty-icon",
                children: f.jsx(UiIcon, { name: "terminal", size: 18 })
              }),
              f.jsx("div", { className: "veo-empty-title", children: t.logEmpty })
            ]
          })
        : f.jsx("div", {
            ref: listRef,
            className: "veo-log-list",
            children: filteredLogs.map((entry, idx) => f.jsx(LogItemRow, { entry }, idx))
          })
    ]
  });
}

/* ==========================================================================
   MODALS
   ========================================================================== */

function QuickGuideModal({ onDismiss }) {
  const { t } = useLang();
  const modalRef = React.useRef(null);
  useModalFocusTrap(modalRef);

  const steps = [
    { title: t.step1Title, body: t.step1OfflineBody },
    { title: t.step2Title, body: t.simplePromptGuide },
    { title: t.step3Title, body: t.noDownloadActiveHint }
  ];

  return f.jsx("div", {
    className: "veo-modal-scrim",
    onClick: onDismiss,
    children: f.jsxs("div", {
      ref: modalRef,
      className: "veo-modal",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "veo-guide-title",
      onClick: (e) => e.stopPropagation(),
      children: [
        f.jsxs("div", {
          className: "veo-modal-header",
          children: [
            f.jsx("div", {
              className: "veo-empty-icon",
              style: { width: "32px", height: "32px", borderRadius: "9px", color: "var(--accent-primary)" },
              children: f.jsx(UiIcon, { name: "sparkles", size: 16 })
            }),
            f.jsxs("div", {
              style: { flex: 1, minWidth: 0 },
              children: [
                f.jsx("div", { id: "veo-guide-title", style: { fontWeight: 700, fontSize: "0.88rem" }, children: t.guideTitle }),
                f.jsx("div", { style: { fontSize: "0.7rem", color: "var(--accent-primary)", fontWeight: 600 }, children: t.welcomeFreeBadge })
              ]
            }),
            f.jsx("button", {
              type: "button",
              className: "veo-icon-btn",
              onClick: onDismiss,
              "aria-label": "Close",
              children: f.jsx(UiIcon, { name: "x", size: 14 })
            })
          ]
        }),
        f.jsx("div", {
          className: "veo-modal-body",
          children: steps.map((st, idx) =>
            f.jsxs(
              "div",
              {
                className: "veo-step-row",
                children: [
                  f.jsx("span", { className: "veo-step-num tnum", children: idx + 1 }),
                  f.jsxs("div", {
                    style: { flex: 1, minWidth: 0 },
                    children: [
                      f.jsx("div", { style: { fontWeight: 600, fontSize: "0.78rem" }, children: st.title }),
                      f.jsx("p", { style: { fontSize: "0.72rem", color: "var(--ink-secondary)", marginTop: "2px" }, children: st.body })
                    ]
                  })
                ]
              },
              idx
            )
          )
        }),
        f.jsx("div", {
          className: "veo-modal-footer",
          children: f.jsx("button", {
            type: "button",
            className: "veo-btn-primary",
            onClick: onDismiss,
            children: t.welcomeGetStarted
          })
        })
      ]
    })
  });
}

function StepAlertModal({ icon, tone = "cooldown", title, subtitle, body, steps, ctaLabel, onDismiss }) {
  const modalRef = React.useRef(null);
  useModalFocusTrap(modalRef);

  return f.jsx("div", {
    className: "veo-modal-scrim",
    onClick: onDismiss,
    children: f.jsxs("div", {
      ref: modalRef,
      className: "veo-modal",
      role: "alertdialog",
      "aria-modal": "true",
      onClick: (e) => e.stopPropagation(),
      children: [
        f.jsxs("div", {
          className: "veo-modal-header",
          children: [
            f.jsx("div", {
              className: "veo-empty-icon",
              style: {
                width: "34px",
                height: "34px",
                borderRadius: "9px",
                color: tone === "error" ? "var(--status-error-fg)" : "var(--status-cooldown-fg)",
                backgroundColor: tone === "error" ? "var(--status-error-bg)" : "var(--status-cooldown-bg)",
                borderColor: tone === "error" ? "var(--status-error-border)" : "var(--status-cooldown-border)"
              },
              children: f.jsx(UiIcon, { name: icon, size: 17 })
            }),
            f.jsxs("div", {
              style: { flex: 1, minWidth: 0 },
              children: [
                f.jsx("div", { style: { fontWeight: 700, fontSize: "0.86rem" }, children: title }),
                subtitle &&
                  f.jsx("div", {
                    style: { fontSize: "0.71rem", color: "var(--ink-secondary)", marginTop: "1px" },
                    children: subtitle
                  })
              ]
            })
          ]
        }),
        f.jsxs("div", {
          className: "veo-modal-body",
          children: [
            body && f.jsx("p", { style: { fontSize: "0.75rem", color: "var(--ink-secondary)" }, children: body }),
            steps &&
              steps.map((txt, idx) =>
                f.jsxs(
                  "div",
                  {
                    className: "veo-step-row",
                    children: [
                      f.jsx("span", { className: "veo-step-num tnum", children: idx + 1 }),
                      f.jsx("div", { style: { fontSize: "0.75rem", alignSelf: "center" }, children: txt })
                    ]
                  },
                  idx
                )
              )
          ]
        }),
        f.jsx("div", {
          className: "veo-modal-footer",
          children: f.jsx("button", {
            type: "button",
            className: "veo-btn-primary",
            onClick: onDismiss,
            children: ctaLabel
          })
        })
      ]
    })
  });
}

function CompletionSummaryModal({ stats, groupStatus, onRetryFailed, onDismiss }) {
  const { t } = useLang();
  const modalRef = React.useRef(null);
  useModalFocusTrap(modalRef);

  const isNoDl = !!stats?.isNoDownload;
  const outOfCredits = !!stats?.outOfCredits;
  const failedCount = stats?.totalTerminalFailed ?? 0;

  const handleExportCsv = () => {
    const rows = [["Index", "Prompt", "Status", "Downloaded", "Lost/Failed"]];
    const previews = groupStatus?.promptPreviews || [];
    previews.forEach((p, idx) => {
      const res = groupStatus?.results?.find((r) => r.index === idx);
      const status = res?.success ? "Completed" : "Failed";
      rows.push([
        String(idx + 1),
        `"${String(p || "").replace(/"/g, '""')}"`,
        status,
        String(res?.outputsDownloaded ?? 0),
        String((res?.unusualActivityLost ?? 0) + (res?.terminalFailedLost ?? 0))
      ]);
    });
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    triggerLocalDownload(csv, `veo-run-report-${Date.now()}.csv`, "text/csv;charset=utf-8;");
  };

  return f.jsx("div", {
    className: "veo-modal-scrim",
    onClick: onDismiss,
    children: f.jsxs("div", {
      ref: modalRef,
      className: "veo-modal",
      role: "dialog",
      "aria-modal": "true",
      onClick: (e) => e.stopPropagation(),
      children: [
        f.jsxs("div", {
          className: "veo-modal-header",
          children: [
            f.jsx("div", {
              className: "veo-empty-icon",
              style: {
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                color: outOfCredits ? "var(--status-cooldown-fg)" : "var(--status-done-fg)",
                backgroundColor: outOfCredits ? "var(--status-cooldown-bg)" : "var(--status-done-bg)",
                borderColor: outOfCredits ? "var(--status-cooldown-border)" : "var(--status-done-border)"
              },
              children: f.jsx(UiIcon, { name: outOfCredits ? "coins" : "checkCircle", size: 18 })
            }),
            f.jsxs("div", {
              style: { flex: 1, minWidth: 0 },
              children: [
                f.jsx("div", {
                  style: { fontWeight: 700, fontSize: "0.88rem" },
                  children: outOfCredits ? t.completionOutOfCreditsTitle : t.completionTitle
                }),
                f.jsx("div", {
                  style: { fontSize: "0.72rem", color: "var(--ink-secondary)" },
                  children: outOfCredits ? t.completionOutOfCreditsSubtitle : t.completionSubtitle
                })
              ]
            })
          ]
        }),

        stats &&
          f.jsxs("div", {
            className: "veo-modal-body",
            children: [
              f.jsxs("div", {
                className: "veo-well",
                style: { padding: "10px 12px", display: "flex", flexDirection: "column", gap: "7px" },
                children: [
                  f.jsx("span", { className: "veo-section-kicker", children: t.completionSessionSummary }),
                  f.jsxs("div", {
                    style: { display: "flex", justifyContent: "space-between", fontSize: "0.76rem" },
                    children: [
                      f.jsx("span", { style: { color: "var(--ink-secondary)" }, children: t.completionTotalExpected }),
                      f.jsx("span", { className: "tnum", style: { fontWeight: 700 }, children: stats.totalExpected })
                    ]
                  }),
                  f.jsxs("div", {
                    style: { display: "flex", justifyContent: "space-between", fontSize: "0.76rem" },
                    children: [
                      f.jsx("span", {
                        style: { color: "var(--ink-secondary)" },
                        children: isNoDl ? t.completionGenerated : t.completionDownloaded
                      }),
                      f.jsx("span", {
                        className: "tnum",
                        style: { fontWeight: 700, color: "var(--status-done-fg)" },
                        children: isNoDl
                          ? stats.totalExpected - stats.totalUnusualActivityLost
                          : stats.totalDownloaded
                      })
                    ]
                  }),
                  stats.totalUnusualActivityLost > 0 &&
                    f.jsxs("div", {
                      style: { display: "flex", justifyContent: "space-between", fontSize: "0.76rem" },
                      children: [
                        f.jsx("span", { style: { color: "var(--ink-secondary)" }, children: t.completionUaLost }),
                        f.jsx("span", {
                          className: "tnum",
                          style: { fontWeight: 700, color: "var(--status-cooldown-fg)" },
                          children: stats.totalUnusualActivityLost
                        })
                      ]
                    }),
                  failedCount > 0 &&
                    f.jsxs("div", {
                      style: { display: "flex", justifyContent: "space-between", fontSize: "0.76rem" },
                      children: [
                        f.jsx("span", { style: { color: "var(--ink-secondary)" }, children: t.completionFailed }),
                        f.jsx("span", {
                          className: "tnum",
                          style: { fontWeight: 700, color: "var(--status-error-fg)" },
                          children: failedCount
                        })
                      ]
                    })
                ]
              }),
              f.jsxs("div", {
                style: { display: "flex", gap: "8px" },
                children: [
                  failedCount > 0 &&
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-btn-secondary",
                      style: { flex: 1, height: "32px" },
                      onClick: onRetryFailed,
                      children: [f.jsx(UiIcon, { name: "refreshCw", size: 13 }), `${t.retryFailedBtn} (${failedCount})`]
                    }),
                  groupStatus?.promptPreviews?.length > 0 &&
                    f.jsxs("button", {
                      type: "button",
                      className: "veo-btn-secondary",
                      style: { flex: 1, height: "32px" },
                      onClick: handleExportCsv,
                      children: [f.jsx(UiIcon, { name: "download", size: 13 }), t.exportCsvBtn]
                    })
                ]
              })
            ]
          }),

        f.jsx("div", {
          className: "veo-modal-footer",
          children: f.jsx("button", {
            type: "button",
            className: "veo-btn-primary",
            onClick: onDismiss,
            children: t.completionClose
          })
        })
      ]
    })
  });
}

/* ==========================================================================
   ROOT APPLICATION SHELL
   ========================================================================== */

function MainApp() {
  const { t, isRtl } = useLang();
  const { theme } = useTheme();
  const { toasts, pushToast, dismissToast } = useToasts();

  const [uxMode, setUxMode] = useChromeStorage("uiExperienceMode", "simple");
  const isProMode = uxMode === "pro";
  const [activeTab, setActiveTab] = React.useState("run");
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [srAnnouncement, setSrAnnouncement] = React.useState("");
  const srSeqRef = React.useRef(0);
  const undoStackRef = React.useRef([]);

  const announcePolite = React.useCallback((message) => {
    srSeqRef.current += 1;
    setSrAnnouncement(`${message}${srSeqRef.current % 2 === 0 ? "\u00A0" : ""}`);
  }, []);

  const [cachedConfig, setCachedConfig] = useChromeStorage("cachedConfig", null);
  const [activeConfig, setActiveConfig] = React.useState(null);

  const engine = useAutomationEngine(pushToast);

  React.useEffect(() => {
    if (cachedConfig) {
      setActiveConfig(cachedConfig);
    } else if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: "GET_REMOTE_CONFIG" }, (cfg) => {
        if (cfg) setActiveConfig(cfg);
      });
    }
  }, [cachedConfig]);

  React.useEffect(() => {
    const tabMeta = [
      { id: "run", label: t.tabControl },
      { id: "queue", label: t.tabQueue },
      { id: "logs", label: t.tabLogs },
      { id: "settings", label: t.tabSelectors }
    ];
    const onKeyDown = (e) => {
      if (e.isComposing) return;
      if (e.key === "Escape") {
        if (guideOpen) setGuideOpen(false);
        else if (engine.showNewProjectDialog) engine.dismissNewProjectDialog();
        else if (engine.showAgreeTermsDialog) engine.dismissAgreeTermsDialog();
        else if (engine.showRateLimitDialog) engine.dismissRateLimitDialog();
        else if (engine.showCompletionDialog) engine.dismissCompletionDialog();
        else if (engine.armedAutoStart) engine.setArmedAutoStart(false);
        return;
      }
      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.getModifierState?.("AltGraph") &&
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        e.preventDefault();
        const nextTab = tabMeta[Number(e.key) - 1];
        if (nextTab) {
          setActiveTab(nextTab.id);
          announcePolite(`Switched to ${nextTab.label} tab`);
          requestAnimationFrame(() => {
            document.getElementById(`veo-tab-${nextTab.id}`)?.focus();
          });
        }
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        (e.key === "z" || e.key === "Z") &&
        engine.form.promptsText.trim() === "" &&
        undoStackRef.current.length > 0
      ) {
        e.preventDefault();
        const restored = undoStackRef.current.pop();
        if (restored !== undefined) {
          const rText = typeof restored === "string" ? restored : restored.text;
          engine.updateForm({ promptsText: rText });
          if (typeof restored === "object") {
            engine.setSkippedIndices(restored.skipped || {});
            engine.setPerRowContinuity(restored.continuity || {});
          }
          announcePolite("Restored cleared prompts.");
          pushToast({ id: "undo-kb", tone: "success", text: "Restored cleared prompts & flags." });
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (!engine.isRunning) engine.startAutomation();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "P" || e.key === "p")) {
        e.preventDefault();
        if (engine.isRunning) {
          if (engine.isPaused) engine.resumeAutomation();
          else engine.pauseAutomation();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideOpen, engine, pushToast, announcePolite, t]);

  const headerStatus =
    engine.isRunning || engine.isCancelling
      ? "running"
      : engine.groupStatus?.status ?? "idle";

  const queueBadgeCount = engine.groupStatus?.totalCount
    ? Math.max(0, (engine.groupStatus.totalCount ?? 0) - (engine.groupStatus.processedCount ?? 0))
    : 0;

  const overrides = countDrawerOverrides(engine.form);

  const handleSaveSelectors = async (selectors) => {
    const next = { version: "custom", selectors };
    await setCachedConfig(next);
    setActiveConfig(next);
    if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: "INVALIDATE_CONFIG_CACHE" });
    }
  };

  const handleLoadRemote = async (url) => {
    const next = await engine.loadRemoteConfig(url);
    if (next) setActiveConfig(next);
    return next;
  };

  const handleExportDiagnostics = (probeResults = {}) => {
    const bundle = engine.buildDiagnosticBundle(activeConfig, probeResults);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    triggerLocalDownload(
      JSON.stringify(bundle, null, 2),
      `veo-automation-diag-${stamp}.json`,
      "application/json;charset=utf-8;"
    );
    pushToast({ id: "diag-exp", tone: "success", text: "Exported sanitized diagnostic bundle (.json)." });
  };

  const handleReloadHistoryPrompts = (promptsList) => {
    const sep = engine.form.splitMode === "line" ? "\n" : "\n\n";
    engine.updateForm({ promptsText: promptsList.join(sep) });
    setActiveTab("run");
    pushToast({ id: "hist-load", tone: "success", text: `Loaded ${promptsList.length} prompts into Studio.` });
  };

  return f.jsxs("div", {
    className: "veo-shell",
    "data-theme": theme,
    dir: isRtl ? "rtl" : "ltr",
    children: [
      f.jsx("div", {
        className: "veo-sr-only",
        role: "status",
        "aria-live": "polite",
        "aria-atomic": "true",
        children: srAnnouncement
      }),

      f.jsx(StudioHeader, {
        status: headerStatus,
        isPaused: engine.isPaused,
        hasOverrides: overrides.total > 0,
        onResetSettings: engine.resetSettingsKeepPrompts,
        onOpenGuide: () => setGuideOpen(true),
        onClearCache: engine.triggerClearCache,
        isClearingCache: engine.isClearingCache,
        onExportDiagnostics: () => handleExportDiagnostics()
      }),
      (activeTab !== "run" || engine.armedAutoStart) &&
        f.jsx(FlowConnectionBanner, {
          flowConn: engine.flowConn,
          armedAutoStart: engine.armedAutoStart,
          onDisarm: () => engine.setArmedAutoStart(false),
          isRunning: engine.isRunning,
          onConnect: engine.focusOrOpenFlow
        }),
      f.jsx(StudioNavbar, {
        activeTab,
        onTabChange: setActiveTab,
        queueCount: queueBadgeCount,
        logCount: engine.logs.length,
        isProMode
      }),

      engine.isRunning &&
        activeTab !== "run" &&
        activeTab !== "queue" &&
        f.jsxs("div", {
          className: "veo-cross-run-strip",
          children: [
            f.jsxs("span", {
              className: "tnum",
              children: [
                engine.isPaused ? t.statusPaused : t.statusRunning,
                ` · ${engine.groupStatus?.processedCount ?? 0}/${engine.groupStatus?.totalCount ?? 0} · ${formatClockMMSS(engine.elapsedSeconds)}`
              ]
            }),
            f.jsxs("div", {
              style: { display: "flex", gap: "6px" },
              children: [
                f.jsx("button", {
                  type: "button",
                  className: "veo-btn-secondary",
                  style: { height: "22px", fontSize: "0.68rem" },
                  onClick: engine.isPaused ? engine.resumeAutomation : engine.pauseAutomation,
                  children: engine.isPaused ? t.resumeBtn : t.pauseBtn
                }),
                f.jsx("button", {
                  type: "button",
                  className: "veo-btn-secondary",
                  style: { height: "22px", fontSize: "0.68rem" },
                  onClick: () => setActiveTab("queue"),
                  children: t.tabQueue
                })
              ]
            })
          ]
        }),

      f.jsxs("main", {
        className: "veo-main",
        children: [
          activeTab === "run" &&
            f.jsx("div", {
              id: "veo-panel-run",
              role: "tabpanel",
              "aria-labelledby": "veo-tab-run",
              className: "veo-tabpanel",
              children: f.jsx(StudioControlView, {
                uxMode,
                onUxModeChange: setUxMode,
                form: engine.form,
                onFormChange: engine.updateForm,
                onResetSettings: engine.resetSettingsKeepPrompts,
                uploadedImageCount: engine.uploadedImageCount,
                restoredFiles: engine.restoredFiles,
                missingCachedImagesMeta: engine.missingCachedImagesMeta,
                skippedIndices: engine.skippedIndices,
                setSkippedIndices: engine.setSkippedIndices,
                perRowContinuity: engine.perRowContinuity,
                setPerRowContinuity: engine.setPerRowContinuity,
                onStart: engine.startAutomation,
                onArmOpenAndStart: engine.armOpenFlowAndStart,
                onCancel: engine.cancelAutomation,
                onPause: engine.pauseAutomation,
                onResume: engine.resumeAutomation,
                onRetryFailed: engine.retryFailedPrompts,
                elapsedSeconds: engine.elapsedSeconds,
                isRunning: engine.isRunning,
                isCancelling: engine.isCancelling,
                isPaused: engine.isPaused,
                flowConn: engine.flowConn,
                onConnectFlow: engine.focusOrOpenFlow,
                onIsolateFlowWindow: engine.isolateFlowWindow,
                subscription: engine.subscription,
                groupStatus: engine.groupStatus,
                videoProgress: engine.videoProgress,
                undoStackRef,
                announcePolite,
                pushToast
              })
            }),
          activeTab === "queue" &&
            f.jsx("div", {
              id: "veo-panel-queue",
              role: "tabpanel",
              "aria-labelledby": "veo-tab-queue",
              className: "veo-tabpanel",
              children: f.jsx(QueuePanel, {
                groupStatus: engine.groupStatus,
                videoProgress: engine.videoProgress,
                isRunning: engine.isRunning,
                isPaused: engine.isPaused,
                elapsedSeconds: engine.elapsedSeconds,
                runHistory: engine.runHistory,
                onClearHistory: engine.clearRunHistory,
                onReloadHistoryPrompts: handleReloadHistoryPrompts,
                onRetryFailed: engine.retryFailedPrompts,
                onGoToStudio: () => setActiveTab("run")
              })
            }),
          activeTab === "logs" &&
            f.jsx("div", {
              id: "veo-panel-logs",
              role: "tabpanel",
              "aria-labelledby": "veo-tab-logs",
              className: "veo-tabpanel",
              children: f.jsx(LogsConsoleView, {
                logs: engine.logs,
                onClear: engine.clearLogs,
                pushToast
              })
            }),
          activeTab === "settings" &&
            f.jsx("div", {
              id: "veo-panel-settings",
              role: "tabpanel",
              "aria-labelledby": "veo-tab-settings",
              className: "veo-tabpanel",
              children: f.jsx(SelectorsConfigView, {
                activeConfig,
                onSaveSelectors: handleSaveSelectors,
                onLoadFromUrl: handleLoadRemote,
                onProbeSelectors: engine.probeSelectorsOnFlow,
                onHighlightSelector: engine.highlightSelectorOnFlow,
                onExportDiagnostics: handleExportDiagnostics,
                isFlowConnected: engine.flowConn.isFlowPage,
                pushToast
              })
            })
        ]
      }),

      f.jsx(ToastViewport, { toasts, onDismiss: dismissToast }),

      guideOpen &&
        f.jsx(QuickGuideModal, {
          onDismiss: () => setGuideOpen(false)
        }),

      engine.showNewProjectDialog &&
        f.jsx(StepAlertModal, {
          icon: "folder",
          title: t.newProjectTitle,
          subtitle: t.newProjectSubtitle,
          steps: [t.newProjectStep1, t.newProjectStep2, t.newProjectStep3, t.newProjectStep4],
          ctaLabel: t.newProjectGotIt,
          onDismiss: engine.dismissNewProjectDialog
        }),

      engine.showAgreeTermsDialog &&
        f.jsx(StepAlertModal, {
          icon: "shieldAlert",
          title: t.agreeTermsTitle,
          subtitle: t.agreeTermsSubtitle,
          steps: [t.agreeTermsStep1, t.agreeTermsStep2],
          ctaLabel: t.agreeTermsGotIt,
          onDismiss: engine.dismissAgreeTermsDialog
        }),

      engine.showRateLimitDialog &&
        f.jsx(StepAlertModal, {
          icon: "alertTriangle",
          title: t.rateLimitTitle,
          subtitle: t.rateLimitSubtitle,
          body: t.rateLimitBody,
          steps: [t.rateLimitTip1, t.rateLimitTip2],
          ctaLabel: t.rateLimitGotIt,
          onDismiss: engine.dismissRateLimitDialog
        }),

      engine.showCompletionDialog &&
        f.jsx(CompletionSummaryModal, {
          stats: engine.completionStats,
          groupStatus: engine.groupStatus,
          onRetryFailed: engine.retryFailedPrompts,
          onDismiss: engine.dismissCompletionDialog
        })
    ]
  });
}

export function RootApp() {
  return f.jsx(StudioErrorBoundary, {
    children: f.jsx(ThemeProvider, {
      children: f.jsx(PaletteProvider, {
        children: f.jsx(DensityProvider, {
        children: f.jsx(LanguageProvider, {
          children: f.jsx(MainApp, {})
          })
        })
      })
    })
  });
}

if (typeof document !== "undefined" && document.getElementById("app")) {
  ReactDOMClient.createRoot(document.getElementById("app")).render(
    f.jsx(ReactDefault.StrictMode, { children: f.jsx(RootApp, {}) })
  );
}
