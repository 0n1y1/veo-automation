(function () {
  "use strict";

  // Passive MAIN-world mouse tracker so background CDP clicks never jump to (0, 0)
  if (!window.__veoMouseTrackerInstalled) {
    Object.defineProperty(window, "__veoMouseTrackerInstalled", {
      value: true,
      configurable: false,
      enumerable: false,
      writable: false,
    });
    document.addEventListener(
      "mousemove",
      (evt) => {
        window.__lastMouseX = evt.clientX;
        window.__lastMouseY = evt.clientY;
      },
      { passive: true }
    );
  }

  // Singleton guard against duplicate injection
  if (window.__veoUploadBridgeInstalled) {
    return;
  }
  Object.defineProperty(window, "__veoUploadBridgeInstalled", {
    value: true,
    configurable: false,
    enumerable: false,
    writable: false,
  });

  const CAPTURE_TIMEOUT_MS = 8000;
  const MAX_BASE64_LENGTH = 48 * 1024 * 1024; // ~36 MB decoded binary safety cap
  const ALLOWED_MIME_RE = /^(image\/(jpeg|jpg|png|webp|gif|bmp|avif)|video\/(mp4|webm|quicktime))$/i;

  // Extract optional handshake token from script URL (?token=...) without exposing it on DOM/window
  const expectedToken = (() => {
    try {
      if (document.currentScript && document.currentScript.src) {
        const tok = new URL(document.currentScript.src).searchParams.get("token");
        if (tok) return tok;
      }
    } catch {}
    try {
      const stack = new Error().stack || "";
      const match = stack.match(/catch-upload-file\.js\?([^\s)'"]+)/);
      if (match && match[1]) {
        const tok = new URLSearchParams(match[1].split(":")[0]).get("token");
        if (tok) return tok;
      }
    } catch {}
    try {
      if (typeof performance !== "undefined" && performance.getEntriesByType) {
        const entries = performance.getEntriesByType("resource");
        for (let i = entries.length - 1; i >= 0; i--) {
          const name = entries[i] && entries[i].name;
          if (typeof name === "string" && name.includes("catch-upload-file.js?")) {
            const tok = new URL(name).searchParams.get("token");
            if (tok) return tok;
          }
        }
      }
    } catch {}
    return null;
  })();

  let capturedFileInput = null;
  let captureWatchdog = null;

  function releaseCaptureState(reason) {
    if (captureWatchdog !== null) {
      clearTimeout(captureWatchdog);
      captureWatchdog = null;
    }
    capturedFileInput = null;
    if (reason === "timeout" || reason === "error") {
      try {
        document.documentElement.removeAttribute("data-veo-active");
      } catch {
        // Ignore DOM attribute removal errors
      }
    }
  }

  function emitUploadAck(detail) {
    try {
      document.dispatchEvent(new CustomEvent("VEO_UPLOAD_FILE_ACK", { detail }));
    } catch {
      // Ignore event dispatch failures
    }
  }

  function sanitizeUploadFilename(rawName, mimeType) {
    const extMap = {
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif",
      "video/mp4": ".mp4",
      "video/webm": ".webm",
    };
    const defaultExt = extMap[(mimeType || "").toLowerCase()] || ".jpg";
    const cleaned = String(rawName || "")
      .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, "_")
      .replace(/^\.+|\.+$/g, "")
      .trim()
      .slice(0, 120);
    if (!cleaned) {
      return `ref-${Date.now()}${defaultExt}`;
    }
    return /\.[a-z0-9]{2,5}$/i.test(cleaned) ? cleaned : `${cleaned}${defaultExt}`;
  }

  const nativeInputClick = HTMLInputElement.prototype.click;

  HTMLInputElement.prototype.click = function (...args) {
    const isVeoInterceptActive =
      this instanceof HTMLInputElement &&
      this.type === "file" &&
      document.documentElement.getAttribute("data-veo-active") === "true";

    if (!isVeoInterceptActive) {
      return nativeInputClick.apply(this, args);
    }

    releaseCaptureState("rearm");
    capturedFileInput = this;
    captureWatchdog = setTimeout(() => {
      console.warn("[VeoUploadBridge] File input interception timed out after 8000ms; restoring native picker.");
      releaseCaptureState("timeout");
      emitUploadAck({ success: false, error: "Capture timeout expired" });
    }, CAPTURE_TIMEOUT_MS);
  };

  document.addEventListener("VEO_UPLOAD_FILE_DATA", (event) => {
    const payload = event && event.detail;
    if (!payload || typeof payload !== "object") {
      return;
    }

    // Verify handshake token whenever content.js initialized the bridge with ?token=...
    if (expectedToken !== null && payload.token !== expectedToken) {
      console.warn("[VeoUploadBridge] Rejected VEO_UPLOAD_FILE_DATA with invalid handshake token.");
      emitUploadAck({ success: false, error: "Invalid handshake token" });
      return;
    }

    const targetInput = capturedFileInput;
    if (!targetInput) {
      emitUploadAck({ success: false, error: "No intercepted file input awaiting data" });
      return;
    }

    try {
      const rawBase64 = typeof payload.base64 === "string" ? payload.base64 : "";
      if (!rawBase64 || rawBase64.length > MAX_BASE64_LENGTH) {
        throw new Error(
          rawBase64 ? "Base64 payload exceeds 36MB safety limit" : "Empty base64 payload"
        );
      }

      const commaIdx = rawBase64.indexOf(",");
      const cleanBase64 = (commaIdx >= 0 ? rawBase64.slice(commaIdx + 1) : rawBase64).trim();
      const binaryStr = atob(cleanBase64);
      const byteLength = binaryStr.length;
      const bytes = new Uint8Array(byteLength);
      for (let idx = 0; idx < byteLength; idx++) {
        bytes[idx] = binaryStr.charCodeAt(idx);
      }

      const rawMime = typeof payload.mimeType === "string" ? payload.mimeType.trim() : "";
      const safeMime = ALLOWED_MIME_RE.test(rawMime) ? rawMime : "image/jpeg";
      const safeName = sanitizeUploadFilename(payload.filename, safeMime);

      const blob = new Blob([bytes], { type: safeMime });
      const file = new File([blob], safeName, {
        type: safeMime,
        lastModified: Date.now(),
      });

      const transfer = new DataTransfer();
      transfer.items.add(file);
      targetInput.files = transfer.files;

      targetInput.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      targetInput.dispatchEvent(new Event("input", { bubbles: true, composed: true }));

      releaseCaptureState("done");
      emitUploadAck({ success: true, filename: safeName, size: byteLength });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn("[VeoUploadBridge] Failed to inject file into input:", message);
      releaseCaptureState("error");
      emitUploadAck({ success: false, error: message });
    }
  });
})();
