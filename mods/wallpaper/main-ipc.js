/* __AGY_WALLPAPER_IPC_START__ */
(function () {
  try {
    if (globalThis.__AGY_WALLPAPER_IPC_INSTALLED__) return;
    globalThis.__AGY_WALLPAPER_IPC_INSTALLED__ = true;

    const electron = require("electron");
    const fs = require("node:fs");
    const path = require("node:path");
    const os = require("node:os");
    const { ipcMain, dialog, shell, BrowserWindow } = electron || {};
    if (!ipcMain || typeof ipcMain.handle !== "function") return;

    const WALLPAPER_DIR = path.join(
      os.homedir(),
      ".gemini",
      "antigravity",
      "scratch",
      "agy-suite",
      "wallpapers"
    );
    const CONFIG_PATH = path.join(WALLPAPER_DIR, "config.json");
    const MIME_MAP = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".bmp": "image/bmp",
      ".avif": "image/avif",
      ".svg": "image/svg+xml"
    };
    const EXT_FROM_MIME = {
      "image/png": ".png",
      "image/jpeg": ".jpg",
      "image/webp": ".webp",
      "image/gif": ".gif",
      "image/bmp": ".bmp",
      "image/avif": ".avif",
      "image/svg+xml": ".svg"
    };

    function ensureDir() {
      if (!fs.existsSync(WALLPAPER_DIR)) {
        fs.mkdirSync(WALLPAPER_DIR, { recursive: true });
      }
    }

    function readConfig() {
      ensureDir();
      try {
        if (fs.existsSync(CONFIG_PATH)) {
          const raw = fs.readFileSync(CONFIG_PATH, "utf8");
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") return parsed;
        }
      } catch (_) {}
      return null;
    }

    function writeConfig(cfg) {
      ensureDir();
      const tmp = CONFIG_PATH + "." + process.pid + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(cfg || {}, null, 2), "utf8");
      try {
        fs.renameSync(tmp, CONFIG_PATH);
      } catch (_) {
        fs.copyFileSync(tmp, CONFIG_PATH);
        try { fs.unlinkSync(tmp); } catch (__) {}
      }
    }

    function listImages() {
      ensureDir();
      const out = [];
      let names = [];
      try {
        names = fs.readdirSync(WALLPAPER_DIR);
      } catch (_) {
        return out;
      }
      for (const name of names) {
        const ext = path.extname(name).toLowerCase();
        if (!MIME_MAP[ext]) continue;
        const full = path.join(WALLPAPER_DIR, name);
        try {
          const st = fs.statSync(full);
          if (!st.isFile() || st.size <= 0 || st.size > 40 * 1024 * 1024) continue;
          out.push({
            file: name,
            name: path.basename(name, ext),
            size: st.size,
            mtime: st.mtimeMs || 0
          });
        } catch (_) {}
      }
      out.sort((a, b) => (b.mtime || 0) - (a.mtime || 0));
      return out;
    }

    function safeImagePath(fileName) {
      if (!fileName || typeof fileName !== "string") return null;
      const base = path.basename(fileName);
      if (!base || base !== fileName) return null;
      const ext = path.extname(base).toLowerCase();
      if (!MIME_MAP[ext]) return null;
      return path.join(WALLPAPER_DIR, base);
    }

    function readImageDataUrl(fileName) {
      const full = safeImagePath(fileName);
      if (!full || !fs.existsSync(full)) return null;
      const ext = path.extname(full).toLowerCase();
      const mime = MIME_MAP[ext] || "image/png";
      const buf = fs.readFileSync(full);
      return "data:" + mime + ";base64," + buf.toString("base64");
    }

    function sanitizeBaseName(rawName) {
      const cleaned = String(rawName || "wallpaper")
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
        .replace(/\s+/g, "_")
        .slice(0, 48);
      return cleaned || "wallpaper";
    }

    function uniqueDestName(baseName, ext) {
      ensureDir();
      let candidate = baseName + ext;
      let idx = 1;
      while (fs.existsSync(path.join(WALLPAPER_DIR, candidate))) {
        candidate = baseName + "_" + idx + ext;
        idx += 1;
      }
      return candidate;
    }

    function registerHandler(channel, fn) {
      try { ipcMain.removeHandler(channel); } catch (_) {}
      ipcMain.handle(channel, fn);
    }

    /* ── 本地全部对话累计 Token 统计（只读 conversations/*.db 的 gen_metadata，零写入） ── */
    const CONV_DIR = path.join(os.homedir(), ".gemini", "antigravity", "conversations");
    const SUMMARY_DB = path.join(os.homedir(), ".gemini", "antigravity", "conversation_summaries.db");
    let tokenStatsCache = null;
    let tokenStatsPending = null;

    function pbReadVarint(buf, pos) {
      let result = 0;
      let mul = 1;
      for (let n = 0; n < 10; n += 1) {
        if (pos >= buf.length) return null;
        const b = buf[pos++];
        result += (b & 0x7f) * mul;
        if (!(b & 0x80)) return { value: result, pos };
        mul *= 128;
      }
      return null;
    }

    /* 遍历一层 protobuf：回调 (field, wireType, value | Uint8Array) */
    function pbWalk(buf, onField) {
      let pos = 0;
      while (pos < buf.length) {
        const k = pbReadVarint(buf, pos);
        if (!k) return false;
        pos = k.pos;
        const field = Math.floor(k.value / 8);
        const wt = k.value % 8;
        if (wt === 0) {
          const v = pbReadVarint(buf, pos);
          if (!v) return false;
          pos = v.pos;
          if (onField(field, 0, v.value) === false) return true;
        } else if (wt === 2) {
          const l = pbReadVarint(buf, pos);
          if (!l) return false;
          pos = l.pos;
          if (pos + l.value > buf.length) return false;
          if (onField(field, 2, buf.subarray(pos, pos + l.value)) === false) return true;
          pos += l.value;
        } else if (wt === 1) { pos += 8; }
        else if (wt === 5) { pos += 4; }
        else return false;
      }
      return true;
    }

    /* gen_metadata 行 → 1(msg).4(msg).{2: 新输入, 3: 输出, 5: 缓存读取} */
    function decodeUsage(data) {
      let usage = null;
      pbWalk(data, (f1, w1, v1) => {
        if (f1 !== 1 || w1 !== 2) return true;
        pbWalk(v1, (f2, w2, v2) => {
          if (f2 !== 4 || w2 !== 2) return true;
          const u = { input: 0, output: 0, cacheRead: 0 };
          pbWalk(v2, (f3, w3, v3) => {
            if (w3 !== 0) return true;
            if (f3 === 2) u.input = v3;
            else if (f3 === 3) u.output = v3;
            else if (f3 === 5) u.cacheRead = v3;
            return true;
          });
          usage = u;
          return false;
        });
        return false;
      });
      return usage;
    }

    async function computeTokenStats() {
      const { DatabaseSync } = require("node:sqlite");
      const titles = {};
      try {
        const sdb = new DatabaseSync(SUMMARY_DB, { readOnly: true });
        for (const r of sdb.prepare("SELECT conversation_id, title FROM conversation_summaries").all()) {
          titles[r.conversation_id] = r.title || "";
        }
        sdb.close();
      } catch (_) {}
      let files = [];
      try { files = fs.readdirSync(CONV_DIR).filter((n) => n.endsWith(".db")); } catch (_) {}
      const total = { conversations: 0, calls: 0, input: 0, output: 0, cacheRead: 0 };
      const convs = [];
      for (const name of files) {
        const id = name.slice(0, -3);
        try {
          const db = new DatabaseSync(path.join(CONV_DIR, name), { readOnly: true });
          const c = { id, title: titles[id] || "", calls: 0, input: 0, output: 0, cacheRead: 0 };
          for (const row of db.prepare("SELECT data FROM gen_metadata").iterate()) {
            const u = row.data ? decodeUsage(row.data) : null;
            if (!u) continue;
            c.calls += 1; c.input += u.input; c.output += u.output; c.cacheRead += u.cacheRead;
          }
          db.close();
          if (c.calls > 0) {
            total.conversations += 1;
            total.calls += c.calls; total.input += c.input; total.output += c.output; total.cacheRead += c.cacheRead;
            convs.push(c);
          }
        } catch (_) {}
        await new Promise((r) => setImmediate(r));
      }
      convs.sort((a, b) => (b.input + b.output + b.cacheRead) - (a.input + a.output + a.cacheRead));
      return { ok: true, at: Date.now(), total, top: convs.slice(0, 5) };
    }

    registerHandler("agy-wallpaper:get-token-stats", async (_ev, force) => {
      try {
        if (!force && tokenStatsCache && Date.now() - tokenStatsCache.at < 90 * 1000) return tokenStatsCache;
        if (!tokenStatsPending) {
          tokenStatsPending = computeTokenStats().then((r) => { tokenStatsCache = r; return r; }).finally(() => { tokenStatsPending = null; });
        }
        return await tokenStatsPending;
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    registerHandler("agy-wallpaper:get-state", async () => {
      const config = readConfig();
      const images = listImages();
      let activeDataUrl = null;
      if (config && config.mode === "image" && config.imageFile) {
        try {
          activeDataUrl = readImageDataUrl(config.imageFile);
        } catch (_) {}
      }
      return {
        ok: true,
        dir: WALLPAPER_DIR,
        config,
        images,
        activeDataUrl
      };
    });

    registerHandler("agy-wallpaper:save-config", async (_ev, cfg) => {
      try {
        writeConfig(cfg);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    registerHandler("agy-wallpaper:read-image", async (_ev, fileName) => {
      try {
        const dataUrl = readImageDataUrl(fileName);
        if (!dataUrl) return { ok: false, error: "not_found" };
        return { ok: true, file: fileName, dataUrl };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    registerHandler("agy-wallpaper:pick-image", async (ev) => {
      try {
        ensureDir();
        const win = BrowserWindow && ev && ev.sender ? BrowserWindow.fromWebContents(ev.sender) : null;
        const result = await dialog.showOpenDialog(win || undefined, {
          title: "选择自定义 UI 壁纸图片",
          properties: ["openFile", "multiSelections"],
          filters: [
            { name: "图片文件", extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"] }
          ]
        });
        if (!result || result.canceled || !Array.isArray(result.filePaths) || result.filePaths.length === 0) {
          return { ok: true, canceled: true, added: [], images: listImages() };
        }
        const added = [];
        for (const srcPath of result.filePaths) {
          const ext = path.extname(srcPath).toLowerCase();
          if (!MIME_MAP[ext]) continue;
          const srcResolved = path.resolve(srcPath);
          const dirResolved = path.resolve(WALLPAPER_DIR);
          let destFile;
          if (path.dirname(srcResolved).toLowerCase() === dirResolved.toLowerCase()) {
            destFile = path.basename(srcResolved);
          } else {
            const base = sanitizeBaseName(path.basename(srcPath, ext));
            destFile = uniqueDestName(base, ext);
            fs.copyFileSync(srcResolved, path.join(WALLPAPER_DIR, destFile));
          }
          added.push(destFile);
        }
        const firstFile = added[0] || null;
        const firstDataUrl = firstFile ? readImageDataUrl(firstFile) : null;
        return {
          ok: true,
          canceled: false,
          added,
          firstFile,
          firstDataUrl,
          images: listImages()
        };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    registerHandler("agy-wallpaper:import-data", async (_ev, payload) => {
      try {
        ensureDir();
        const dataUrl = payload && payload.dataUrl;
        if (!dataUrl || typeof dataUrl !== "string") {
          return { ok: false, error: "invalid_data_url" };
        }
        const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl);
        if (!match) {
          return { ok: false, error: "unsupported_format" };
        }
        const mime = match[1].toLowerCase();
        const ext = EXT_FROM_MIME[mime] || ".png";
        const buf = Buffer.from(match[2], "base64");
        if (!buf.length || buf.length > 40 * 1024 * 1024) {
          return { ok: false, error: "invalid_size" };
        }
        const rawBase = payload && payload.name ? path.basename(String(payload.name), path.extname(String(payload.name))) : "wallpaper";
        const destFile = uniqueDestName(sanitizeBaseName(rawBase), ext);
        fs.writeFileSync(path.join(WALLPAPER_DIR, destFile), buf);
        return {
          ok: true,
          file: destFile,
          dataUrl,
          images: listImages()
        };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    registerHandler("agy-wallpaper:delete-image", async (_ev, fileName) => {
      try {
        const full = safeImagePath(fileName);
        if (full && fs.existsSync(full)) {
          fs.unlinkSync(full);
        }
        return { ok: true, images: listImages() };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    registerHandler("agy-wallpaper:open-folder", async (_ev, sub) => {
      try {
        ensureDir();
        let targetDir = WALLPAPER_DIR;
        if (sub === "season") {
          const seasonDir = path.join(WALLPAPER_DIR, "season");
          if (fs.existsSync(seasonDir)) targetDir = seasonDir;
        }
        if (shell && typeof shell.openPath === "function") {
          await shell.openPath(targetDir);
        }
        return { ok: true, dir: targetDir };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    /* ── 原生整窗透明度 / 窗口置顶 / 失焦自动半透（Electron 硬件合成，120fps 零性能开销） ── */
    const windowEffectsMap = new WeakMap();

    function applyWindowEffectsToWin(win, opts) {
      if (!win || win.isDestroyed()) return false;
      let st = windowEffectsMap.get(win);
      if (!st) {
        st = { opacity: 1, alwaysOnTop: false, blurDim: false, focused: win.isFocused(), hooked: false };
        windowEffectsMap.set(win, st);
      }
      if (opts && typeof opts.opacity === "number" && Number.isFinite(opts.opacity)) {
        const raw = opts.opacity > 1 ? opts.opacity / 100 : opts.opacity;
        st.opacity = Math.max(0.5, Math.min(1, raw));
      }
      if (opts && typeof opts.alwaysOnTop === "boolean") {
        st.alwaysOnTop = opts.alwaysOnTop;
      }
      if (opts && typeof opts.blurDim === "boolean") {
        st.blurDim = opts.blurDim;
      }

      if (!st.hooked) {
        st.hooked = true;
        win.on("blur", () => {
          st.focused = false;
          if (!win.isDestroyed() && st.blurDim && typeof win.setOpacity === "function") {
            const dimmed = Math.max(0.45, Math.min(st.opacity - 0.18, 0.72));
            try { win.setOpacity(dimmed); } catch (_) {}
          }
        });
        win.on("focus", () => {
          st.focused = true;
          if (!win.isDestroyed() && typeof win.setOpacity === "function") {
            try { win.setOpacity(st.opacity); } catch (_) {}
          }
        });
      }

      if (typeof win.setOpacity === "function") {
        const targetOpacity = (!st.focused && st.blurDim)
          ? Math.max(0.45, Math.min(st.opacity - 0.18, 0.72))
          : st.opacity;
        try { win.setOpacity(targetOpacity); } catch (_) {}
      }
      if (typeof win.setAlwaysOnTop === "function") {
        try {
          if (st.alwaysOnTop) {
            win.setAlwaysOnTop(true, "floating");
          } else {
            win.setAlwaysOnTop(false);
          }
        } catch (_) {}
      }
      return true;
    }

    registerHandler("agy-wallpaper:set-window-effects", async (ev, opts) => {
      try {
        const win =
          (ev && ev.sender && BrowserWindow && typeof BrowserWindow.fromWebContents === "function"
            ? BrowserWindow.fromWebContents(ev.sender)
            : null) ||
          (BrowserWindow && typeof BrowserWindow.getFocusedWindow === "function"
            ? BrowserWindow.getFocusedWindow()
            : null) ||
          (BrowserWindow && typeof BrowserWindow.getAllWindows === "function"
            ? BrowserWindow.getAllWindows()[0]
            : null);
        const applied = applyWindowEffectsToWin(win, opts || {});
        return { ok: applied };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    });

    /* 原生首屏 hello 生命周期接管：完整写完 hello 且等主界面 100% 渲染就绪后再移除，彻底消除中途截断与 3 秒空白期！ */
    const activeBootOverlays = new Set();
    let bootUiAlreadyReady = false;

    function dismissOverlayEntry(entry) {
      if (!entry || entry.done) return;
      entry.done = true;
      if (entry.fallbackTimer) { clearTimeout(entry.fallbackTimer); entry.fallbackTimer = null; }
      if (entry.minTimer) { clearTimeout(entry.minTimer); entry.minTimer = null; }
      activeBootOverlays.delete(entry);
      const wc = entry.view && entry.view.webContents;
      if (wc && !wc.isDestroyed() && typeof wc.insertCSS === "function") {
        try {
          void wc.insertCSS(
            "html,body{background:transparent!important;}" +
            ".stage{opacity:0!important;transform:scale(1.06)!important;transition:opacity 0.48s cubic-bezier(0.22,1,0.36,1),transform 0.52s cubic-bezier(0.22,1,0.36,1)!important;}"
          );
          setTimeout(() => {
            try { entry.cleanup(); } catch (_) {}
          }, 520);
          return;
        } catch (_) {}
      }
      try { entry.cleanup(); } catch (_) {}
    }

    globalThis.__agyRegisterBootOverlay = function (cleanupOverlay, hubContents, view) {
      try {
        const cfg = readConfig() || {};
        if (cfg.launchSplash === false) {
          hubContents?.once("did-finish-load", cleanupOverlay);
          return;
        }
        try {
          if (view && typeof view.setBackgroundColor === "function") {
            view.setBackgroundColor("#00000000");
          }
        } catch (_) {}
        const entry = {
          cleanup: cleanupOverlay,
          view: view || null,
          startedAt: Date.now(),
          done: false,
          minTimer: null,
          fallbackTimer: null
        };
        activeBootOverlays.add(entry);
        // 安全兜底（最长 9 秒必放行，绝不卡死窗口）
        entry.fallbackTimer = setTimeout(() => dismissOverlayEntry(entry), 9000);
        if (bootUiAlreadyReady) {
          entry.minTimer = setTimeout(() => dismissOverlayEntry(entry), 1550);
        }
      } catch (_) {
        try { hubContents?.once("did-finish-load", cleanupOverlay); } catch (__) {}
      }
    };

    registerHandler("agy-wallpaper:boot-ui-ready", async () => {
      bootUiAlreadyReady = true;
      const now = Date.now();
      for (const entry of Array.from(activeBootOverlays)) {
        const elapsed = now - entry.startedAt;
        const waitMs = Math.max(0, 1550 - elapsed);
        if (waitMs === 0) {
          dismissOverlayEntry(entry);
        } else if (!entry.minTimer) {
          entry.minTimer = setTimeout(() => dismissOverlayEntry(entry), waitMs);
        }
      }
      return { ok: true };
    });

    /* 原生首屏启动动画生成器（直接替换 dist/loadingOverlay.js 黑底 A，0ms 额外开机耗时！） */
    const BOOT_SILK_THEMES = {
      monterey: {
        base: "#3b0266",
        waves: [
          [12, 92, 68, 48, -20, "#2b00dc"],
          [82, 95, 64, 46, 15, "#c800e8"],
          [14, 46, 56, 38, 25, "#9d00a8"],
          [86, 46, 62, 42, -18, "#cc4b94"],
          [52, 16, 54, 48, 12, "#7c7682"],
          [6, 8, 46, 36, -12, "#4a063e"]
        ]
      },
      sonoma: {
        base: "#062868",
        waves: [
          [14, 92, 68, 48, -18, "#0048e8"],
          [84, 88, 62, 46, 16, "#0288d1"],
          [82, 24, 60, 42, -18, "#26d0ce"],
          [48, 16, 52, 44, 12, "#8db4d4"],
          [16, 28, 52, 38, 22, "#1256c4"]
        ]
      },
      ventura: {
        base: "#2b1250",
        waves: [
          [10, 90, 66, 48, -20, "#1d36cc"],
          [84, 20, 64, 48, -14, "#ff7a29"],
          [78, 78, 62, 44, 18, "#e03e7c"],
          [44, 42, 52, 40, 14, "#f59e56"],
          [18, 18, 48, 38, 20, "#6d1d8f"]
        ]
      },
      tahoe: {
        base: "#051a36",
        waves: [
          [12, 88, 66, 46, -18, "#0c6ee8"],
          [84, 24, 62, 46, -16, "#2dd4bf"],
          [80, 88, 62, 44, 18, "#7c3aed"],
          [46, 16, 52, 42, 10, "#7ec8e3"],
          [18, 26, 52, 38, 22, "#0d9488"]
        ]
      },
      imac_rose: {
        base: "#6b1244",
        waves: [
          [14, 90, 66, 46, -18, "#d81b60"],
          [84, 22, 64, 46, -14, "#ff758f"],
          [82, 88, 60, 44, 16, "#a83cd4"],
          [48, 16, 52, 44, 12, "#f4c2c2"],
          [16, 28, 50, 38, 22, "#b8255f"]
        ]
      },
      titanium: {
        base: "#0c101a",
        waves: [
          [14, 90, 66, 46, -18, "#1d3b78"],
          [84, 20, 62, 46, -14, "#94a3b8"],
          [80, 88, 60, 44, 16, "#33528a"],
          [46, 18, 52, 44, 12, "#cbd5e1"],
          [18, 24, 52, 38, 22, "#1e293b"]
        ]
      }
    };

    function escapeHtmlBoot(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    globalThis.__agyBuildBootSplashHtml = function (controlsStyle, controlsMarkup) {
      try {
        const cfg = readConfig() || {};
        if (cfg.launchSplash === false) return null;
        const keys = Object.keys(BOOT_SILK_THEMES);
        let tid = typeof cfg.splashTheme === "string" ? cfg.splashTheme : "monterey";
        if (tid === "random") tid = keys[Math.floor(Math.random() * keys.length)];
        const theme = BOOT_SILK_THEMES[tid] || BOOT_SILK_THEMES.monterey;
        const customRaw = typeof cfg.splashText === "string" ? cfg.splashText.trim().slice(0, 32) : "";
        const useHello = !customRaw || customRaw.toLowerCase() === "hello";
        const wavesHtml = theme.waves
          .map(
            (w) =>
              `<div class="w" style="left:${w[0]}%;top:${w[1]}%;width:${w[2] * 2}vw;height:${w[3] * 2}vh;background:${w[5]};transform:translate(-50%,-50%) rotate(${w[4]}deg)"></div>`
          )
          .join("");
        const helloD =
          "M 42 152 C 74 114, 116 56, 108 32 C 102 18, 86 24, 78 52 L 56 158 " +
          "C 66 122, 98 98, 120 100 C 136 102, 130 132, 122 150 C 118 160, 132 164, 152 146 " +
          "C 172 128, 204 112, 200 100 C 194 88, 168 96, 160 124 C 152 150, 174 166, 204 150 " +
          "C 234 134, 276 62, 268 32 C 262 16, 246 24, 238 54 L 216 146 C 212 162, 228 166, 250 150 " +
          "C 280 128, 326 62, 318 32 C 312 16, 296 24, 288 54 L 266 146 C 262 162, 280 166, 306 148 " +
          "C 326 134, 344 102, 376 100 C 406 98, 418 124, 404 148 C 390 168, 356 164, 348 142 " +
          "C 340 120, 362 98, 392 104 C 414 108, 434 116, 456 104";
        const centerMarkup = useHello
          ? `<svg class="hello-svg" viewBox="0 0 500 200"><path class="hello-path" d="${helloD}"/></svg>`
          : `<div class="custom-txt">${escapeHtmlBoot(customRaw)}</div>`;
        return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100vw; height: 100vh; overflow: hidden;
    background: transparent;
    font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
    -webkit-app-region: drag; -webkit-user-select: none;
  }
  .stage {
    position: fixed; inset: 0; overflow: hidden;
    background: ${theme.base};
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    will-change: opacity, transform;
  }
  .silk {
    position: fixed; inset: -14%; filter: blur(105px); pointer-events: none;
    animation: silkDrift 6s ease-in-out infinite alternate;
    will-change: transform;
  }
  .w { position: absolute; border-radius: 50%; }
  .center {
    position: relative; z-index: 2; display: flex; flex-direction: column;
    align-items: center; gap: 18px; max-width: 86vw; pointer-events: none;
  }
  .hello-svg {
    width: min(480px, 72vw); height: auto; overflow: visible;
    filter: drop-shadow(0 8px 28px rgba(0, 0, 0, 0.24));
  }
  .hello-path {
    fill: none; stroke: #ffffff; stroke-width: 13; stroke-linecap: round; stroke-linejoin: round;
    stroke-dasharray: 1850; stroke-dashoffset: 1850;
    animation: writeHello 1.25s cubic-bezier(0.32, 0.04, 0.22, 1) 0.08s forwards;
  }
  .custom-txt {
    font-family: 'Segoe Script', 'Snell Roundhand', 'SF Pro Display', 'PingFang SC', 'Microsoft YaHei', sans-serif;
    font-size: clamp(46px, 7.6vw, 96px); font-weight: 600; line-height: 1.2;
    color: #ffffff; text-align: center; padding: 6px 20px;
    text-shadow: 0 8px 30px rgba(0, 0, 0, 0.24), 0 0 22px rgba(255, 255, 255, 0.35);
    clip-path: inset(0 100% 0 0); opacity: 0.25; transform: scale(0.95);
    animation: writeCustom 1.05s cubic-bezier(0.22, 1, 0.36, 1) 0.10s forwards;
  }
  .sub {
    font-size: 11.5px; font-weight: 500; letter-spacing: 0.26em; padding: 5px 16px 5px 19px;
    border-radius: 999px; color: rgba(255, 255, 255, 0.90);
    background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.26);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 8px 24px rgba(0, 0, 0, 0.18);
    opacity: 0; transform: translate3d(0, 8px, 0);
    animation: fadeUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) 0.78s forwards;
  }
  @keyframes silkDrift {
    from { transform: translate3d(-1.8%, -1.2%, 0) scale(1.02); }
    to { transform: translate3d(1.8%, 1.2%, 0) scale(1.06); }
  }
  @keyframes writeHello { to { stroke-dashoffset: 0; } }
  @keyframes writeCustom { to { clip-path: inset(0 0% 0 0); opacity: 1; transform: scale(1); } }
  @keyframes fadeUp { to { opacity: 1; transform: translate3d(0, 0, 0); } }
  .window-controls { z-index: 10; }${controlsStyle || ""}
</style>
</head>
<body>
  <div class="stage">
    <div class="silk">${wavesHtml}</div>
    ${controlsMarkup || ""}
    <div class="center">
      ${centerMarkup}
      <div class="sub">ANTIGRAVITY · LIQUID GLASS</div>
    </div>
  </div>
</body>
</html>`;
      } catch (_) {
        return null;
      }
    };
  } catch (err) {
    try { console.error("[AgyWallpaper IPC] init error:", err); } catch (_) {}
  }
})();
/* __AGY_WALLPAPER_IPC_END__ */
