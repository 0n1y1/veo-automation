import { React } from "./vendor-react.js";

export const VIDEO_MODES = ["textToVideo", "imageToVideo", "componentsToVideo"];
export const CHARACTER_MODES = ["textToImage", "imageToImage", "textToVideo", "componentsToVideo"];
export const IMAGE_INPUT_MODES = ["imageToVideo", "componentsToVideo", "imageToImage"];
export const DISABLED_MODES = new Set([]);

export const VIDEO_MODELS = [
  "Omni 1.2 Flash",
  "Omni 1.1 Flash",
  "Veo 3.1 - Lite",
  "Veo 3.1 - Fast",
  "Veo 3.1 - Quality"
];
export const ULTRA_ONLY_MODELS = [];
export const IMAGE_MODELS = [
  "Nano Banana Pro",
  "Nano Banana 2.1",
  "Nano Banana 2 Lite"
];
export const THINKING_MODEL = "Nano Banana 2.1";
export const MODEL_SUNSET_TAG = {
  "Omni 1.1 Flash": "Dec 5",
  "Veo 3.1 - Fast": "Dec 5",
  "Veo 3.1 - Quality": "Dec 5"
};

export const VIDEO_RATIOS = ["16:9", "9:16"];
export const IMAGE_RATIOS = ["16:9", "9:16", "4:3", "3:4", "1:1"];
export const OMNI_11_DURATIONS = [4, 6, 8, 10];
export const OMNI_12_MIN = 3;
export const OMNI_12_MAX = 15;

export const FLOW_PATTERNS = ["*://flow.google.com/*", "*://labs.google/*"];
export const FLOW_HOME_URL = "https://flow.google.com/";
const MAX_LOGS = 600;
const IMAGE_CHUNK_SIZE = 50000;
const IMAGE_CACHE_CAP_BYTES = 4200000;

export const DRAFT_STORAGE_KEY = "veoDraftFormV2";
export const DRAFT_IMAGES_KEY = "veoDraftImagesV3";
export const PRESETS_STORAGE_KEY = "veoWorkflowPresetsV3";
export const HISTORY_STORAGE_KEY = "veoRunHistoryV3";

export const FOLDER_TOKEN_CHIPS = ["{date}", "{time}", "{mode}", "{model}", "{ratio}"];

export const STUDIO_PALETTES = [
  { id: "amber", swatch: "#F59E0B", labelKey: "paletteAmber" },
  { id: "cobalt", swatch: "#4F8CFF", labelKey: "paletteCobalt" },
  { id: "terracotta", swatch: "#E07A5F", labelKey: "paletteTerracotta" },
  { id: "emerald", swatch: "#2DD4BF", labelKey: "paletteEmerald" }
];

export const BUILTIN_PRESETS = [
  {
    id: "preset-yt-veo",
    name: "YouTube 16:9 Veo",
    builtin: true,
    config: {
      mode: "textToVideo",
      model: "Veo 3.1 - Lite",
      aspectRatio: "16:9",
      outputCount: 1,
      downloadQuality: "1080p",
      delayMin: 12,
      delayMax: 24,
      maxRetries: 2
    }
  },
  {
    id: "preset-shorts-omni",
    name: "Shorts 9:16 Omni",
    builtin: true,
    config: {
      mode: "textToVideo",
      model: "Omni 1.2 Flash",
      aspectRatio: "9:16",
      outputCount: 1,
      omniFlashDuration: 8,
      videoResolution: "720p",
      downloadQuality: "720p",
      delayMin: 8,
      delayMax: 16,
      maxRetries: 2
    }
  },
  {
    id: "preset-4k-banana",
    name: "4K Nano Banana",
    builtin: true,
    config: {
      mode: "textToImage",
      model: "Nano Banana 2.1",
      aspectRatio: "16:9",
      outputCount: 1,
      thinkingLevel: "high",
      downloadQuality: "4k",
      delayMin: 6,
      delayMax: 12,
      maxRetries: 2
    }
  }
];

export const STYLE_QUICK_CHIPS = [
  { label: "35mm Film", suffix: "cinematic 35mm anamorphic film, natural grain, volumetric lighting" },
  { label: "Anime Cel", suffix: "hand-painted anime feature film cel shading, rich atmospheric lighting" },
  { label: "Studio Macro", suffix: "commercial studio macro photography, soft rim light, ultra-sharp detail" }
];

export const DEFAULT_FORM = {
  mode: "textToVideo",
  aspectRatio: "16:9",
  outputCount: 1,
  model: "Veo 3.1 - Lite",
  folderName: "",
  autoChangeFileName: true,
  fileNameStartIndex: 1,
  downloadQuality: "720p",
  maxRetries: 2,
  concurrentPrompts: 1,
  delayMin: 10,
  delayMax: 20,
  isConcat: false,
  promptsText: "",
  splitMode: "line",
  autoCleanPrefixes: true,
  stylePrefix: "",
  styleSuffix: "",
  applyStyleWrapper: true,
  frameProcessingMode: "startOnly",
  maxImagesPerPrompt: 1,
  omniFlashDuration: 8,
  videoResolution: "720p",
  thinkingLevel: "high",
  characterNames: "",
  sceneName: "",
  downloadScene: false,
  bgMultiTask: true
};

export function sanitizeHydratedForm(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_FORM };
  }
  const clean = { ...DEFAULT_FORM };
  for (const key of Object.keys(DEFAULT_FORM)) {
    const defVal = DEFAULT_FORM[key];
    const incoming = raw[key];
    if (incoming === undefined || incoming === null) continue;
    if (typeof defVal === "string" && typeof incoming === "string") {
      clean[key] = incoming;
    } else if (typeof defVal === "boolean" && typeof incoming === "boolean") {
      clean[key] = incoming;
    } else if (typeof defVal === "number" && Number.isFinite(Number(incoming))) {
      clean[key] = Number(incoming);
    }
  }
  if (!["line", "paragraph"].includes(clean.splitMode)) clean.splitMode = "line";
  return clean;
}

export function expandFolderTemplate(rawTemplate, form, now = new Date()) {
  const raw = String(rawTemplate ?? form?.folderName ?? "").trim();
  if (!raw) return "";
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");

  const modeSlug = VIDEO_MODES.includes(form?.mode)
    ? "video"
    : form?.mode === "createCharacter"
    ? "character"
    : "image";
  const modelSlug = String(form?.model || "veo")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const ratioSlug = String(form?.aspectRatio || "16x9").replace(/:/g, "x");

  return raw
    .replace(/\{date\}/gi, `${yyyy}-${mm}-${dd}`)
    .replace(/\{time\}/gi, `${hh}-${min}`)
    .replace(/\{mode\}/gi, modeSlug)
    .replace(/\{model\}/gi, modelSlug)
    .replace(/\{ratio\}/gi, ratioSlug)
    .replace(/[\\:*?"<>|]+/g, "-")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .trim();
}

export function remapIndexMapOnDelete(indexMap, deletedIdx) {
  if (!indexMap || typeof indexMap !== "object") return {};
  const next = {};
  for (const [rawKey, val] of Object.entries(indexMap)) {
    if (!val) continue;
    const k = Number(rawKey);
    if (!Number.isInteger(k) || k === deletedIdx) continue;
    next[k > deletedIdx ? k - 1 : k] = val;
  }
  return next;
}

export function remapIndexMapOnSwap(indexMap, fromIdx, toIdx) {
  if (!indexMap || typeof indexMap !== "object" || fromIdx === toIdx) return indexMap || {};
  const next = {};
  for (const [rawKey, val] of Object.entries(indexMap)) {
    if (!val) continue;
    const k = Number(rawKey);
    if (!Number.isInteger(k)) continue;
    if (k === fromIdx) next[toIdx] = val;
    else if (fromIdx < toIdx && k > fromIdx && k <= toIdx) next[k - 1] = val;
    else if (fromIdx > toIdx && k >= toIdx && k < fromIdx) next[k + 1] = val;
    else next[k] = val;
  }
  return next;
}

export function detectFlowUrlSubState(url) {
  if (!isFlowUrl(url)) return "offline";
  try {
    const parsed = new URL(url);
    const p = parsed.pathname.toLowerCase().replace(/\/+$/, "");
    if (
      p.includes("/project/") ||
      p.includes("/edit/") ||
      p.includes("/editor") ||
      parsed.searchParams.has("project") ||
      parsed.searchParams.has("id")
    ) {
      return "editor";
    }
    if (p === "" || p === "/fx" || p === "/fx/tools/flow" || p === "/tools/flow") {
      return "hub";
    }
    return "editor";
  } catch {
    return "editor";
  }
}

export const SELECTOR_DESCRIPTIONS = {
  createProjectButton: "Button on the Flow home page that creates a new project",
  promptTextarea: "The text input field where prompts are entered",
  submitButton: "Primary Generate / Create button",
  outputItems: "Container elements for generated output tiles",
  tileByIdTemplate: "Template selector — {tileId} is replaced with actual tile ID",
  aspectRatioTemplate: "{aspectRatio} is replaced with selected ratio (e.g. 16:9)",
  outputCountTemplate: "{outputCount} is replaced with output count (e.g. 4)",
  modelTemplate: "{model} is replaced with model name"
};

export const SELECTOR_GROUPS = [
  { label: "Project Creation", keys: ["createProjectButton"] },
  { label: "Prompt & Generate", keys: ["promptTextarea", "submitButton"] },
  { label: "Output Tiles", keys: ["outputItems", "tileByIdTemplate"] },
  {
    label: "Download (Images)",
    keys: [
      "downloadDoneButton",
      "tileEditLinkTemplate",
      "downloadButtonInTile",
      "quality1080Option",
      "quality2KOption",
      "quality4KOption"
    ]
  },
  {
    label: "Generation Settings Panel",
    keys: [
      "configButton",
      "configButtonActived",
      "selectVideoMode",
      "selectImageMode",
      "textToVideoModeOption",
      "imageToVideoModeOption",
      "componentToVideoModeOption",
      "aspectRatioTemplate",
      "outputCountTemplate",
      "modelSelectButton",
      "modelTemplate"
    ]
  },
  {
    label: "UI Mode Configuration",
    keys: [
      "configureUIModeButton",
      "closeConfigureUIModeButton",
      "selectGridModeOption",
      "selectSizeGridModeOption",
      "selectShowTextModeOption",
      "selectClearPromptModeOption"
    ]
  },
  {
    label: "Image Upload",
    keys: [
      "addFrameButton",
      "addImageButton",
      "sortOptionsButton",
      "sortLatestOption",
      "searchUploadedImage",
      "virtuosoItemList",
      "fileInput",
      "frameStartOnlyOption",
      "frameStartAndEndOption"
    ]
  },
  {
    label: "Download (Video)",
    keys: [
      "tileMenuButtonTemplate",
      "menuDownloadItem",
      "quality720Option",
      "quality1080Option",
      "quality2KOption",
      "quality4KOption",
      "qualityGifOption"
    ]
  }
];

export function isOmniModel(model) {
  return /^Omni/.test(model || "");
}

export function normalizeOmniDuration(model, duration) {
  if (model === "Omni 1.2 Flash") {
    return Math.min(OMNI_12_MAX, Math.max(OMNI_12_MIN, Math.round(duration)));
  }
  if (model === "Omni 1.1 Flash") {
    return OMNI_11_DURATIONS.includes(duration) ? duration : 8;
  }
  return duration;
}

export function stripLeadingListMarker(str) {
  if (!str) return "";
  return String(str)
    .replace(/^\s*(?:(?:prompt|scene|shot)\s*#?\d+\s*[:\-–—]\s*|\(?\d{1,3}[.)]\s+|[-*•]\s+)/i, "")
    .trim();
}

export function parsePrompts(text, splitMode = "paragraph", cleanPrefixes = false) {
  if (!text) return [];
  const raw = String(text);
  const blocks =
    splitMode === "line"
      ? raw.split(/\r?\n/).map((line) => line.trim())
      : raw.split(/\n\s*\n/).map((block) => block.trim());
  return blocks
    .map((b) => (cleanPrefixes ? stripLeadingListMarker(b) : b))
    .filter(Boolean);
}

export function composeFinalPrompt(corePrompt, form) {
  let out = String(corePrompt || "").trim();
  if (!out) return "";
  if (form.applyStyleWrapper) {
    const pre = String(form.stylePrefix || "").trim();
    const suf = String(form.styleSuffix || "").trim();
    if (pre) out = `${pre.replace(/,\s*$/, "")}, ${out}`;
    if (suf) out = `${out.replace(/,\s*$/, "")}, ${suf}`;
  }
  return out;
}

export function resolveAssetPairing(promptCount, imageCount, form) {
  if (!IMAGE_INPUT_MODES.includes(form.mode) || promptCount <= 0 || imageCount <= 0) {
    return { type: "none", needed: 0 };
  }
  const perPrompt =
    form.mode === "componentsToVideo"
      ? form.maxImagesPerPrompt
      : form.frameProcessingMode === "startAndEnd"
      ? 2
      : 1;
  const totalSlots = promptCount * perPrompt;
  if (imageCount === totalSlots) {
    return { type: "exact", needed: totalSlots, perPrompt };
  }
  if (imageCount < totalSlots) {
    return { type: "cycling", needed: totalSlots, perPrompt };
  }
  return { type: "unused", needed: totalSlots, unused: imageCount - totalSlots, perPrompt };
}

export function countDrawerOverrides(form) {
  let continuity = 0;
  if (form.characterNames?.trim()) continuity++;
  if (VIDEO_MODES.includes(form.mode) && form.sceneName?.trim()) continuity++;

  let pacing = 0;
  if (form.folderName?.trim()) pacing++;
  if (form.delayMin !== DEFAULT_FORM.delayMin || form.delayMax !== DEFAULT_FORM.delayMax) pacing++;
  if (form.maxRetries !== DEFAULT_FORM.maxRetries) pacing++;
  if ((form.fileNameStartIndex ?? 1) !== 1) pacing++;

  let tools = 0;
  if (form.applyStyleWrapper && (form.stylePrefix?.trim() || form.styleSuffix?.trim())) tools++;

  return { continuity, pacing, tools, total: continuity + pacing + tools };
}

export function estimateBatchSeconds(promptCount, form) {
  if (!promptCount || promptCount <= 0) return 0;
  const isVid = VIDEO_MODES.includes(form.mode);
  const perGenSec = isVid
    ? form.model.includes("Quality")
      ? 65
      : isOmniModel(form.model)
      ? 28
      : 38
    : 14;
  const avgDelay = Math.max(0, ((Number(form.delayMin) || 0) + (Number(form.delayMax) || 0)) / 2);
  return Math.round(promptCount * perGenSec + Math.max(0, promptCount - 1) * avgDelay);
}

export function formatDurationCompact(totalSec) {
  if (totalSec <= 0) return "0s";
  if (totalSec < 60) return `~${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) return `~${hrs}h ${mins % 60}m`;
  return `~${mins}m`;
}

export function formatClockMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function getRequiredImageCount(form) {
  if (!IMAGE_INPUT_MODES.includes(form.mode)) return 0;
  if (form.mode !== "componentsToVideo" && form.frameProcessingMode === "startAndEnd") return 2;
  return 1;
}

export function validatePreFlight(form, activePromptCount, uploadedImageCount, flowConn, t) {
  if (activePromptCount <= 0) {
    return { ok: false, code: "no_prompts", reason: t.preflightNeedPrompts };
  }
  const minImgs = getRequiredImageCount(form);
  if (minImgs > 0 && uploadedImageCount < minImgs) {
    return {
      ok: false,
      code: "missing_images",
      reason: minImgs === 2 ? t.preflightNeedImages2 : t.preflightNeedImages1
    };
  }
  if (!flowConn.isFlowPage) {
    return { ok: false, code: "flow_offline", reason: t.preflightNeedFlow };
  }
  return { ok: true, code: "ready", reason: "" };
}

export function isFlowUrl(url) {
  return !!url && (url.includes("flow.google.com") || url.includes("labs.google"));
}

export class ObjectUrlRegistry {
  constructor() {
    this.map = new Map();
  }
  register(id, blob) {
    this.revoke(id);
    const url = URL.createObjectURL(blob);
    this.map.set(id, url);
    return url;
  }
  revoke(id) {
    const url = this.map.get(id);
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
      this.map.delete(id);
    }
  }
  revokeAll() {
    for (const url of this.map.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    this.map.clear();
  }
}

export function useChromeStorage(key, defaultValue) {
  const [val, setVal] = React.useState(defaultValue);

  React.useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return;
    chrome.storage.local.get(key, (res) => {
      if (res && res[key] !== undefined) setVal(res[key]);
    });
    const onChange = (changes, area) => {
      if (area === "local" && key in changes) {
        setVal(changes[key].newValue ?? defaultValue);
      }
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, [key, defaultValue]);

  const update = React.useCallback(
    async (next) => {
      setVal(next);
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
        await chrome.storage.local.set({ [key]: next });
      }
    },
    [key]
  );

  return [val, update];
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function dataUrlToFile(dataUrl, fileName, mimeType) {
  const parts = String(dataUrl).split(",");
  const mime = mimeType || parts[0]?.match(/:(.*?);/)?.[1] || "image/png";
  const bin = atob(parts[1] || "");
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], fileName, { type: mime });
}

export async function persistImageTrayCache(files) {
  if (typeof chrome === "undefined" || !chrome.storage?.local) return;
  if (!files || files.length === 0) {
    await chrome.storage.local.remove(DRAFT_IMAGES_KEY);
    return;
  }
  const meta = files.map((f) => ({ name: f.name, size: f.size, type: f.type }));
  const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);
  if (totalBytes <= IMAGE_CACHE_CAP_BYTES && files.length <= 24) {
    try {
      const items = [];
      for (const f of files) {
        const dataUrl = await readFileAsDataUrl(f);
        items.push({ name: f.name, type: f.type, size: f.size, dataUrl });
      }
      await chrome.storage.local.set({ [DRAFT_IMAGES_KEY]: { hydrated: true, meta, items } });
      return;
    } catch {}
  }
  await chrome.storage.local.set({ [DRAFT_IMAGES_KEY]: { hydrated: false, meta, items: [] } });
}

export async function sendPreparedImage(tabId, imageId, payload) {
  const serialized = JSON.stringify(payload);
  if (serialized.length <= IMAGE_CHUNK_SIZE) {
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(
        tabId,
        { type: "PREPARE_IMAGE", id: imageId, data: payload },
        (resp) => {
          if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
          resolve(resp);
        }
      );
    });
  }
  const totalChunks = Math.ceil(serialized.length / IMAGE_CHUNK_SIZE);
  for (let i = 0; i < totalChunks; i++) {
    const chunk = serialized.slice(i * IMAGE_CHUNK_SIZE, (i + 1) * IMAGE_CHUNK_SIZE);
    await new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(
        tabId,
        {
          type: "PREPARE_IMAGE_CHUNK",
          id: imageId,
          chunk,
          chunkIndex: i,
          totalChunks
        },
        (resp) => {
          if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
          resolve(resp);
        }
      );
    });
  }
}

export function useAutomationEngine(pushToast) {
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [draftHydrated, setDraftHydrated] = React.useState(false);
  const [uploadedImageCount, setUploadedImageCount] = React.useState(0);
  const [missingCachedImagesMeta, setMissingCachedImagesMeta] = React.useState([]);
  const [restoredFiles, setRestoredFiles] = React.useState([]);

  const [skippedIndices, setSkippedIndices] = React.useState({});
  const [perRowContinuity, setPerRowContinuity] = React.useState({});
  const [armedAutoStart, setArmedAutoStart] = React.useState(false);
  const [runHistory, setRunHistory] = useChromeStorage(HISTORY_STORAGE_KEY, []);

  const [logs, setLogs] = React.useState([]);
  const [groupStatus, setGroupStatus] = React.useState(null);
  const [videoProgress, setVideoProgress] = React.useState({});
  const [isRunning, setIsRunning] = React.useState(false);
  const [isCancelling, setIsCancelling] = React.useState(false);
  const [isPaused, setIsPaused] = React.useState(false);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);

  const [showNewProjectDialog, setShowNewProjectDialog] = React.useState(false);
  const [showRateLimitDialog, setShowRateLimitDialog] = React.useState(false);
  const [showAgreeTermsDialog, setShowAgreeTermsDialog] = React.useState(false);
  const [showTempDownloadDialog, setShowTempDownloadDialog] = React.useState(false);
  const [showCompletionDialog, setShowCompletionDialog] = React.useState(false);
  const [completionStats, setCompletionStats] = React.useState(null);
  const [isClearingCache, setIsClearingCache] = React.useState(false);

  const [flowConn, setFlowConn] = React.useState({
    state: "offline",
    subState: "offline",
    tabId: null,
    isFlowPage: false,
    safeOriginPath: ""
  });
  const [subscription, setSubscription] = React.useState("free");

  const formRef = React.useRef(form);
  formRef.current = form;
  const logsRef = React.useRef(logs);
  logsRef.current = logs;
  const runHistoryRef = React.useRef(runHistory);
  runHistoryRef.current = runHistory;
  const imageFilesRef = React.useRef([]);
  const preparedImagesRef = React.useRef({});
  const activeGroupIdRef = React.useRef(null);
  const completionShownRef = React.useRef(false);
  const dialogInterruptedRef = React.useRef(false);
  const tempNoticeSeenRef = React.useRef(false);
  const recoveryAccumRef = React.useRef(null);
  const recoveryGroupRef = React.useRef(null);
  const lastDownloadQualityRef = React.useRef("720p");
  const lastModeRef = React.useRef("");
  const lastResolvedFolderRef = React.useRef("");
  const lastSubmittedItemsRef = React.useRef([]);
  const batchStartAtRef = React.useRef(0);
  const heartbeatAtRef = React.useRef(0);
  const heartbeatReloadingRef = React.useRef(false);
  const actionLockRef = React.useRef(false);
  const lastSubCheckAtRef = React.useRef(0);

  React.useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) {
      setDraftHydrated(true);
      return;
    }
    chrome.storage.local.get([DRAFT_STORAGE_KEY, DRAFT_IMAGES_KEY], (res) => {
      const saved = res?.[DRAFT_STORAGE_KEY];
      if (saved && typeof saved === "object") {
        setForm(sanitizeHydratedForm(saved));
      }
      const imgCache = res?.[DRAFT_IMAGES_KEY];
      if (imgCache) {
        if (imgCache.hydrated && Array.isArray(imgCache.items) && imgCache.items.length > 0) {
          try {
            const files = imgCache.items.map((it) => dataUrlToFile(it.dataUrl, it.name, it.type));
            imageFilesRef.current = files;
            setUploadedImageCount(files.length);
            setRestoredFiles(files);
          } catch {
            setMissingCachedImagesMeta(Array.isArray(imgCache.meta) ? imgCache.meta : []);
          }
        } else if (Array.isArray(imgCache.meta) && imgCache.meta.length > 0) {
          setMissingCachedImagesMeta(imgCache.meta);
        }
      }
      setDraftHydrated(true);
    });
  }, []);

  React.useEffect(() => {
    if (!draftHydrated || typeof chrome === "undefined" || !chrome.storage?.local) return;
    const timer = setTimeout(() => {
      chrome.storage.local.set({ [DRAFT_STORAGE_KEY]: formRef.current });
    }, 300);
    const flushNow = () => {
      chrome.storage.local.set({ [DRAFT_STORAGE_KEY]: formRef.current });
    };
    window.addEventListener("pagehide", flushNow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", flushNow);
    };
  }, [form, draftHydrated]);

  React.useEffect(() => {
    if (!isRunning) return;
    if (!batchStartAtRef.current) batchStartAtRef.current = Date.now();
    const tick = setInterval(() => {
      if (!isPaused) {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [isRunning, isPaused]);

  const logQueueRef = React.useRef([]);
  const logRafRef = React.useRef(0);

  const enqueueLog = React.useCallback((entry) => {
    logQueueRef.current.push(entry);
    if (logRafRef.current) return;
    logRafRef.current = requestAnimationFrame(() => {
      logRafRef.current = 0;
      const batch = logQueueRef.current.splice(0, logQueueRef.current.length);
      if (!batch.length) return;
      setLogs((prev) => {
        const next = prev.concat(batch);
        return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
      });
    });
  }, []);

  React.useEffect(() => {
    return () => {
      if (logRafRef.current) cancelAnimationFrame(logRafRef.current);
    };
  }, []);

  const probeFlowConnection = React.useCallback(async () => {
    if (typeof chrome === "undefined" || !chrome.tabs?.query) return;
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const probeTab = (tabId) =>
        new Promise((resolve) => {
          chrome.tabs.sendMessage(tabId, { type: "CHECK_FLOW_PAGE" }, (res) => {
            if (chrome.runtime.lastError) return resolve(null);
            resolve(res && res.isFlowPage ? res : null);
          });
        });

      let nextState = "offline";
      let nextSubState = "offline";
      let targetTabId = null;
      let matchedUrl = "";

      if (activeTab?.id && isFlowUrl(activeTab.url)) {
        const res = await probeTab(activeTab.id);
        if (res) {
          nextState = "active";
          targetTabId = activeTab.id;
          matchedUrl = activeTab.url || "";
        }
      }

      if (nextState === "offline") {
        const flowTabs = await chrome.tabs.query({ url: FLOW_PATTERNS });
        if (flowTabs && flowTabs.length > 0 && flowTabs[0].id) {
          const res = await probeTab(flowTabs[0].id);
          if (res) {
            nextState = activeTab?.id === flowTabs[0].id ? "active" : "background";
            targetTabId = flowTabs[0].id;
            matchedUrl = flowTabs[0].url || "";
          }
        }
      }

      if (nextState !== "offline" && targetTabId) {
        nextSubState = detectFlowUrlSubState(matchedUrl);
        if (nextSubState === "hub" && chrome.scripting?.executeScript) {
          try {
            const [domCheck] = await chrome.scripting.executeScript({
              target: { tabId: targetTabId },
              func: () => Boolean(document.querySelector("textarea, [contenteditable='true']"))
            });
            if (domCheck?.result) nextSubState = "editor";
          } catch {}
        }
      }

      let safeOriginPath = "";
      if (matchedUrl) {
        try {
          const u = new URL(matchedUrl);
          safeOriginPath = `${u.origin}${u.pathname}`;
        } catch {}
      }

      setFlowConn((prev) => {
        const isFlowPage = nextState !== "offline";
        if (
          prev.state === nextState &&
          prev.subState === nextSubState &&
          prev.tabId === targetTabId &&
          prev.isFlowPage === isFlowPage &&
          prev.safeOriginPath === safeOriginPath
        ) {
          return prev;
        }
        return {
          state: nextState,
          subState: nextSubState,
          tabId: targetTabId,
          isFlowPage,
          safeOriginPath
        };
      });

      if (targetTabId && Date.now() - lastSubCheckAtRef.current > 60000) {
        lastSubCheckAtRef.current = Date.now();
        chrome.tabs.sendMessage(targetTabId, { type: "GET_SUBSCRIPTION" }, (res) => {
          if (!chrome.runtime.lastError && res?.subscription) {
            setSubscription((prev) => (prev === res.subscription ? prev : res.subscription));
          }
        });
      }
    } catch {
      setFlowConn((prev) =>
        prev.state === "offline"
          ? prev
          : { state: "offline", subState: "offline", tabId: null, isFlowPage: false, safeOriginPath: "" }
      );
    }
  }, []);

  React.useEffect(() => {
    probeFlowConnection();
    if (typeof chrome === "undefined" || !chrome.tabs) return;

    let debounceTimer = null;
    const scheduleProbe = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(probeFlowConnection, 160);
    };

    chrome.tabs.onActivated?.addListener(scheduleProbe);
    chrome.tabs.onUpdated?.addListener(scheduleProbe);
    chrome.tabs.onRemoved?.addListener(scheduleProbe);

    const fallback = setInterval(() => {
      if (document.visibilityState === "visible") probeFlowConnection();
    }, 5000);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(fallback);
      chrome.tabs.onActivated?.removeListener(scheduleProbe);
      chrome.tabs.onUpdated?.removeListener(scheduleProbe);
      chrome.tabs.onRemoved?.removeListener(scheduleProbe);
    };
  }, [probeFlowConnection]);

  const recordRunLedgerEntry = React.useCallback(
    (statusLabel, statsObj, itemsSnap) => {
      const entry = {
        id: `run-${Date.now()}`,
        timestamp: Date.now(),
        status: statusLabel,
        mode: formRef.current.mode,
        model: formRef.current.model,
        aspectRatio: formRef.current.aspectRatio,
        folderName: lastResolvedFolderRef.current || expandFolderTemplate(formRef.current.folderName, formRef.current),
        totalExpected: statsObj.totalExpected,
        totalDownloaded: statsObj.totalDownloaded,
        totalFailed: statsObj.totalTerminalFailed ?? 0,
        prompts: itemsSnap.map((it) => (typeof it === "string" ? it : it.prompt)).slice(0, 200),
        items: itemsSnap
          .slice(0, 200)
          .map((it, idx) =>
            typeof it === "string"
              ? { idx: idx + 1, prompt: it, continuity: "create-new" }
              : { idx: (it.originalIdx ?? idx) + 1, prompt: it.prompt, continuity: it.continuity || "create-new" }
          )
      };
      const updated = [entry, ...(runHistoryRef.current || [])].slice(0, 25);
      setRunHistory(updated);
    },
    [setRunHistory]
  );

  React.useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.onMessage) return;

    const onMessage = (msg, sender, sendResponse) => {
      switch (msg.type) {
        case "PROMPT_GROUP_STATUS": {
          const data = msg.data;
          setGroupStatus(data);
          if (data.status === "running" || data.status === "queued") {
            setIsRunning(true);
            setIsCancelling(!!data.isCancelling);
            setIsPaused(!!data.isPaused);
          } else {
            setIsRunning(false);
            setIsCancelling(false);
            setIsPaused(false);
            if (
              (data.status === "completed" || data.status === "cancelled") &&
              !completionShownRef.current &&
              data.results?.length > 0 &&
              !dialogInterruptedRef.current
            ) {
              completionShownRef.current = true;
              const acc = recoveryAccumRef.current;
              const sameGroup = acc !== null && data.id === recoveryGroupRef.current;
              const expectedBase = acc
                ? acc.totalExpected
                : data.outputCountPerPrompt * data.totalCount;
              const totalDownloaded =
                (acc?.totalDownloaded ?? 0) + (sameGroup ? 0 : data.totalDownloaded ?? 0);
              const totalUaLost =
                (acc?.totalUnusualActivityLost ?? 0) +
                (sameGroup ? 0 : data.totalUnusualActivityLost ?? 0);
              const totalFailed =
                (acc?.totalTerminalFailed ?? 0) +
                (sameGroup ? 0 : data.totalTerminalFailed ?? 0);
              const totalExpected =
                lastModeRef.current === "agent"
                  ? Math.max(expectedBase, totalDownloaded + totalUaLost + totalFailed)
                  : expectedBase;
              const promptCount = acc ? acc.promptCount : data.totalCount;
              const outputCountPerPrompt = acc
                ? acc.outputCountPerPrompt
                : data.outputCountPerPrompt;
              const isNoDownload =
                lastDownloadQualityRef.current === "no-download" ||
                lastModeRef.current === "createCharacter";
              const outOfCredits = !!data.outOfCredits;

              const statsPayload = {
                totalExpected,
                totalDownloaded,
                totalUnusualActivityLost: totalUaLost,
                totalTerminalFailed: totalFailed,
                promptCount,
                outputCountPerPrompt,
                isNoDownload,
                outOfCredits
              };
              setCompletionStats(statsPayload);
              recordRunLedgerEntry(data.status, statsPayload, lastSubmittedItemsRef.current);

              if (data.status === "completed") {
                const generatedCount = totalExpected - totalUaLost;
                enqueueLog({
                  level: outOfCredits ? "warn" : "info",
                  message: outOfCredits
                    ? `Automation stopped — out of Google Flow credits (${totalDownloaded}/${totalExpected} downloaded)`
                    : isNoDownload
                    ? `Automation complete — ${generatedCount}/${totalExpected} outputs generated`
                    : `Automation complete — ${totalDownloaded}/${totalExpected} outputs downloaded`,
                  timestamp: Date.now()
                });
                setShowCompletionDialog(true);
              }
            }
          }
          break;
        }
        case "VIDEO_GENERATION_PROGRESS": {
          const data = msg.data;
          setVideoProgress((prev) => ({ ...prev, [data.promptIndex]: data }));
          break;
        }
        case "UNUSUAL_ACTIVITY_RECOVERY": {
          setIsRunning(false);
          setIsCancelling(false);
          setIsPaused(false);
          setGroupStatus((curr) => {
            if (curr) {
              const acc = recoveryAccumRef.current;
              recoveryAccumRef.current = acc
                ? {
                    ...acc,
                    totalDownloaded: acc.totalDownloaded + (curr.totalDownloaded ?? 0),
                    totalUnusualActivityLost:
                      acc.totalUnusualActivityLost + (curr.totalUnusualActivityLost ?? 0),
                    totalTerminalFailed:
                      (acc.totalTerminalFailed ?? 0) + (curr.totalTerminalFailed ?? 0)
                  }
                : {
                    totalDownloaded: curr.totalDownloaded ?? 0,
                    totalUnusualActivityLost: curr.totalUnusualActivityLost ?? 0,
                    totalTerminalFailed: curr.totalTerminalFailed ?? 0,
                    totalExpected: curr.outputCountPerPrompt * curr.totalCount,
                    promptCount: curr.totalCount,
                    outputCountPerPrompt: curr.outputCountPerPrompt
                  };
              recoveryGroupRef.current = curr.id;
            }
            return curr;
          });
          (async () => {
            try {
              const oldTabId = (await chrome.tabs.query({ url: FLOW_PATTERNS }))[0]?.id;
              const freshTab = await chrome.tabs.create({ url: FLOW_HOME_URL, active: true });
              if (oldTabId && oldTabId !== freshTab.id) {
                setTimeout(() => {
                  try {
                    chrome.tabs.remove(oldTabId);
                  } catch {}
                }, 2000);
              }
            } catch {}
          })();
          break;
        }
        case "RECOVERY_RESUMING": {
          activeGroupIdRef.current = msg.groupId;
          completionShownRef.current = false;
          dialogInterruptedRef.current = false;
          setIsRunning(true);
          setIsCancelling(false);
          setVideoProgress({});
          break;
        }
        case "REQUEST_IMAGES": {
          const ids = msg.ids ?? [];
          const tabId = sender?.tab?.id;
          if (tabId === undefined) {
            sendResponse({ success: false });
            break;
          }
          (async () => {
            try {
              for (const id of ids) {
                const imgPayload = preparedImagesRef.current[id];
                if (imgPayload) await sendPreparedImage(tabId, id, imgPayload);
              }
              sendResponse({ success: true });
            } catch {
              sendResponse({ success: false });
            }
          })();
          return true;
        }
        case "AUTOMATION_HEARTBEAT": {
          heartbeatAtRef.current = Date.now();
          heartbeatReloadingRef.current = false;
          break;
        }
        case "SHOW_NEW_PROJECT_DIALOG": {
          dialogInterruptedRef.current = true;
          setShowNewProjectDialog(true);
          setIsRunning(false);
          setIsCancelling(false);
          setIsPaused(false);
          break;
        }
        case "SHOW_RATE_LIMIT_DIALOG": {
          dialogInterruptedRef.current = true;
          setShowRateLimitDialog(true);
          setIsRunning(false);
          setIsCancelling(false);
          setIsPaused(false);
          break;
        }
        case "SHOW_AGREE_TERMS_DIALOG": {
          dialogInterruptedRef.current = true;
          setShowAgreeTermsDialog(true);
          setIsRunning(false);
          setIsCancelling(false);
          setIsPaused(false);
          break;
        }
        case "SHOW_TEMP_DOWNLOAD_NOTICE": {
          if (!tempNoticeSeenRef.current) {
            tempNoticeSeenRef.current = true;
            if (pushToast) {
              pushToast({
                id: "temp-dl",
                tone: "info",
                text: "Temporary browser attachment staging active (auto-cleaned)."
              });
            }
          }
          break;
        }
        case "ACTION_LOG": {
          if (msg.data) enqueueLog(msg.data);
          break;
        }
      }
    };

    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, [enqueueLog, pushToast, recordRunLedgerEntry]);

  React.useEffect(() => {
    if (!isRunning || isPaused) {
      heartbeatReloadingRef.current = false;
      return;
    }
    heartbeatAtRef.current = Date.now();
    const timeoutThreshold = form.bgMultiTask ? 75000 : 35000;
    const timer = setInterval(() => {
      if (!heartbeatReloadingRef.current && Date.now() - heartbeatAtRef.current > timeoutThreshold) {
        (async () => {
          try {
            const tabs = await chrome.tabs.query({ url: FLOW_PATTERNS });
            const targetId = tabs[0]?.id;
            if (!targetId) return;
            // Actively ping content script before reloading — avoids false reloads during OS window occlusion
            const alive = await new Promise((resolve) => {
              let settled = false;
              const tm = setTimeout(() => {
                if (!settled) {
                  settled = true;
                  resolve(false);
                }
              }, 4000);
              chrome.tabs.sendMessage(targetId, { type: "CHECK_FLOW_PAGE" }, (res) => {
                clearTimeout(tm);
                if (settled) return;
                settled = true;
                resolve(!chrome.runtime.lastError && Boolean(res?.isFlowPage));
              });
            });
            if (alive) {
              heartbeatAtRef.current = Date.now();
              return;
            }
            if (!heartbeatReloadingRef.current) {
              heartbeatReloadingRef.current = true;
              enqueueLog({
                level: "error",
                message:
                  "Automation heartbeat lost — reloading Flow tab to auto-resume from last checkpoint...",
                timestamp: Date.now()
              });
              chrome.tabs.reload(targetId);
            }
          } catch {}
        })();
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [isRunning, isPaused, form.bgMultiTask, enqueueLog]);

  const updateForm = React.useCallback((patch) => {
    if ("_imageFiles" in patch) {
      const files = patch._imageFiles;
      const arr = files instanceof FileList ? Array.from(files) : Array.isArray(files) ? files : [];
      imageFilesRef.current = arr;
      setUploadedImageCount(arr.length);
      if (arr.length > 0) setMissingCachedImagesMeta([]);
      persistImageTrayCache(arr);
      const { _imageFiles, ...rest } = patch;
      if (Object.keys(rest).length > 0) {
        setForm((prev) => ({ ...prev, ...rest }));
      }
      return;
    }
    setForm((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettingsKeepPrompts = React.useCallback(() => {
    const prevForm = formRef.current;
    setForm((curr) => ({
      ...DEFAULT_FORM,
      promptsText: curr.promptsText,
      splitMode: curr.splitMode
    }));
    setSkippedIndices({});
    setPerRowContinuity({});
    if (pushToast) {
      pushToast({
        id: "reset-settings",
        tone: "info",
        text: "Settings reset to clean defaults (prompts preserved).",
        actionLabel: "Undo",
        onAction: () => setForm(prevForm)
      });
    }
  }, [pushToast]);

  const resolveFlowTabId = React.useCallback(async () => {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (active?.id && isFlowUrl(active.url)) return active.id;
    if (flowConn.tabId) return flowConn.tabId;
    const flowTabs = await chrome.tabs.query({ url: FLOW_PATTERNS });
    if (flowTabs[0]?.id) return flowTabs[0].id;
    return active?.id;
  }, [flowConn.tabId]);

  const isolateFlowWindow = React.useCallback(
    async (messages = {}) => {
      if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;
      const tabId = await resolveFlowTabId();
      if (!tabId || !flowConn.isFlowPage) return;
      chrome.runtime.sendMessage(
        { type: "ISOLATE_FLOW_WINDOW", tabId, focused: false },
        (res) => {
          if (!chrome.runtime.lastError && res?.success && pushToast) {
            pushToast({
              id: "isolate-win",
              tone: "success",
              text: res.alreadyIsolated
                ? messages.already || "Google Flow is already in its own window."
                : messages.isolated || "Moved Google Flow to its own background window."
            });
          }
        }
      );
    },
    [resolveFlowTabId, flowConn.isFlowPage, pushToast]
  );

  const focusOrOpenFlow = React.useCallback(async () => {
    if (typeof chrome === "undefined" || !chrome.tabs) return;
    if (flowConn.tabId) {
      try {
        const tab = await chrome.tabs.update(flowConn.tabId, { active: true });
        if (tab?.windowId) chrome.windows?.update(tab.windowId, { focused: true });
        return;
      } catch {}
    }
    chrome.tabs.create({ url: FLOW_HOME_URL });
  }, [flowConn.tabId]);

  const startAutomation = React.useCallback(
    async (overrideItems) => {
      if (actionLockRef.current || isRunning) return;

      const parsedRaw = parsePrompts(form.promptsText, form.splitMode, form.autoCleanPrefixes);
      const activeItems = Array.isArray(overrideItems)
        ? overrideItems
        : parsedRaw
            .map((p, idx) => ({
              originalIdx: idx,
              prompt: composeFinalPrompt(p, form).split("\n").join(" ").trim(),
              continuity: perRowContinuity[idx] || "create-new"
            }))
            .filter((item) => Boolean(item.prompt) && !skippedIndices[item.originalIdx]);

      if (activeItems.length === 0) return;

      const reqImgs = getRequiredImageCount(form);
      if (reqImgs > 0 && imageFilesRef.current.length < reqImgs) {
        if (pushToast) {
          pushToast({
            id: "missing-imgs",
            tone: "error",
            text: `Attach at least ${reqImgs} reference image(s) before running.`
          });
        }
        return;
      }

      if (!flowConn.isFlowPage) {
        if (pushToast) {
          pushToast({
            id: "need-flow",
            tone: "warn",
            text: "Open Google Flow first, or use Open Flow & Auto-Start."
          });
        }
        return;
      }

      const safeMin = Math.max(0, Math.min(form.delayMin, form.delayMax));
      const safeMax = Math.max(safeMin, Math.max(form.delayMin, form.delayMax));
      if (safeMin !== form.delayMin || safeMax !== form.delayMax) {
        setForm((prev) => ({ ...prev, delayMin: safeMin, delayMax: safeMax }));
      }

      const resolvedFolder = expandFolderTemplate(form.folderName, form);
      lastResolvedFolderRef.current = resolvedFolder;

      actionLockRef.current = true;
      setArmedAutoStart(false);
      setIsRunning(true);
      setIsCancelling(false);
      setElapsedSeconds(0);
      batchStartAtRef.current = Date.now();
      setVideoProgress({});
      completionShownRef.current = false;
      dialogInterruptedRef.current = false;
      tempNoticeSeenRef.current = false;
      recoveryAccumRef.current = null;
      recoveryGroupRef.current = null;
      lastDownloadQualityRef.current = form.downloadQuality;
      lastModeRef.current = form.mode;
      preparedImagesRef.current = {};

      try {
        const tabId = await resolveFlowTabId();
        if (!tabId) throw new Error("No Google Flow tab found");
        if (form.bgMultiTask) {
          if (flowConn.state === "background") {
            await new Promise((resolve) => {
              chrome.runtime.sendMessage(
                { type: "ISOLATE_FLOW_WINDOW", tabId, focused: false },
                () => resolve()
              );
            });
          }
          await new Promise((resolve) => {
            chrome.runtime.sendMessage(
              { type: "SET_BG_MULTITASK", tabId, enabled: true },
              () => resolve()
            );
          });
        } else if (flowConn.state === "background") {
          try {
            await chrome.tabs.update(tabId, { active: true });
          } catch {}
        }

        const uploadedIds = [];
        if (IMAGE_INPUT_MODES.includes(form.mode) && imageFilesRef.current.length > 0) {
          for (const file of imageFilesRef.current) {
            const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const base64 = await readFileAsDataUrl(file);
            const imgData = { base64, name: file.name };
            await sendPreparedImage(tabId, id, imgData);
            preparedImagesRef.current[id] = imgData;
            uploadedIds.push(id);
          }
        }

        const groupId = `group-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        activeGroupIdRef.current = groupId;

        const payloads = activeItems.map((item, runIdx) => {
          const pairIdx = item.originalIdx ?? runIdx;
          let imageIds = item.boundImageIds;
          const isReuseFrame = form.mode === "imageToVideo" && item.continuity === "reuse" && runIdx > 0;

          if (!imageIds && uploadedIds.length > 0 && !isReuseFrame) {
            if (form.mode === "componentsToVideo") {
              const count = form.maxImagesPerPrompt;
              const start = (pairIdx * count) % uploadedIds.length;
              imageIds = Array.from(
                { length: count },
                (_, offset) => uploadedIds[(start + offset) % uploadedIds.length]
              );
            } else if (form.frameProcessingMode === "startAndEnd") {
              const first = (pairIdx * 2) % uploadedIds.length;
              const second = (pairIdx * 2 + 1) % uploadedIds.length;
              imageIds = [uploadedIds[first], uploadedIds[second]];
            } else {
              imageIds = [uploadedIds[pairIdx % uploadedIds.length]];
            }
          }

          return {
            promptIndex: (form.fileNameStartIndex ?? 1) + pairIdx,
            prompt: item.prompt,
            mode: form.mode,
            imageMode: item.continuity || "create-new",
            reuseLastImage: isReuseFrame,
            aspectRatio: form.aspectRatio,
            outputCount: form.mode === "createCharacter" ? 1 : form.outputCount,
            model: form.model,
            folderName: resolvedFolder,
            autoChangeFileName: form.autoChangeFileName,
            autoDownloadResourceQuality:
              form.mode === "createCharacter" ? "no-download" : form.downloadQuality,
            maxRetries: form.maxRetries,
            isConcat: form.isConcat,
            imageIds,
            frameProcessingMode: form.frameProcessingMode,
            omniFlashDuration: isOmniModel(form.model) ? form.omniFlashDuration : undefined,
            videoResolution: form.videoResolution,
            thinkingLevel: form.model === THINKING_MODEL ? form.thinkingLevel : undefined,
            characters: CHARACTER_MODES.includes(form.mode)
              ? form.characterNames
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : undefined,
            sceneName:
              VIDEO_MODES.includes(form.mode) && form.sceneName.trim()
                ? form.sceneName.trim()
                : undefined,
            downloadScene:
              VIDEO_MODES.includes(form.mode) && form.sceneName.trim()
                ? form.downloadScene
                : undefined
          };
        });

        lastSubmittedItemsRef.current = activeItems.map((it, i) => ({
          ...it,
          boundImageIds: payloads[i]?.imageIds
        }));

        chrome.tabs.sendMessage(
          tabId,
          {
            type: "AUTO_FILL_FLOW",
            payloads,
            groupId,
            concurrentPrompts: form.concurrentPrompts,
            promptDelaySecondsMin: safeMin,
            promptDelaySecondsMax: safeMax
          },
          (resp) => {
            actionLockRef.current = false;
            if (chrome.runtime.lastError) {
              setIsRunning(false);
              enqueueLog({
                level: "error",
                message: `Failed to start: ${chrome.runtime.lastError.message}`,
                timestamp: Date.now()
              });
            } else if (!resp?.success) {
              setIsRunning(false);
            }
          }
        );
      } catch (err) {
        actionLockRef.current = false;
        setIsRunning(false);
        enqueueLog({
          level: "error",
          message: `Error: ${err instanceof Error ? err.message : String(err)}`,
          timestamp: Date.now()
        });
      }
    },
    [form, flowConn, isRunning, skippedIndices, perRowContinuity, resolveFlowTabId, enqueueLog, pushToast]
  );

  const armOpenFlowAndStart = React.useCallback(() => {
    setArmedAutoStart(true);
    focusOrOpenFlow();
  }, [focusOrOpenFlow]);

  React.useEffect(() => {
    if (!armedAutoStart) return;
    if (flowConn.isFlowPage && flowConn.subState === "editor" && !isRunning) {
      setArmedAutoStart(false);
      setTimeout(() => startAutomation(), 350);
      return;
    }
    const timeoutMs = flowConn.subState === "hub" ? 180000 : 45000;
    const safetyTimer = setTimeout(() => {
      setArmedAutoStart(false);
      if (pushToast) {
        pushToast({
          id: "arm-timeout",
          tone: "warn",
          text: "Auto-Start disarmed — open a Google Flow project editor, then click Run."
        });
      }
    }, timeoutMs);
    return () => clearTimeout(safetyTimer);
  }, [armedAutoStart, flowConn.isFlowPage, flowConn.subState, isRunning, startAutomation, pushToast]);

  const cancelAutomation = React.useCallback(async () => {
    const gid = activeGroupIdRef.current ?? groupStatus?.id;
    if (!gid || isCancelling) return;
    setIsCancelling(true);
    try {
      const tabId = await resolveFlowTabId();
      if (!tabId) {
        setIsRunning(false);
        setIsCancelling(false);
        return;
      }
      chrome.tabs.sendMessage(tabId, { type: "CANCEL_PROMPT_GROUP", groupId: gid });
      chrome.runtime.sendMessage({ type: "SET_BG_MULTITASK", tabId, enabled: false }, () => {});
    } catch {
      setIsRunning(false);
      setIsCancelling(false);
    }
  }, [groupStatus, isCancelling, resolveFlowTabId]);

  const pauseAutomation = React.useCallback(async () => {
    const gid = activeGroupIdRef.current ?? groupStatus?.id;
    if (!gid) return;
    try {
      const tabId = await resolveFlowTabId();
      if (tabId) chrome.tabs.sendMessage(tabId, { type: "PAUSE_PROMPT_GROUP", groupId: gid });
    } catch {}
  }, [groupStatus, resolveFlowTabId]);

  const resumeAutomation = React.useCallback(async () => {
    const gid = activeGroupIdRef.current ?? groupStatus?.id;
    if (!gid) return;
    try {
      const tabId = await resolveFlowTabId();
      if (tabId) chrome.tabs.sendMessage(tabId, { type: "RESUME_PROMPT_GROUP", groupId: gid });
    } catch {}
  }, [groupStatus, resolveFlowTabId]);

  const triggerClearCache = React.useCallback(async () => {
    setIsClearingCache(true);
    try {
      const tabId = await resolveFlowTabId();
      if (tabId) {
        chrome.tabs.sendMessage(tabId, { type: "CLEAR_CACHE_REQUEST" }, () => {});
      }
      if (pushToast) {
        pushToast({ id: "cache-clear", tone: "success", text: "Flow page storage cache cleared." });
      }
    } catch {}
    setTimeout(() => setIsClearingCache(false), 1400);
  }, [resolveFlowTabId, pushToast]);

  const retryFailedPrompts = React.useCallback(() => {
    if (!groupStatus?.results) return;
    const failedIndices = new Set(
      groupStatus.results
        .filter((r) => !r.success || (r.terminalFailedLost ?? 0) > 0)
        .map((r) => r.index)
    );
    const prevSubmitted = lastSubmittedItemsRef.current;
    const retryItems = prevSubmitted.filter((_, runIdx) => failedIndices.has(runIdx));
    if (retryItems.length === 0) return;
    setShowCompletionDialog(false);
    setTimeout(() => startAutomation(retryItems), 80);
  }, [groupStatus, startAutomation]);

  const probeSelectorsOnFlow = React.useCallback(
    async (selectorsMap) => {
      if (typeof chrome === "undefined" || !chrome.scripting?.executeScript) {
        throw new Error("Live DOM probe requires Chrome scripting API");
      }
      const tabId = await resolveFlowTabId();
      if (!tabId || !flowConn.isFlowPage) {
        throw new Error("Open Google Flow tab first to test selectors");
      }
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId },
        func: (selMap) => {
          const report = {};
          for (const [key, rawSel] of Object.entries(selMap)) {
            if (!rawSel || rawSel.includes("{") || rawSel.includes(":contains(")) {
              report[key] = { status: "template", count: 0 };
              continue;
            }
            try {
              const nodes = document.querySelectorAll(rawSel);
              const visibleCount = Array.from(nodes).filter(
                (el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0
              ).length;
              report[key] = {
                status: nodes.length > 0 ? "matched" : "missing",
                count: nodes.length,
                visibleCount
              };
            } catch {
              report[key] = { status: "invalid", count: 0, visibleCount: 0 };
            }
          }
          return report;
        },
        args: [selectorsMap]
      });
      return injection?.result || {};
    },
    [resolveFlowTabId, flowConn.isFlowPage]
  );

  const highlightSelectorOnFlow = React.useCallback(
    async (selectorKey, rawSelector) => {
      if (typeof chrome === "undefined" || !chrome.scripting?.executeScript) {
        throw new Error("Live DOM highlight requires Chrome scripting API");
      }
      if (!rawSelector || rawSelector.includes("{") || rawSelector.includes(":contains(")) {
        return { status: "template", count: 0, visibleCount: 0 };
      }
      const tabId = await resolveFlowTabId();
      if (!tabId || !flowConn.isFlowPage) {
        throw new Error("Open Google Flow tab first to highlight selector");
      }
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId },
        func: (key, sel) => {
          const prevBadge = document.getElementById("__veo_sel_highlight_badge__");
          if (prevBadge) prevBadge.remove();
          document.querySelectorAll("[data-veo-highlighted]").forEach((el) => {
            el.style.outline = el.getAttribute("data-veo-prev-outline") || "";
            el.style.outlineOffset = "";
            el.removeAttribute("data-veo-highlighted");
            el.removeAttribute("data-veo-prev-outline");
          });

          let nodes;
          try {
            nodes = Array.from(document.querySelectorAll(sel));
          } catch {
            return { status: "invalid", count: 0, visibleCount: 0 };
          }
          if (nodes.length === 0) {
            return { status: "missing", count: 0, visibleCount: 0 };
          }
          const visibleNodes = nodes.filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          const target = visibleNodes[0] || nodes[0];
          const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
          target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center", inline: "nearest" });
          target.setAttribute("data-veo-highlighted", "true");
          target.setAttribute("data-veo-prev-outline", target.style.outline || "");
          target.style.outline = "3px solid #F59E0B";
          target.style.outlineOffset = "3px";

          const rect = target.getBoundingClientRect();
          const pill = document.createElement("div");
          pill.id = "__veo_sel_highlight_badge__";
          pill.textContent = `Veo Selector: ${key} (${visibleNodes.length}/${nodes.length} visible)`;
          Object.assign(pill.style, {
            position: "fixed",
            top: `${Math.max(8, rect.top - 30)}px`,
            left: `${Math.max(8, Math.min(window.innerWidth - 260, rect.left))}px`,
            zIndex: "2147483647",
            padding: "4px 10px",
            borderRadius: "999px",
            background: "#090d13",
            color: "#F59E0B",
            border: "1px solid #F59E0B",
            fontFamily: "system-ui, sans-serif",
            fontSize: "12px",
            fontWeight: "700",
            boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
            pointerEvents: "none"
          });
          document.body.appendChild(pill);

          setTimeout(() => {
            if (pill.parentNode) pill.remove();
            if (target.getAttribute("data-veo-highlighted")) {
              target.style.outline = target.getAttribute("data-veo-prev-outline") || "";
              target.style.outlineOffset = "";
              target.removeAttribute("data-veo-highlighted");
              target.removeAttribute("data-veo-prev-outline");
            }
          }, 1800);

          return {
            status: "matched",
            count: nodes.length,
            visibleCount: visibleNodes.length,
            tag: target.tagName.toLowerCase()
          };
        },
        args: [selectorKey, rawSelector]
      });
      return injection?.result || { status: "missing", count: 0, visibleCount: 0 };
    },
    [resolveFlowTabId, flowConn.isFlowPage]
  );

  const buildDiagnosticBundle = React.useCallback(
    (activeConfig, probeResults = {}) => {
      const fCurr = formRef.current;
      const parsed = parsePrompts(fCurr.promptsText, fCurr.splitMode, fCurr.autoCleanPrefixes);
      const activeCount = parsed.filter((_, idx) => !skippedIndices[idx]).length;
      const pairing = resolveAssetPairing(parsed.length, uploadedImageCount, fCurr);
      const manifestVer =
        typeof chrome !== "undefined" && chrome.runtime?.getManifest
          ? chrome.runtime.getManifest().version
          : "2.4.0";

      return {
        meta: {
          extensionVersion: manifestVer,
          exportedAt: new Date().toISOString(),
          viewport:
            typeof window !== "undefined"
              ? { width: window.innerWidth || 0, height: window.innerHeight || 0 }
              : null
        },
        flowTabState: {
          connectionState: flowConn.state,
          subState: flowConn.subState,
          isFlowPage: flowConn.isFlowPage,
          urlOriginAndPathnameOnly: flowConn.safeOriginPath || null,
          selectorProbeMatrix: probeResults
        },
        selectorConfig: {
          version: activeConfig?.version || "builtin",
          selectorCount: Object.keys(activeConfig?.selectors || {}).length
        },
        engineConfig: {
          mode: fCurr.mode,
          model: fCurr.model,
          aspectRatio: fCurr.aspectRatio,
          outputCount: fCurr.outputCount,
          downloadQuality: fCurr.downloadQuality,
          splitMode: fCurr.splitMode,
          autoCleanPrefixes: fCurr.autoCleanPrefixes,
          styleWrapperActive: Boolean(
            fCurr.applyStyleWrapper && (fCurr.stylePrefix?.trim() || fCurr.styleSuffix?.trim())
          ),
          delaySeconds: [fCurr.delayMin, fCurr.delayMax],
          maxRetries: fCurr.maxRetries,
          totalParsedPrompts: parsed.length,
          activePrompts: activeCount,
          skippedCount: Object.values(skippedIndices).filter(Boolean).length,
          continuityReuseCount: Object.values(perRowContinuity).filter((v) => v === "reuse").length,
          uploadedImageCount,
          pairingSummary: pairing
        },
        recentExecutionLog: (logsRef.current || []).slice(-25).map((entry) => ({
          timestamp: entry.timestamp,
          level: entry.level,
          message: String(entry.message || "").slice(0, 240)
        }))
      };
    },
    [flowConn, skippedIndices, perRowContinuity, uploadedImageCount]
  );

  const loadRemoteConfig = React.useCallback(async (rawUrl) => {
    let parsed;
    try {
      parsed = new URL(String(rawUrl || "").trim());
    } catch {
      throw new Error("Invalid URL");
    }
    if (parsed.protocol !== "https:") {
      throw new Error("Remote config must use HTTPS");
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
      host === "[::1]"
    ) {
      throw new Error("Private/local hosts are blocked");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let resp;
    try {
      resp = await fetch(parsed.toString(), {
        method: "GET",
        signal: controller.signal,
        credentials: "omit",
        cache: "no-store"
      });
    } finally {
      clearTimeout(timer);
    }
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const body = await resp.json();
    if (!body || typeof body !== "object" || !body.selectors || typeof body.selectors !== "object" || Array.isArray(body.selectors)) {
      throw new Error("Response missing valid 'selectors' object");
    }

    const cleanSelectors = {};
    for (const [k, v] of Object.entries(body.selectors)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      if (typeof v === "string" && v.trim().length > 0 && v.length <= 1024) {
        cleanSelectors[k] = v.trim();
      }
    }
    if (Object.keys(cleanSelectors).length === 0) {
      throw new Error("No valid CSS selectors in remote config");
    }

    const cfg = {
      version: typeof body.version === "string" ? body.version.slice(0, 64) : "remote",
      selectors: cleanSelectors
    };
    await chrome.storage.local.set({
      remoteConfigUrl: parsed.toString(),
      cachedConfig: cfg,
      lastConfigLoadTime: Date.now()
    });
    chrome.runtime.sendMessage({ type: "INVALIDATE_CONFIG_CACHE" });
    return cfg;
  }, []);

  return {
    form,
    updateForm,
    resetSettingsKeepPrompts,
    uploadedImageCount,
    restoredFiles,
    missingCachedImagesMeta,
    skippedIndices,
    setSkippedIndices,
    perRowContinuity,
    setPerRowContinuity,
    armedAutoStart,
    setArmedAutoStart,
    armOpenFlowAndStart,
    runHistory,
    clearRunHistory: () => setRunHistory([]),
    elapsedSeconds,
    logs,
    clearLogs: () => setLogs([]),
    groupStatus,
    videoProgress,
    isRunning,
    isCancelling,
    isPaused,
    flowConn,
    focusOrOpenFlow,
    isolateFlowWindow,
    subscription,
    showNewProjectDialog,
    dismissNewProjectDialog: () => setShowNewProjectDialog(false),
    showRateLimitDialog,
    dismissRateLimitDialog: () => setShowRateLimitDialog(false),
    showAgreeTermsDialog,
    dismissAgreeTermsDialog: () => setShowAgreeTermsDialog(false),
    showTempDownloadDialog,
    dismissTempDownloadDialog: () => setShowTempDownloadDialog(false),
    showCompletionDialog,
    dismissCompletionDialog: () => setShowCompletionDialog(false),
    completionStats,
    startAutomation,
    cancelAutomation,
    pauseAutomation,
    resumeAutomation,
    retryFailedPrompts,
    probeSelectorsOnFlow,
    highlightSelectorOnFlow,
    buildDiagnosticBundle,
    triggerClearCache,
    isClearingCache,
    loadRemoteConfig
  };
}
