/**
 * Veo Automation — Clean Local Edition (v2.0.3)
 * Manifest V3 Service Worker (ES Module)
 *
 * Key Upgrades:
 * 1. Persistent session state via chrome.storage.session (survives 30s MV3 SW idle termination).
 * 2. Top-level synchronous chrome.downloads.onDeterminingFilename + async hydration safeSuggest.
 * 3. Cross-platform Windows/macOS/POSIX path & filename sanitizer (blocks '..', ':', '\', reserved names).
 * 4. Per-tab FIFO Mutex lock for chrome.debugger CDP operations + cross-world mouse cursor fix.
 * 5. Hardened HTTPS + SSRF-guarded + AbortController timeout + schema-validated Remote Config loader.
 */

const DEFAULT_SELECTORS = Object.freeze({
  createProjectButton:
    'button.new-project-button, button:has(mat-icon:contains("add")):contains("New project")',
  configureUIModeButton:
    'button[aria-label="Settings"]:has(mat-icon:contains("settings_2")), button[aria-label="Tile grid settings"], button:has(mat-icon:contains("settings_2"))',
  closeConfigureUIModeButton: "body",
  selectGridModeOption:
    '[role="menu"] button[role="radio"]:has(mat-icon:contains("dashboard")), [role="menu"] button[role="radio"]:contains("Grid")',
  selectSizeGridModeOption: '[role="menu"] button[role="radio"]:contains("M")',
  selectShowTextModeOption:
    '[role="menu"] button[role="switch"][name="show-tile-details"]',
  selectClearPromptModeOption:
    '[role="menu"] button[role="switch"][name="clear-prompt-on-submit"]',
  configButton:
    'button.settings-trigger-button, button[aria-label="Settings trigger"]',
  configButtonActived:
    'button.settings-trigger-button, button[aria-label="Settings trigger"]',
  selectVideoMode:
    '.cdk-overlay-pane button[role="radio"]:contains("Video"), button[role="radio"]:has(mat-icon:contains("videocam"))',
  selectImageMode:
    '.cdk-overlay-pane button[role="radio"]:contains("Image"), button[role="radio"]:has(mat-icon:contains("image"))',
  textToVideoModeOption:
    '.cdk-overlay-pane button[role="radio"]:contains("Video")',
  imageToVideoModeOption:
    '.cdk-overlay-pane button[role="radio"]:has(mat-icon:contains("crop_free")), button[role="radio"]:contains("Frames")',
  componentToVideoModeOption:
    '.cdk-overlay-pane button[role="radio"]:has(mat-icon:contains("chrome_extension")), button[role="radio"]:contains("Ingredients")',
  aspectRatioTemplate: 'button[role="radio"]:contains("{aspectRatio}")',
  outputCountTemplate: 'button[role="radio"]:contains("{outputCount}")',
  modelSelectButton: 'button[aria-label="Select model family"]',
  modelTemplate: '[role="menu"] button[role="menuitem"]:contains("{model}")',
  promptTextarea:
    'div.ProseMirror[contenteditable="true"], flow-rich-text-editor div[contenteditable="true"]',
  submitButton:
    'button.generate-icon-button[type="submit"], button[aria-label="Start generation"]',
  outputItems: "flow-grid-tile-container, div.tile-row.virtual-item-container",
  tileByIdTemplate:
    'flow-grid-tile-container:has([data-media-id="{tileId}"]), div.tile-row:has([data-media-id="{tileId}"]), [data-media-id="{tileId}"]',
  downloadDoneButton: 'button:contains("Done"), button[aria-label="Done"]',
  tileEditLinkTemplate:
    'flow-grid-tile-container:has([data-media-id="{tileId}"]) button[aria-label="Reuse prompt"]',
  downloadButtonInTile:
    'flow-grid-tile-container button[aria-label="More options"], flow-tile-container button:has(mat-icon:contains("more_vert"))',
  tileMenuButtonTemplate:
    'flow-grid-tile-container:has([data-media-id="{tileId}"]) button[aria-label="More options"]',
  menuDownloadItem:
    '[role="menu"] button[role="menuitem"]:has(mat-icon:contains("download")), [role="menu"] button[role="menuitem"]:contains("Download")',
  quality720Option: '[role="menu"] button[role="menuitem"]:contains("720p")',
  quality1080Option:
    '[role="menu"] button[role="menuitem"]:contains("1080p"), [role="menu"] button[role="menuitem"]:contains("1K")',
  quality2KOption: '[role="menu"] button[role="menuitem"]:contains("2K")',
  quality4KOption: '[role="menu"] button[role="menuitem"]:contains("4K")',
  qualityGifOption:
    '[role="menu"] button[role="menuitem"]:contains("GIF"), [role="menu"] button[role="menuitem"]:contains("Animated")',
  addFrameButton:
    'button[aria-label="Add media menu"], button.add-menu-trigger, button[aria-label="Add ingredients to the prompt box"]',
  addImageButton:
    'button[aria-label="Add media menu"], button.add-menu-trigger, button[aria-label="Add ingredients to the prompt box"]',
  sortOptionsButton:
    '[role="menu"] button[aria-haspopup="menu"]:last(), [role="dialog"] button[aria-haspopup="menu"]:last()',
  sortLatestOption:
    '[role="menu"] button[role="menuitem"]:contains("Latest"), [role="menu"] button:eq(0)',
  searchUploadedImage:
    '[role="dialog"] input[type="text"], .cdk-overlay-pane input[type="text"]',
  virtuosoItemList:
    '[role="dialog"] cdk-virtual-scroll-viewport > div img, .cdk-overlay-pane [data-media-id] img',
  fileInput: 'input[type="file"]',
  frameStartOnlyOption:
    'button[role="radio"]:contains("Start frame only"), [role="radio"]:contains("Start frame only"), label:contains("Start frame only")',
  frameStartAndEndOption:
    'button[role="radio"]:contains("Start frame and End"), [role="radio"]:contains("Start frame and End"), label:contains("Start frame and End")',
});

const DEFAULT_CONFIG = Object.freeze({
  version: "default",
  selectors: DEFAULT_SELECTORS,
});

const SESSION_STORAGE_KEY = "veoBgSessionState_v2";
const AUTO_RENAME_GRACE_MS = 5 * 60 * 1000;
const TEMP_FLAG_TTL_MS = 15 * 1000;
const URL_MAP_TTL_MS = 30 * 60 * 1000;
const REMOTE_CONFIG_TIMEOUT_MS = 8000;
const MAX_SELECTOR_LENGTH = 1000;

const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const BLOCKED_DOCUMENT_EXT_RE =
  /\.(pdf|zip|docx?|xlsx?|pptx?|txt|js|mjs|css|json|exe|msi|dmg|apk|tar|gz|7z)$/i;
const BLOCKED_DOCUMENT_MIME_RE =
  /^(application\/(pdf|zip|octet-stream|msword)|text\/html)/i;
const FORBIDDEN_PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);

// ============================================================================
// 1. Cross-Platform Path & Filename Sanitization (Windows / macOS / Linux)
// ============================================================================

function sanitizeSegment(rawSegment, maxLen = 100) {
  if (typeof rawSegment !== "string") {
    return "";
  }
  let seg = rawSegment
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "");

  if (!seg || seg === "." || seg === "..") {
    return "";
  }
  if (WINDOWS_RESERVED_RE.test(seg)) {
    seg = `_${seg}`;
  }
  if (seg.length > maxLen) {
    const extMatch = seg.match(/(\.[a-zA-Z0-9]{2,5})$/);
    if (extMatch) {
      const ext = extMatch[1];
      seg = seg.slice(0, Math.max(1, maxLen - ext.length)).replace(/[.\s]+$/g, "") + ext;
    } else {
      seg = seg.slice(0, maxLen).replace(/[.\s]+$/g, "");
    }
  }
  return seg;
}

function sanitizeFolderPath(rawFolder) {
  if (typeof rawFolder !== "string") {
    return "";
  }
  let normalized = rawFolder.trim().replace(/\\/g, "/");
  if (!normalized) {
    return "";
  }

  // If user pasted a full OS path (e.g. C:/Users/Me/Downloads/MyRun or /Users/me/Downloads/MyRun),
  // extract only the leaf folder name unless it contains traversal segments.
  const hasDotDot = normalized.split("/").some((part) => part.trim() === "..");
  if (!hasDotDot && (/^[A-Za-z]:\//.test(normalized) || normalized.startsWith("/"))) {
    const parts = normalized
      .replace(/^[A-Za-z]:\//, "")
      .split("/")
      .map((p) => sanitizeSegment(p, 80))
      .filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : "";
  }

  const cleanSegments = normalized
    .split("/")
    .filter((part) => {
      const trimmed = part.trim();
      return trimmed !== "" && trimmed !== "." && trimmed !== "..";
    })
    .map((part) => sanitizeSegment(part, 80))
    .filter(Boolean);

  return cleanSegments.join("/");
}

function sanitizePrefix(rawPrefix) {
  if (typeof rawPrefix !== "string") {
    return "";
  }
  let cleaned = rawPrefix
    .trim()
    .replace(/\.\.+/g, "_")
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, "_")
    .replace(/^[.\s]+/g, "");
  if (cleaned.length > 60) {
    cleaned = cleaned.slice(0, 60);
  }
  if (WINDOWS_RESERVED_RE.test(cleaned)) {
    cleaned = `_${cleaned}`;
  }
  return cleaned;
}

function extractSafeBasename(rawPathOrFilename, defaultExt = ".png") {
  const raw = typeof rawPathOrFilename === "string" ? rawPathOrFilename : "";
  // Split on BOTH POSIX '/' and Windows '\'
  const leafCandidate = raw
    .split(/[\\/]+/)
    .filter(Boolean)
    .pop() || "";

  // Strip query string or fragment if derived from URL
  const withoutQuery = leafCandidate.split(/[?#]/)[0] || "";
  let safeLeaf = sanitizeSegment(withoutQuery, 120);
  if (!safeLeaf) {
    safeLeaf = `download_${Date.now()}`;
  }

  const safeExt = defaultExt.startsWith(".") ? defaultExt : `.${defaultExt}`;
  if (!/\.[a-zA-Z0-9]{2,5}$/.test(safeLeaf)) {
    safeLeaf = `${safeLeaf}${safeExt}`;
  }
  if (WINDOWS_RESERVED_RE.test(safeLeaf)) {
    safeLeaf = `_${safeLeaf}`;
  }
  return safeLeaf;
}

// ============================================================================
// 2. Hardened Remote Config Validation (HTTPS + Anti-SSRF + Schema Merge)
// ============================================================================

function isPrivateOrLocalHost(hostname) {
  const host = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "::1" ||
    host === "0:0:0:0:0:0:0:1" ||
    host === "0.0.0.0" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80:")
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

function validateRemoteConfigUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return { valid: false, reason: "Empty URL" };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: "Malformed URL" };
  }
  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "Only https:// URLs are permitted" };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: "Embedded credentials are not permitted" };
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    return { valid: false, reason: "Private, loopback, or local hosts are blocked" };
  }
  return { valid: true, url: parsed.toString() };
}

function sanitizeRemoteConfigPayload(candidate) {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return null;
  }
  const rawSelectors = candidate.selectors;
  if (!rawSelectors || typeof rawSelectors !== "object" || Array.isArray(rawSelectors)) {
    return null;
  }

  const mergedSelectors = { ...DEFAULT_SELECTORS };
  let validCount = 0;

  for (const [key, value] of Object.entries(rawSelectors)) {
    if (FORBIDDEN_PROTO_KEYS.has(key) || !/^[a-zA-Z0-9_]{1,64}$/.test(key)) {
      continue;
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length > 0 && trimmed.length <= MAX_SELECTOR_LENGTH) {
        mergedSelectors[key] = trimmed;
        validCount++;
      }
    }
  }

  if (validCount === 0) {
    return null;
  }

  const version =
    typeof candidate.version === "string" && candidate.version.trim().length <= 64
      ? candidate.version.trim()
      : "custom";

  return {
    version,
    selectors: mergedSelectors,
  };
}

// ============================================================================
// 3. Persistent Session State & Pure Download Filename Determiner
// ============================================================================

function createInitialState() {
  return {
    folderPrefixPath: "", // Empty string instead of "/" — prevents leading-slash failure!
    filePrefix: "",
    autoChangeFileName: true,
    autoRenameActive: false,
    autoRenameExpiresAt: null,
    expectedDownloads: 0,
    completedDownloads: 0,
    tempDownloadFlag: false,
    tempFlagSetAt: 0,
    pendingDirectUrls: new Map(), // url -> { filename, ts }
    pendingFolderUrls: new Map(), // url -> { folder, ts }
    tempDownloadIds: new Set(),
    tempDownloadPaths: new Map(), // downloadId -> relativePath
  };
}

const bgState = createInitialState();
let isStateHydrated = false;
let hydrationPromise = null;

function pruneStaleEntries(state, now = Date.now()) {
  if (state.tempDownloadFlag && now - state.tempFlagSetAt > TEMP_FLAG_TTL_MS) {
    state.tempDownloadFlag = false;
    state.tempFlagSetAt = 0;
  }
  if (state.autoRenameExpiresAt !== null && now > state.autoRenameExpiresAt) {
    state.autoRenameActive = false;
    state.autoRenameExpiresAt = null;
  }
  for (const [url, meta] of state.pendingDirectUrls.entries()) {
    if (!meta || now - meta.ts > URL_MAP_TTL_MS) {
      state.pendingDirectUrls.delete(url);
    }
  }
  for (const [url, meta] of state.pendingFolderUrls.entries()) {
    if (!meta || now - meta.ts > URL_MAP_TTL_MS) {
      state.pendingFolderUrls.delete(url);
    }
  }
}

function serializeState(state) {
  return {
    folderPrefixPath: state.folderPrefixPath,
    filePrefix: state.filePrefix,
    autoChangeFileName: state.autoChangeFileName,
    autoRenameActive: state.autoRenameActive,
    autoRenameExpiresAt: state.autoRenameExpiresAt,
    expectedDownloads: state.expectedDownloads,
    completedDownloads: state.completedDownloads,
    tempDownloadFlag: state.tempDownloadFlag,
    tempFlagSetAt: state.tempFlagSetAt,
    pendingDirectUrls: Array.from(state.pendingDirectUrls.entries()).slice(-200),
    pendingFolderUrls: Array.from(state.pendingFolderUrls.entries()).slice(-200),
    tempDownloadIds: Array.from(state.tempDownloadIds).slice(-200),
    tempDownloadPaths: Array.from(state.tempDownloadPaths.entries()).slice(-200),
  };
}

function applySerializedState(state, raw) {
  if (!raw || typeof raw !== "object") return;
  if (typeof raw.folderPrefixPath === "string") {
    const cleanFolder = sanitizeFolderPath(raw.folderPrefixPath);
    state.folderPrefixPath = cleanFolder ? `${cleanFolder}/` : "";
  }
  if (typeof raw.filePrefix === "string") {
    state.filePrefix = sanitizePrefix(raw.filePrefix);
  }
  if (typeof raw.autoChangeFileName === "boolean") {
    state.autoChangeFileName = raw.autoChangeFileName;
  }
  if (typeof raw.autoRenameActive === "boolean") {
    state.autoRenameActive = raw.autoRenameActive;
  }
  state.autoRenameExpiresAt =
    typeof raw.autoRenameExpiresAt === "number" ? raw.autoRenameExpiresAt : null;
  if (Number.isInteger(raw.expectedDownloads) && raw.expectedDownloads >= 0) {
    state.expectedDownloads = raw.expectedDownloads;
  }
  if (Number.isInteger(raw.completedDownloads) && raw.completedDownloads >= 0) {
    state.completedDownloads = raw.completedDownloads;
  }
  if (typeof raw.tempDownloadFlag === "boolean") {
    state.tempDownloadFlag = raw.tempDownloadFlag;
    state.tempFlagSetAt = typeof raw.tempFlagSetAt === "number" ? raw.tempFlagSetAt : 0;
  }
  if (Array.isArray(raw.pendingDirectUrls)) {
    state.pendingDirectUrls = new Map(raw.pendingDirectUrls);
  }
  if (Array.isArray(raw.pendingFolderUrls)) {
    state.pendingFolderUrls = new Map(raw.pendingFolderUrls);
  }
  if (Array.isArray(raw.tempDownloadIds)) {
    state.tempDownloadIds = new Set(raw.tempDownloadIds);
  }
  if (Array.isArray(raw.tempDownloadPaths)) {
    state.tempDownloadPaths = new Map(raw.tempDownloadPaths);
  }
  pruneStaleEntries(state);
}

function getSessionStorageArea() {
  if (typeof chrome !== "undefined" && chrome.storage) {
    return chrome.storage.session || chrome.storage.local || null;
  }
  return null;
}

async function hydrateSessionState() {
  if (isStateHydrated) return bgState;
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    try {
      const storageArea = getSessionStorageArea();
      if (storageArea) {
        const stored = await storageArea.get(SESSION_STORAGE_KEY);
        if (stored && stored[SESSION_STORAGE_KEY]) {
          applySerializedState(bgState, stored[SESSION_STORAGE_KEY]);
        }
      }
    } catch (err) {
      console.warn("[VeoBG] Failed to hydrate session state:", err);
    } finally {
      isStateHydrated = true;
      hydrationPromise = null;
    }
    return bgState;
  })();

  return hydrationPromise;
}

async function persistSessionState() {
  try {
    const storageArea = getSessionStorageArea();
    if (storageArea) {
      pruneStaleEntries(bgState);
      await storageArea.set({ [SESSION_STORAGE_KEY]: serializeState(bgState) });
    }
  } catch (err) {
    console.warn("[VeoBG] Failed to persist session state:", err);
  }
}

/**
 * Pure, deterministic download filename resolver (testable on Windows & POSIX).
 * Returns `{ overrideFilename: string | null, mutated: boolean }`.
 */
function resolveDownloadFilename(item, state, runtimeExtensionId = "", now = Date.now()) {
  pruneStaleEntries(state, now);

  const requested = item.filenameRequested || "";
  const currentFilename = item.filename || "";
  const isTempPath =
    /(^|[\\/])veo-automation-tmp[\\/]/.test(currentFilename) ||
    /(^|[\\/])veo-automation-tmp[\\/]/.test(requested);

  // 1. Temporary CDP drag-and-drop image staging
  if (state.tempDownloadFlag || state.tempDownloadIds.has(item.id) || isTempPath) {
    state.tempDownloadFlag = false;
    state.tempFlagSetAt = 0;
    state.tempDownloadIds.add(item.id);

    const rawTemp = /(^|[\\/])veo-automation-tmp[\\/]/.test(requested)
      ? requested
      : state.tempDownloadPaths.get(item.id) || requested || "veo-automation-tmp/ref.png";
    const tempLeaf = extractSafeBasename(rawTemp, ".png");
    return {
      overrideFilename: `veo-automation-tmp/${tempLeaf}`,
      mutated: true,
    };
  }

  // Ignore downloads initiated by a different browser extension
  if (item.byExtensionId && runtimeExtensionId && item.byExtensionId !== runtimeExtensionId) {
    return { overrideFilename: null, mutated: false };
  }

  // 2. Explicit DOWNLOAD_VIDEO with full filename override
  if (item.url && state.pendingDirectUrls.has(item.url)) {
    const entry = state.pendingDirectUrls.get(item.url);
    state.pendingDirectUrls.delete(item.url);
    const targetPath = typeof entry === "string" ? entry : entry?.filename;
    if (targetPath) {
      return { overrideFilename: targetPath, mutated: true };
    }
  }

  // 3. Explicit DOWNLOAD_VIDEO with folder-only override (autoChangeFileName === false)
  if (item.url && state.pendingFolderUrls.has(item.url)) {
    const entry = state.pendingFolderUrls.get(item.url);
    state.pendingFolderUrls.delete(item.url);
    const cleanFolder = sanitizeFolderPath(typeof entry === "string" ? entry : entry?.folder || "");
    const isMp4 = /\.mp4$/i.test(currentFilename || item.url || "") || item.mime === "video/mp4";
    const safeLeaf = extractSafeBasename(currentFilename, isMp4 ? ".mp4" : ".png");
    return {
      overrideFilename: cleanFolder ? `${cleanFolder}/${safeLeaf}` : safeLeaf,
      mutated: true,
    };
  }

  // 4. Page-initiated Flow tile downloads while automation auto-rename is active
  if (!state.autoRenameActive || !state.autoChangeFileName) {
    return { overrideFilename: null, mutated: false };
  }
  if (!state.folderPrefixPath && !state.filePrefix) {
    return { overrideFilename: null, mutated: false };
  }

  const probe = currentFilename || item.url || "";
  if (
    BLOCKED_DOCUMENT_EXT_RE.test(probe) ||
    BLOCKED_DOCUMENT_MIME_RE.test(item.mime || "")
  ) {
    return { overrideFilename: null, mutated: false };
  }

  const isVideo = /\.mp4$/i.test(probe) || item.mime === "video/mp4";
  const safeLeaf = extractSafeBasename(currentFilename, isVideo ? ".mp4" : ".png");
  const finalRelativePath = `${state.folderPrefixPath}${state.filePrefix}${safeLeaf}`;

  state.expectedDownloads += 1;
  return {
    overrideFilename: finalRelativePath,
    mutated: true,
  };
}

// ============================================================================
// 4. Per-Tab CDP Debugger Mutex Queue
// ============================================================================

const tabDebuggerQueues = new Map(); // tabId -> Promise
const attachedDebuggerTabs = new Set(); // tabId currently attached by us
const persistentBgTabs = new Set(); // tabId kept alive in Background Multi-Tasking mode

function withTabDebuggerLock(tabId, operation) {
  const prev = tabDebuggerQueues.get(tabId) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      const keepPersistent = persistentBgTabs.has(tabId);
      let newlyAttached = false;
      try {
        if (!attachedDebuggerTabs.has(tabId)) {
          try {
            await chrome.debugger.attach({ tabId }, "1.3");
            attachedDebuggerTabs.add(tabId);
            newlyAttached = true;
          } catch (attachErr) {
            const msg = String(attachErr?.message || attachErr);
            if (/already attached/i.test(msg)) {
              try {
                await chrome.debugger.detach({ tabId });
              } catch {}
              await new Promise((r) => setTimeout(r, 80));
              await chrome.debugger.attach({ tabId }, "1.3");
              attachedDebuggerTabs.add(tabId);
              newlyAttached = true;
            } else {
              throw attachErr;
            }
          }
        }

        const sendCdp = async (method, params = {}) => {
          try {
            return await chrome.debugger.sendCommand({ tabId }, method, params);
          } catch (cmdErr) {
            const errMsg = String(cmdErr?.message || cmdErr);
            if (/not attached|detached|target closed/i.test(errMsg)) {
              attachedDebuggerTabs.delete(tabId);
            }
            throw new Error(`[${method}] ${errMsg}`);
          }
        };

        if (keepPersistent && newlyAttached) {
          try {
            await sendCdp("Emulation.setFocusEmulationEnabled", { enabled: true });
          } catch {}
          try {
            await sendCdp("Page.setWebLifecycleState", { state: "active" });
          } catch {}
        }

        return await operation(sendCdp);
      } finally {
        if (!persistentBgTabs.has(tabId) && attachedDebuggerTabs.has(tabId)) {
          attachedDebuggerTabs.delete(tabId);
          try {
            await chrome.debugger.detach({ tabId });
          } catch {}
        }
      }
    });

  const tracked = next.finally(() => {
    if (tabDebuggerQueues.get(tabId) === tracked) {
      tabDebuggerQueues.delete(tabId);
    }
  });
  tabDebuggerQueues.set(tabId, tracked);
  return next;
}

async function applyMainWorldBgKeepAlive(tabId, enabled) {
  if (!chrome?.scripting?.executeScript || tabId === undefined) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: (isOn) => {
        window.__veoBgKeepAliveActive = Boolean(isOn);

        if (isOn && !window.__veoBgShimInstalled) {
          window.__veoBgShimInstalled = true;

          // 1. Visibility & Focus Emulation Shim for Angular/React/ProseMirror & Virtuoso
          try {
            const origHidden = Object.getOwnPropertyDescriptor(Document.prototype, "hidden");
            const origVis = Object.getOwnPropertyDescriptor(Document.prototype, "visibilityState");
            const origHasFocus = Document.prototype.hasFocus;

            Object.defineProperty(document, "hidden", {
              configurable: true,
              get() {
                return window.__veoBgKeepAliveActive ? false : origHidden ? origHidden.get.call(this) : false;
              }
            });
            Object.defineProperty(document, "visibilityState", {
              configurable: true,
              get() {
                return window.__veoBgKeepAliveActive ? "visible" : origVis ? origVis.get.call(this) : "visible";
              }
            });
            document.hasFocus = function () {
              return window.__veoBgKeepAliveActive ? true : origHasFocus.call(this);
            };
          } catch {}

          // Block visibilitychange/window blur from pausing Flow's grid renderer while batch runs
          const blockBgPause = (ev) => {
            if (window.__veoBgKeepAliveActive) {
              ev.stopImmediatePropagation();
            }
          };
          document.addEventListener("visibilitychange", blockBgPause, true);
          document.addEventListener("webkitvisibilitychange", blockBgPause, true);
          window.addEventListener("blur", blockBgPause, true);

          // 2. Occluded requestAnimationFrame Fallback Pump (drives virtualized output grid when covered by other apps)
          const nativeRaf = window.requestAnimationFrame.bind(window);
          const nativeCaf = window.cancelAnimationFrame.bind(window);
          let lastNativeFrameAt = performance.now();
          const tickProbe = () => {
            lastNativeFrameAt = performance.now();
            if (window.__veoBgKeepAliveActive) nativeRaf(tickProbe);
          };
          nativeRaf(tickProbe);

          let synthIdSeq = 900000000;
          const synthTimers = new Map();
          window.requestAnimationFrame = function (cb) {
            if (typeof cb !== "function") return 0;
            if (window.__veoBgKeepAliveActive && performance.now() - lastNativeFrameAt > 140) {
              const id = ++synthIdSeq;
              const tm = setTimeout(() => {
                synthTimers.delete(id);
                try {
                  cb(performance.now());
                } catch {}
              }, 24);
              synthTimers.set(id, tm);
              return id;
            }
            return nativeRaf((ts) => {
              lastNativeFrameAt = performance.now();
              cb(ts);
            });
          };
          window.cancelAnimationFrame = function (id) {
            if (synthTimers.has(id)) {
              clearTimeout(synthTimers.get(id));
              synthTimers.delete(id);
              return;
            }
            return nativeCaf(id);
          };
        }

        // 3. 0dB Silent WebAudio Keep-Alive (exempts tab from Chrome 5-min Intensive Timer Throttling)
        if (isOn) {
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx && !window.__veoSilentAudioCtx) {
              const ctx = new Ctx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              gain.gain.value = 0.00001;
              osc.frequency.value = 20;
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              window.__veoSilentAudioCtx = ctx;
            }
            if (window.__veoSilentAudioCtx?.state === "suspended") {
              window.__veoSilentAudioCtx.resume().catch(() => {});
            }
          } catch {}
        } else if (window.__veoSilentAudioCtx) {
          try {
            window.__veoSilentAudioCtx.close().catch(() => {});
          } catch {}
          window.__veoSilentAudioCtx = null;
        }
      },
      args: [Boolean(enabled)]
    });
  } catch {}
}

async function setBackgroundMultiTaskMode(tabId, enabled) {
  if (tabId === undefined || tabId === null) return { success: false, error: "No tabId" };
  if (enabled) {
    persistentBgTabs.add(tabId);
    try {
      await chrome.tabs.update(tabId, { autoDiscardable: false });
    } catch {}
    await applyMainWorldBgKeepAlive(tabId, true);
    try {
      await withTabDebuggerLock(tabId, async (sendCdp) => {
        try {
          await sendCdp("Emulation.setFocusEmulationEnabled", { enabled: true });
        } catch {}
        try {
          await sendCdp("Page.setWebLifecycleState", { state: "active" });
        } catch {}
      });
    } catch (err) {
      return { success: false, error: String(err?.message || err) };
    }
    return { success: true, enabled: true };
  } else {
    persistentBgTabs.delete(tabId);
    await applyMainWorldBgKeepAlive(tabId, false);
    if (attachedDebuggerTabs.has(tabId)) {
      try {
        await withTabDebuggerLock(tabId, async (sendCdp) => {
          try {
            await sendCdp("Emulation.setFocusEmulationEnabled", { enabled: false });
          } catch {}
        });
      } catch {}
      attachedDebuggerTabs.delete(tabId);
      try {
        await chrome.debugger.detach({ tabId });
      } catch {}
    }
    return { success: true, enabled: false };
  }
}

// ============================================================================
// 5. Remote Config Cache & Fetcher
// ============================================================================

let memoryConfigCache = null;

async function getRemoteConfig() {
  if (memoryConfigCache) {
    return memoryConfigCache;
  }

  const stored = await chrome.storage.local.get(["remoteConfigUrl", "cachedConfig"]);
  if (stored?.cachedConfig) {
    const validatedCached = sanitizeRemoteConfigPayload(stored.cachedConfig);
    if (validatedCached) {
      memoryConfigCache = validatedCached;
      return memoryConfigCache;
    }
  }

  const urlCheck = validateRemoteConfigUrl(stored?.remoteConfigUrl || "");
  if (urlCheck.valid) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REMOTE_CONFIG_TIMEOUT_MS);
    try {
      const response = await fetch(urlCheck.url, {
        method: "GET",
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal,
      });
      if (response.ok) {
        const json = await response.json();
        const sanitized = sanitizeRemoteConfigPayload(json);
        if (sanitized) {
          memoryConfigCache = sanitized;
          await chrome.storage.local.set({ cachedConfig: sanitized });
          return memoryConfigCache;
        }
      }
    } catch (err) {
      console.warn("[VeoBG] Remote config fetch skipped/failed:", err?.message || err);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  memoryConfigCache = DEFAULT_CONFIG;
  return memoryConfigCache;
}

// ============================================================================
// 6. Chrome Extension Runtime Wiring (Guarded for Node.js Unit Test Imports)
// ============================================================================

async function configureSidePanel() {
  if (!chrome?.sidePanel) return;
  try {
    await chrome.sidePanel.setOptions({
      path: "src/sidepanel/index.html",
      enabled: true,
    });
    await chrome.sidePanel.setPanelBehavior({
      openPanelOnActionClick: true,
    });
  } catch (err) {
    console.warn("[VeoBG] SidePanel setup warning:", err);
  }
}

if (typeof chrome !== "undefined" && chrome?.runtime?.onMessage) {
  // Hydrate session state immediately on Service Worker boot
  hydrateSessionState();
  configureSidePanel();

  chrome.debugger?.onDetach?.addListener((source) => {
    if (source?.tabId !== undefined) {
      attachedDebuggerTabs.delete(source.tabId);
      persistentBgTabs.delete(source.tabId);
    }
  });
  chrome.tabs?.onRemoved?.addListener((closedTabId) => {
    attachedDebuggerTabs.delete(closedTabId);
    persistentBgTabs.delete(closedTabId);
    tabDebuggerQueues.delete(closedTabId);
  });

  // Top-level listener: survives MV3 Service Worker sleep/wake cycles
  chrome.downloads.onDeterminingFilename.addListener((downloadItem, suggest) => {
    const applyResolution = () => {
      let called = false;
      const safeSuggest = (arg) => {
        if (called) return;
        called = true;
        try {
          arg ? suggest(arg) : suggest();
        } catch (err) {
          console.warn("[VeoBG] suggest() rejected filename, falling back to default:", err);
          try {
            suggest();
          } catch {
            // Already finalized
          }
        }
      };

      try {
        const { overrideFilename, mutated } = resolveDownloadFilename(
          downloadItem,
          bgState,
          chrome.runtime.id
        );
        if (mutated) {
          persistSessionState();
        }
        if (overrideFilename) {
          safeSuggest({ filename: overrideFilename });
        } else {
          safeSuggest();
        }
      } catch (err) {
        console.error("[VeoBG] Error in onDeterminingFilename:", err);
        safeSuggest();
      }
    };

    if (isStateHydrated) {
      applyResolution();
      return false;
    }

    hydrateSessionState().then(applyResolution, () => {
      try {
        suggest();
      } catch {
        // Ignore
      }
    });
    return true;
  });

  chrome.downloads.onChanged.addListener((delta) => {
    const handleDelta = () => {
      if (bgState.tempDownloadIds.has(delta.id)) {
        return;
      }
      const currentState = delta?.state?.current;
      if (currentState === "complete" || currentState === "interrupted") {
        bgState.completedDownloads += 1;
        persistSessionState();
      }
    };

    if (isStateHydrated) {
      handleDelta();
    } else {
      hydrateSessionState().then(handleDelta).catch(() => {});
    }
  });

  chrome.runtime.onInstalled.addListener(async (details) => {
    await configureSidePanel();
    if (details.reason === "install") {
      try {
        const tabs = await chrome.tabs.query({
          url: ["*://flow.google.com/*", "*://labs.google/*"],
        });
        const flowTabs = tabs.filter(
          (tab) =>
            tab.url?.includes("flow.google.com") ||
            (tab.url?.includes("labs.google") && tab.url?.includes("flow"))
        );
        for (const tab of flowTabs) {
          if (tab.id !== undefined) {
            await chrome.tabs.reload(tab.id).catch(() => {});
          }
        }
      } catch {
        // Ignore reload permission edge cases
      }
    }
  });

  chrome.action.onClicked.addListener(async (tab) => {
    if (chrome.sidePanel && tab?.id !== undefined) {
      try {
        await chrome.sidePanel.open({ tabId: tab.id });
      } catch {
        // Ignore if user gesture expired
      }
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message.type !== "string") {
      return false;
    }

    switch (message.type) {
      case "GET_REMOTE_CONFIG": {
        getRemoteConfig()
          .then((cfg) => sendResponse(cfg))
          .catch(() => sendResponse(DEFAULT_CONFIG));
        return true;
      }

      case "INVALIDATE_CONFIG_CACHE": {
        memoryConfigCache = null;
        sendResponse({ success: true });
        return false;
      }

      case "AUTOMATION_HEARTBEAT": {
        hydrateSessionState()
          .then(() => {
            if (bgState.autoRenameActive && bgState.autoRenameExpiresAt !== null) {
              bgState.autoRenameExpiresAt = Date.now() + AUTO_RENAME_GRACE_MS;
              persistSessionState();
            }
            sendResponse({ success: true, ts: Date.now() });
          })
          .catch(() => sendResponse({ success: true }));
        return true;
      }

      case "SET_ZOOM": {
        const tabId = sender?.tab?.id;
        if (tabId === undefined) {
          sendResponse({ success: false, error: "No tab ID" });
          return false;
        }
        const zoom =
          typeof message.zoomFactor === "number" &&
          message.zoomFactor >= 0.25 &&
          message.zoomFactor <= 5
            ? message.zoomFactor
            : 1;
        chrome.tabs
          .setZoom(tabId, zoom)
          .then(() => sendResponse({ success: true }))
          .catch((err) => sendResponse({ success: false, error: err.message }));
        return true;
      }

      case "DOWNLOAD_VIDEO": {
        (async () => {
          await hydrateSessionState();
          const { url, filename, folder, autoChangeFileName } = message;
          if (typeof url !== "string" || !url.trim()) {
            sendResponse({ success: false, error: "Invalid download URL" });
            return;
          }

          const cleanFolder = sanitizeFolderPath(folder ?? "");
          if (autoChangeFileName !== false) {
            const isMp4 = /\.mp4$/i.test(filename || url);
            const cleanLeaf = extractSafeBasename(filename || "", isMp4 ? ".mp4" : ".png");
            const fullRelPath = cleanFolder ? `${cleanFolder}/${cleanLeaf}` : cleanLeaf;

            bgState.pendingDirectUrls.set(url, {
              filename: fullRelPath,
              ts: Date.now(),
            });
            await persistSessionState();

            chrome.downloads.download(
              { url, filename: fullRelPath, saveAs: false },
              (downloadId) => {
                const lastErr = chrome.runtime.lastError;
                if (!lastErr && downloadId !== undefined) {
                  sendResponse({ success: true, downloadId });
                } else {
                  bgState.pendingDirectUrls.delete(url);
                  persistSessionState();
                  sendResponse({
                    success: false,
                    error: lastErr?.message ?? "Download failed",
                  });
                }
              }
            );
          } else {
            if (cleanFolder) {
              bgState.pendingFolderUrls.set(url, {
                folder: cleanFolder,
                ts: Date.now(),
              });
              await persistSessionState();
            }
            chrome.downloads.download({ url, saveAs: false }, (downloadId) => {
              const lastErr = chrome.runtime.lastError;
              if (!lastErr && downloadId !== undefined) {
                sendResponse({ success: true, downloadId });
              } else {
                bgState.pendingFolderUrls.delete(url);
                persistSessionState();
                sendResponse({
                  success: false,
                  error: lastErr?.message ?? "Download failed",
                });
              }
            });
          }
        })();
        return true;
      }

      case "SET_FOLDER_NAME": {
        (async () => {
          await hydrateSessionState();
          const { folderName, prefix, autoChangeFileName } = message;

          if (typeof folderName === "string") {
            const cleanFolder = sanitizeFolderPath(folderName);
            bgState.folderPrefixPath = cleanFolder ? `${cleanFolder}/` : "";
          }
          if (typeof prefix === "string") {
            bgState.filePrefix = sanitizePrefix(prefix);
          }
          if (typeof autoChangeFileName === "boolean") {
            bgState.autoChangeFileName = autoChangeFileName;
          }

          bgState.expectedDownloads = 0;
          bgState.completedDownloads = 0;
          bgState.autoRenameActive = bgState.autoChangeFileName;
          bgState.autoRenameExpiresAt = null;

          await persistSessionState();
          sendResponse({ success: true });
        })();
        return true;
      }

      case "GET_DOWNLOAD_STATUS": {
        hydrateSessionState()
          .then(() =>
            sendResponse({
              expected: bgState.expectedDownloads,
              completed: bgState.completedDownloads,
            })
          )
          .catch(() => sendResponse({ expected: 0, completed: 0 }));
        return true;
      }

      case "SET_BG_MULTITASK": {
        const targetTabId = message.tabId ?? sender?.tab?.id;
        setBackgroundMultiTaskMode(targetTabId, Boolean(message.enabled))
          .then((res) => sendResponse(res))
          .catch((err) => sendResponse({ success: false, error: String(err?.message || err) }));
        return true;
      }

      case "ISOLATE_FLOW_WINDOW": {
        (async () => {
          const targetTabId = message.tabId ?? sender?.tab?.id;
          if (!targetTabId) {
            sendResponse({ success: false, error: "No Flow tab ID" });
            return;
          }
          try {
            const tab = await chrome.tabs.get(targetTabId);
            const winTabs = await chrome.tabs.query({ windowId: tab.windowId });
            if (winTabs.length <= 1) {
              const win = await chrome.windows.get(tab.windowId);
              if (win?.state === "minimized") {
                await chrome.windows.update(tab.windowId, { state: "normal", focused: false });
              }
              sendResponse({ success: true, alreadyIsolated: true, windowId: tab.windowId });
              return;
            }
            const createdWin = await chrome.windows.create({
              tabId: targetTabId,
              type: "normal",
              focused: Boolean(message.focused)
            });
            sendResponse({
              success: true,
              alreadyIsolated: false,
              windowId: createdWin?.id ?? null
            });
          } catch (err) {
            sendResponse({ success: false, error: String(err?.message || err) });
          }
        })();
        return true;
      }

      case "PROMPT_GROUP_STATUS": {
        const status = message?.data?.status;
        if (status === "completed" || status === "cancelled" || status === "error") {
          const sTabId = sender?.tab?.id;
          if (sTabId !== undefined && persistentBgTabs.has(sTabId)) {
            setBackgroundMultiTaskMode(sTabId, false).catch(() => {});
          }
          hydrateSessionState()
            .then(() => {
              bgState.autoRenameExpiresAt = Date.now() + AUTO_RENAME_GRACE_MS;
              return persistSessionState();
            })
            .catch(() => {});
        } else if (status === "running" || status === "queued") {
          hydrateSessionState()
            .then(() => {
              bgState.autoRenameActive = bgState.autoChangeFileName;
              bgState.autoRenameExpiresAt = null;
              return persistSessionState();
            })
            .catch(() => {});
        }
        return false;
      }

      case "TRIGGER_REACT_INPUT": {
        const tabId = sender?.tab?.id;
        if (tabId === undefined) {
          sendResponse({ success: false });
          return false;
        }
        chrome.scripting
          .executeScript({
            target: { tabId },
            world: "MAIN",
            func: () => {
              const editor =
                document.querySelector('div.ProseMirror[contenteditable="true"]') ||
                document.querySelector('[contenteditable="true"]') ||
                document.querySelector('[role="textbox"]');
              if (!editor) return;
              editor.focus();

              const fiberKey = Object.keys(editor).find(
                (k) => k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance")
              );
              if (fiberKey) {
                let node = editor[fiberKey];
                let depth = 0;
                while (node && depth++ < 100) {
                  const props = node.memoizedProps;
                  if (props) {
                    const handler = props.onInput || props.onChange;
                    if (typeof handler === "function") {
                      try {
                        handler({
                          target: editor,
                          currentTarget: editor,
                          type: "input",
                          nativeEvent: {
                            target: editor,
                            inputType: "insertText",
                            data: "",
                          },
                          preventDefault: () => {},
                          stopPropagation: () => {},
                          isPropagationStopped: () => false,
                          persist: () => {},
                        });
                      } catch {
                        // Fall through
                      }
                      return;
                    }
                  }
                  node = node.return;
                }
              }

              editor.dispatchEvent(
                new InputEvent("input", {
                  bubbles: true,
                  inputType: "insertText",
                  data: " ",
                })
              );
              editor.dispatchEvent(new Event("change", { bubbles: true }));
            },
          })
          .then(() => sendResponse({ success: true }))
          .catch((err) => sendResponse({ success: false, error: err.message }));
        return true;
      }

      case "DROP_IMAGE_CDP": {
        const { dataUrl, name, targetSelector } = message;
        const tabId = sender?.tab?.id;
        if (tabId === undefined) {
          sendResponse({ success: false, error: "no tab" });
          return false;
        }

        (async () => {
          await hydrateSessionState();
          let tempDownloadId;
          let resolvedLocalPath;
          let previousZoom = 1;

          try {
            try {
              previousZoom = await chrome.tabs.getZoom(tabId);
              if (Math.abs(previousZoom - 1) > 0.01) {
                await chrome.tabs.setZoom(tabId, 1);
                await new Promise((r) => setTimeout(r, 250));
              }
            } catch {
              // Ignore zoom read error
            }

            const targetLookup = await chrome.scripting.executeScript({
              target: { tabId },
              world: "MAIN",
              func: (selectorList) => {
                for (const rawSel of String(selectorList || "").split("|||")) {
                  const sel = rawSel.trim();
                  if (!sel) continue;
                  const el = document.querySelector(sel);
                  if (!el) continue;
                  const rect = el.getBoundingClientRect();
                  if (rect.width < 8 || rect.height < 8) continue;
                  if (
                    rect.bottom < 0 ||
                    rect.top > innerHeight ||
                    rect.right < 0 ||
                    rect.left > innerWidth
                  ) {
                    continue;
                  }
                  return {
                    x: Math.round(rect.left + rect.width / 2),
                    y: Math.round(rect.top + rect.height / 2),
                    sel,
                    view: { w: innerWidth, h: innerHeight },
                  };
                }
                return null;
              },
              args: [targetSelector],
            });

            const dropPoint = targetLookup?.[0]?.result;
            if (!dropPoint) {
              sendResponse({ success: false, error: "no on-screen drop target" });
              return;
            }

            const safeTempLeaf = extractSafeBasename(
              name || `ref-${Date.now()}.png`,
              ".png"
            );
            const tempRelPath = `veo-automation-tmp/${safeTempLeaf}`;

            try {
              chrome.downloads.setUiOptions?.({ enabled: false }, () => {
                void chrome.runtime.lastError;
              });
            } catch {
              // Optional permission/API check
            }

            bgState.tempDownloadFlag = true;
            bgState.tempFlagSetAt = Date.now();
            await persistSessionState();

            tempDownloadId = await new Promise((resolve, reject) => {
              chrome.downloads.download(
                {
                  url: dataUrl,
                  filename: tempRelPath,
                  conflictAction: "uniquify",
                  saveAs: false,
                },
                (dlId) => {
                  const lastErr = chrome.runtime.lastError;
                  if (lastErr || dlId === undefined) {
                    bgState.tempDownloadFlag = false;
                    bgState.tempFlagSetAt = 0;
                    persistSessionState();
                    reject(lastErr ?? new Error("download failed"));
                  } else {
                    bgState.tempDownloadIds.add(dlId);
                    bgState.tempDownloadPaths.set(dlId, tempRelPath);
                    persistSessionState();
                    resolve(dlId);
                  }
                }
              );
            });

            resolvedLocalPath = await new Promise((resolve, reject) => {
              const startedAt = Date.now();
              const poll = () => {
                chrome.downloads.search({ id: tempDownloadId }, (items) => {
                  const item = items?.[0];
                  if (item?.state === "complete" && item.filename) {
                    resolve(item.filename);
                    return;
                  }
                  if (item?.state === "interrupted") {
                    reject(new Error("download interrupted"));
                    return;
                  }
                  if (Date.now() - startedAt > 15000) {
                    reject(new Error("download timeout"));
                    return;
                  }
                  setTimeout(poll, 200);
                });
              };
              poll();
            });

            await withTabDebuggerLock(tabId, async (sendCdp) => {
              await sendCdp("Input.setInterceptDrags", { enabled: true });
              const dragData = {
                items: [],
                files: [resolvedLocalPath],
                dragOperationsMask: 1,
              };
              try {
                await sendCdp("Input.dispatchMouseEvent", {
                  type: "mouseMoved",
                  x: dropPoint.x,
                  y: dropPoint.y,
                  button: "none",
                  modifiers: 0,
                });
              } catch {
                // Non-fatal
              }
              await new Promise((r) => setTimeout(r, 80));
              await sendCdp("Input.dispatchDragEvent", {
                type: "dragEnter",
                x: dropPoint.x,
                y: dropPoint.y,
                data: dragData,
                modifiers: 0,
              });
              await new Promise((r) => setTimeout(r, 250));
              await sendCdp("Input.dispatchDragEvent", {
                type: "dragOver",
                x: dropPoint.x,
                y: dropPoint.y,
                data: dragData,
                modifiers: 0,
              });
              await new Promise((r) => setTimeout(r, 250));
              await sendCdp("Input.dispatchDragEvent", {
                type: "dragOver",
                x: dropPoint.x,
                y: dropPoint.y,
                data: dragData,
                modifiers: 0,
              });
              await new Promise((r) => setTimeout(r, 250));
              await sendCdp("Input.dispatchDragEvent", {
                type: "drop",
                x: dropPoint.x,
                y: dropPoint.y,
                data: dragData,
                modifiers: 0,
              });
              await new Promise((r) => setTimeout(r, 400));
              try {
                await sendCdp("Input.setInterceptDrags", { enabled: false });
              } catch {
                // Ignore cleanup failure before detach
              }
            });

            sendResponse({
              success: true,
              path: resolvedLocalPath,
              x: dropPoint.x,
              y: dropPoint.y,
              sel: dropPoint.sel,
              view: dropPoint.view,
            });
          } catch (err) {
            sendResponse({
              success: false,
              error: String(err?.message ?? err),
            });
          } finally {
            bgState.tempDownloadFlag = false;
            bgState.tempFlagSetAt = 0;
            persistSessionState();

            try {
              if (Math.abs(previousZoom - 1) > 0.01) {
                await chrome.tabs.setZoom(tabId, previousZoom);
              }
            } catch {
              // Ignore zoom restore error
            }
            try {
              chrome.downloads.setUiOptions?.({ enabled: true }, () => {
                void chrome.runtime.lastError;
              });
            } catch {
              // Ignore
            }

            if (tempDownloadId !== undefined) {
              const cleanupId = tempDownloadId;
              setTimeout(() => {
                try {
                  chrome.downloads.removeFile(cleanupId, () => {
                    void chrome.runtime.lastError;
                    chrome.downloads.erase({ id: cleanupId }, () => {
                      void chrome.runtime.lastError;
                      bgState.tempDownloadIds.delete(cleanupId);
                      bgState.tempDownloadPaths.delete(cleanupId);
                      persistSessionState();
                    });
                  });
                } catch {
                  bgState.tempDownloadIds.delete(cleanupId);
                  bgState.tempDownloadPaths.delete(cleanupId);
                  persistSessionState();
                }
              }, 6000);
            }
          }
        })();
        return true;
      }

      case "CLICK_SUBMIT_BUTTON": {
        const tabId = sender?.tab?.id;
        if (tabId === undefined) {
          sendResponse({ success: false, error: "No tab ID" });
          return false;
        }

        chrome.scripting
          .executeScript({
            target: { tabId },
            world: "MAIN",
            func: () => {
              const btn =
                document.querySelector('button[aria-label="Start generation"]') ||
                document.querySelector('button.generate-icon-button[type="submit"]') ||
                Array.from(document.querySelectorAll("button")).find((el) =>
                  Array.from(el.querySelectorAll("mat-icon, i")).some(
                    (ic) => (ic.textContent ?? "").trim() === "arrow_forward"
                  )
                );

              const enabledBtn =
                btn && !btn.disabled && btn.getAttribute("aria-disabled") !== "true"
                  ? btn
                  : null;
              if (!enabledBtn) return null;

              const rect = enabledBtn.getBoundingClientRect();
              const cx = Math.round(rect.left + rect.width / 2);
              const cy = Math.round(rect.top + rect.height / 2);
              // Fixed: fall back to (cx, cy) instead of (0, 0) if mouse hasn't moved yet
              const mx =
                typeof window.__lastMouseX === "number" ? window.__lastMouseX : cx;
              const my =
                typeof window.__lastMouseY === "number" ? window.__lastMouseY : cy;
              return { cx, cy, mx, my };
            },
          })
          .then(async (results) => {
            const coords = results?.[0]?.result;
            if (!coords) {
              sendResponse({ success: false, error: "Button not found" });
              return;
            }

            const { cx, cy, mx, my } = coords;
            try {
              await withTabDebuggerLock(tabId, async (sendCdp) => {
                await sendCdp("Input.dispatchMouseEvent", {
                  type: "mouseMoved",
                  x: cx,
                  y: cy,
                  button: "none",
                  modifiers: 0,
                });
                await sendCdp("Input.dispatchMouseEvent", {
                  type: "mousePressed",
                  x: cx,
                  y: cy,
                  button: "left",
                  clickCount: 1,
                  modifiers: 0,
                });
                await sendCdp("Input.dispatchMouseEvent", {
                  type: "mouseReleased",
                  x: cx,
                  y: cy,
                  button: "left",
                  clickCount: 1,
                  modifiers: 0,
                });
                if (mx !== cx || my !== cy) {
                  await sendCdp("Input.dispatchMouseEvent", {
                    type: "mouseMoved",
                    x: mx,
                    y: my,
                    button: "none",
                    modifiers: 0,
                  });
                }
              });
              sendResponse({ success: true, strategy: "cdp" });
            } catch (cdpErr) {
              await chrome.scripting
                .executeScript({
                  target: { tabId },
                  world: "MAIN",
                  func: () => {
                    const fallbackBtn =
                      document.querySelector('button[aria-label="Start generation"]') ||
                      document.querySelector('button.generate-icon-button[type="submit"]') ||
                      Array.from(document.querySelectorAll("button")).find((el) =>
                        Array.from(el.querySelectorAll("mat-icon, i")).some(
                          (ic) => (ic.textContent ?? "").trim() === "arrow_forward"
                        )
                      );
                    fallbackBtn?.click();
                  },
                })
                .catch(() => {});
              sendResponse({
                success: true,
                strategy: "click-fallback",
                error: String(cdpErr?.message ?? cdpErr),
              });
            }
          })
          .catch((err) => sendResponse({ success: false, error: err.message }));
        return true;
      }

      case "TYPE_TEXT": {
        const { text } = message;
        const tabId = sender?.tab?.id;
        if (tabId === undefined) {
          sendResponse({ success: false, error: "No tab ID" });
          return false;
        }

        chrome.scripting
          .executeScript({
            target: { tabId },
            world: "MAIN",
            func: async (inputText) => {
              const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
              const editor =
                document.querySelector('div.ProseMirror[contenteditable="true"]') ||
                document.querySelector('flow-rich-text-editor [contenteditable="true"]') ||
                document.querySelector('[contenteditable="true"]') ||
                document.querySelector('[role="textbox"]');
              if (!editor) return { success: false, reason: "no-textbox" };

              const findSubmitBtn = () =>
                document.querySelector('button[aria-label="Start generation"]') ||
                document.querySelector('button.generate-icon-button[type="submit"]') ||
                Array.from(document.querySelectorAll("button")).find((el) =>
                  Array.from(el.querySelectorAll("mat-icon, i")).some(
                    (ic) => (ic.textContent ?? "").trim() === "arrow_forward"
                  )
                ) ||
                null;

              const getSubmitDisabledState = () => {
                const btn = findSubmitBtn();
                if (!btn) return "not-found";
                const aria = btn.getAttribute("aria-disabled");
                return aria ?? (btn.disabled ? "true" : "false");
              };

              editor.focus();
              await sleep(150);

              const clearEditor = async () => {
                try {
                  const sel = window.getSelection();
                  if (sel) {
                    const range = document.createRange();
                    range.selectNodeContents(editor);
                    sel.removeAllRanges();
                    sel.addRange(range);
                  }
                } catch {}
                try {
                  editor.dispatchEvent(
                    new InputEvent("beforeinput", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      inputType: "deleteContentBackward",
                    })
                  );
                } catch {}
                try {
                  editor.dispatchEvent(
                    new InputEvent("beforeinput", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      inputType: "deleteByCut",
                    })
                  );
                } catch {}
                try {
                  editor.dispatchEvent(
                    new KeyboardEvent("keydown", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      key: "Backspace",
                      keyCode: 8,
                      which: 8,
                    })
                  );
                } catch {}
                try {
                  document.execCommand("delete", false, undefined);
                } catch {}
                try {
                  editor.dispatchEvent(
                    new InputEvent("input", {
                      bubbles: true,
                      composed: true,
                      inputType: "deleteContentBackward",
                    })
                  );
                } catch {}
              };

              await clearEditor();
              await sleep(120);
              const currentTrimmed = (editor.textContent ?? "").trim();
              if (currentTrimmed !== "" && currentTrimmed !== "What do you want to create?") {
                await clearEditor();
                await sleep(120);
              }

              // Strategy 1: ClipboardEvent paste
              try {
                const dt = new DataTransfer();
                dt.setData("text/plain", inputText);
                editor.dispatchEvent(
                  new ClipboardEvent("paste", {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    clipboardData: dt,
                  })
                );
              } catch {}
              await sleep(350);
              if (getSubmitDisabledState() === "false") {
                return {
                  success: true,
                  strategy: "paste",
                  textContent: (editor.textContent ?? "").slice(0, 60),
                  submitDisabled: "false",
                };
              }

              // Strategy 2: beforeinput insertFromPaste
              try {
                const sel = window.getSelection();
                if (sel) {
                  const range = document.createRange();
                  range.selectNodeContents(editor);
                  sel.removeAllRanges();
                  sel.addRange(range);
                }
                const dt = new DataTransfer();
                dt.setData("text/plain", inputText);
                editor.dispatchEvent(
                  new InputEvent("beforeinput", {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    inputType: "insertFromPaste",
                    dataTransfer: dt,
                  })
                );
              } catch {}
              await sleep(350);
              if (getSubmitDisabledState() === "false") {
                return {
                  success: true,
                  strategy: "beforeinput-paste",
                  textContent: (editor.textContent ?? "").slice(0, 60),
                  submitDisabled: "false",
                };
              }

              // Strategy 3: beforeinput insertText
              if (
                !(editor.textContent ?? "").trim() ||
                (editor.textContent ?? "").trim() === "What do you want to create?"
              ) {
                try {
                  const sel = window.getSelection();
                  if (sel) {
                    const range = document.createRange();
                    range.selectNodeContents(editor);
                    sel.removeAllRanges();
                    sel.addRange(range);
                  }
                  editor.dispatchEvent(
                    new InputEvent("beforeinput", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      inputType: "insertText",
                      data: inputText,
                    })
                  );
                } catch {}
                await sleep(300);
              }
              if (getSubmitDisabledState() === "false") {
                return {
                  success: true,
                  strategy: "beforeinput-text",
                  textContent: (editor.textContent ?? "").slice(0, 60),
                  submitDisabled: "false",
                };
              }

              // Strategy 4: Character-by-character execCommand fallback
              if (
                !(editor.textContent ?? "").trim() ||
                (editor.textContent ?? "").trim() === "What do you want to create?"
              ) {
                try {
                  const range = document.createRange();
                  range.setStart(editor, 0);
                  range.collapse(true);
                  const sel = window.getSelection();
                  if (sel) {
                    sel.removeAllRanges();
                    sel.addRange(range);
                  }
                } catch {}
                for (const ch of inputText) {
                  const code = ch.charCodeAt(0);
                  editor.dispatchEvent(
                    new KeyboardEvent("keydown", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      key: ch,
                      keyCode: code,
                      which: code,
                    })
                  );
                  document.execCommand("insertText", false, ch);
                  editor.dispatchEvent(
                    new InputEvent("input", {
                      bubbles: true,
                      cancelable: false,
                      composed: true,
                      inputType: "insertText",
                      data: ch,
                    })
                  );
                  editor.dispatchEvent(
                    new KeyboardEvent("keyup", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      key: ch,
                      keyCode: code,
                      which: code,
                    })
                  );
                  await sleep(20 + Math.floor(Math.random() * 30));
                }
                await sleep(350);
              }

              const finalDisabled = getSubmitDisabledState();
              return {
                success: true,
                strategy: finalDisabled === "false" ? "execCommand" : "none-worked",
                textContent: (editor.textContent ?? "").slice(0, 60),
                submitDisabled: finalDisabled,
              };
            },
            args: [String(text ?? "")],
          })
          .then(async (res) => {
            const domRes = res?.[0]?.result ?? { success: false, error: "No result" };
            if (domRes.submitDisabled === "false") {
              sendResponse(domRes);
              return;
            }
            // Strategy 5 (v2.4.2 Background Multi-Tasking): Trusted CDP Focus Emulation + Input.insertText
            try {
              const prep = await chrome.scripting.executeScript({
                target: { tabId },
                world: "MAIN",
                func: () => {
                  const ed =
                    document.querySelector('div.ProseMirror[contenteditable="true"]') ||
                    document.querySelector('flow-rich-text-editor [contenteditable="true"]') ||
                    document.querySelector('[contenteditable="true"]') ||
                    document.querySelector('[role="textbox"]');
                  if (!ed) return null;
                  const r = ed.getBoundingClientRect();
                  try {
                    ed.focus();
                    const sel = window.getSelection();
                    if (sel) {
                      const range = document.createRange();
                      range.selectNodeContents(ed);
                      sel.removeAllRanges();
                      sel.addRange(range);
                    }
                    document.execCommand("delete", false, undefined);
                  } catch {}
                  return {
                    x: Math.max(4, Math.round(r.left + Math.min(40, r.width / 2))),
                    y: Math.max(4, Math.round(r.top + r.height / 2))
                  };
                }
              });
              const pt = prep?.[0]?.result;
              if (pt) {
                await withTabDebuggerLock(tabId, async (sendCdp) => {
                  try {
                    await sendCdp("Emulation.setFocusEmulationEnabled", { enabled: true });
                  } catch {}
                  await sendCdp("Input.dispatchMouseEvent", {
                    type: "mousePressed",
                    x: pt.x,
                    y: pt.y,
                    button: "left",
                    clickCount: 1,
                    modifiers: 0
                  });
                  await sendCdp("Input.dispatchMouseEvent", {
                    type: "mouseReleased",
                    x: pt.x,
                    y: pt.y,
                    button: "left",
                    clickCount: 1,
                    modifiers: 0
                  });
                  await new Promise((r) => setTimeout(r, 80));
                  // Select-all & Backspace via CDP in case residual text survived
                  await sendCdp("Input.dispatchKeyEvent", {
                    type: "rawKeyDown",
                    windowsVirtualKeyCode: 65,
                    modifiers: navigator.platform?.includes("Mac") ? 4 : 2,
                    key: "a",
                    code: "KeyA"
                  });
                  await sendCdp("Input.dispatchKeyEvent", {
                    type: "keyUp",
                    windowsVirtualKeyCode: 65,
                    modifiers: 0,
                    key: "a",
                    code: "KeyA"
                  });
                  await sendCdp("Input.dispatchKeyEvent", {
                    type: "rawKeyDown",
                    windowsVirtualKeyCode: 8,
                    key: "Backspace",
                    code: "Backspace"
                  });
                  await sendCdp("Input.dispatchKeyEvent", {
                    type: "keyUp",
                    windowsVirtualKeyCode: 8,
                    key: "Backspace",
                    code: "Backspace"
                  });
                  await new Promise((r) => setTimeout(r, 60));
                  await sendCdp("Input.insertText", { text: String(text ?? "") });
                  await new Promise((r) => setTimeout(r, 260));
                });

                const checkAfter = await chrome.scripting.executeScript({
                  target: { tabId },
                  world: "MAIN",
                  func: () => {
                    const ed =
                      document.querySelector('div.ProseMirror[contenteditable="true"]') ||
                      document.querySelector('[contenteditable="true"]');
                    const btn =
                      document.querySelector('button[aria-label="Start generation"]') ||
                      document.querySelector('button.generate-icon-button[type="submit"]');
                    const disabled = !btn
                      ? "not-found"
                      : btn.getAttribute("aria-disabled") ?? (btn.disabled ? "true" : "false");
                    return {
                      textContent: (ed?.textContent ?? "").slice(0, 60),
                      submitDisabled: disabled
                    };
                  }
                });
                const cdpState = checkAfter?.[0]?.result;
                if (cdpState?.submitDisabled === "false") {
                  sendResponse({
                    success: true,
                    strategy: "cdp-insertText",
                    textContent: cdpState.textContent,
                    submitDisabled: "false"
                  });
                  return;
                }
              }
            } catch {}
            sendResponse(domRes);
          })
          .catch((err) => sendResponse({ success: false, error: err.message }));
        return true;
      }

      default:
        return false;
    }
  });
}

const VEO_BG_EXPORTS = {
  DEFAULT_SELECTORS,
  DEFAULT_CONFIG,
  sanitizeSegment,
  sanitizeFolderPath,
  sanitizePrefix,
  extractSafeBasename,
  validateRemoteConfigUrl,
  sanitizeRemoteConfigPayload,
  createInitialState,
  serializeState,
  applySerializedState,
  resolveDownloadFilename,
};
if (typeof globalThis !== "undefined") {
  globalThis.__veoBgExports = VEO_BG_EXPORTS;
}
if (typeof module === "object" && module !== null && module.exports) {
  module.exports = VEO_BG_EXPORTS;
}
