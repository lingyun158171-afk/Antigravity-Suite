"use strict";

/**
 * Antigravity 模型头像与呼吸光圈展示模块 (Model Avatar & Glowing Aura Ring)
 *
 * 特性：
 * 1. 每条 AI 回复顶部自动展示对应的模型圆章头像（元素周期表/品牌徽章，如 Ne / Ar / H / C / Fl / Cl / G）与模型名、推理档位。
 * 2. 模型思考/生成时，头像外圈呈现 120fps 纯 GPU 旋转呼吸光圈与「思考中...」流光提示；回复完成后平滑收敛为静谧微光环，零后台动画开销。
 * 3. 直接读取 React Fiber 中的真实 generatorModel 与实时模型目录，历史多模型混聊也能精准显示每条回复对应的真实模型。
 * 4. 全部自建 DOM 均带 data-ag-localization-skip="true"，零 backdrop-filter，零布局抖动，与汉化/壁纸/推理滑条 100% 兼容。
 */
(function () {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    if (
      window.__agyModelBadgeInstance &&
      typeof window.__agyModelBadgeInstance.stop === "function"
    ) {
      try {
        window.__agyModelBadgeInstance.stop();
      } catch (_) {}
    }

    var STYLE_ID = "agy-model-badge-style";
    var BADGE_CLASS = "agy-model-badge-row";

    // 兜底静态模型表（主逻辑优先从 [data-testid="model-selector-trigger"] 实时读取最新完整目录）
    var FALLBACK_CATALOG = {
      1532: "Gemini 4 Neon (High)",
      1535: "Gemini 4 Neon (XHigh)",
      1533: "Gemini 4 Neon (Medium)",
      1534: "Gemini 4 Neon (Low)",
      1437: "Gemini 4 Carbon (Medium)",
      1427: "Gemini 4 Carbon (High)",
      1438: "Gemini 4 Carbon (Low)",
      1418: "Gemini 4 Argon (Medium)",
      1417: "Gemini 4 Argon (High)",
      1419: "Gemini 4 Argon (Low)",
      1525: "Gemini 4 Hydrogen (High)",
      1528: "Gemini 4 Hydrogen (XHigh)",
      1526: "Gemini 4 Hydrogen (Medium)",
      1527: "Gemini 4 Hydrogen (Low)",
      1537: "Orchestrator (Neon)",
      1667: "Orchestrator (Carbon)",
      1681: "Orchestrator (Argon)",
      1318: "Gemini 3.8 Flash (High)",
      1319: "Gemini 3.8 Flash (Medium)",
      1320: "Gemini 3.8 Flash (Low)",
      1400: "Claude Opus 5.5 (Low)",
      1401: "Claude Opus 5.5 (Medium)",
      1402: "Claude Opus 5.5 (High)",
      1403: "Claude Sonnet 5.5 (Low)",
      1404: "Claude Sonnet 5.5 (Medium)",
      1405: "Claude Sonnet 5.5 (High)",
      342: "GPT-OSS 120B (Medium)"
    };

    var ELEMENT_SYMBOLS = {
      hydrogen: "H",
      helium: "He",
      lithium: "Li",
      beryllium: "Be",
      boron: "B",
      carbon: "C",
      nitrogen: "N",
      oxygen: "O",
      fluorine: "F",
      neon: "Ne",
      sodium: "Na",
      magnesium: "Mg",
      silicon: "Si",
      argon: "Ar",
      krypton: "Kr",
      xenon: "Xe",
      radon: "Rn",
      titanium: "Ti",
      cobalt: "Co",
      platinum: "Pt",
      gold: "Au",
      silver: "Ag"
    };

    var liveCatalog = Object.assign({}, FALLBACK_CATALOG);
    var lastCatalogSyncAt = 0;
    var destroyed = false;
    var observer = null;
    var observedRoot = null;
    var scanScheduled = false;
    var watchdogTimer = null;
    var responseModelCache = new WeakMap(); // element -> { gm, rawLabel, parsed }

    function ensureStyle() {
      if (document.getElementById(STYLE_ID)) return;
      var style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = [
        "@keyframes agyBadgeOrbit {",
        "  from { transform: rotate(0deg); }",
        "  to { transform: rotate(360deg); }",
        "}",
        "@keyframes agyBadgePulse {",
        "  0%, 100% { opacity: 0.42; transform: scale(0.96); }",
        "  50% { opacity: 0.92; transform: scale(1.12); }",
        "}",
        "@keyframes agyBadgeTextShimmer {",
        "  0% { background-position: 180% 0; }",
        "  100% { background-position: -80% 0; }",
        "}",
        "@keyframes agyBadgeEnter {",
        "  from { opacity: 0; transform: translate3d(0, 4px, 0); }",
        "  to { opacity: 1; transform: translate3d(0, 0, 0); }",
        "}",
        "." + BADGE_CLASS + " {",
        "  display: flex;",
        "  align-items: center;",
        "  gap: 11px;",
        "  margin: 4px 0 10px 0;",
        "  padding: 2px 0;",
        "  user-select: none;",
        "  animation: agyBadgeEnter 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;",
        "}",
        ".agy-mb-avatar {",
        "  position: relative;",
        "  width: 34px;",
        "  height: 34px;",
        "  border-radius: 999px;",
        "  flex: 0 0 34px;",
        "  display: flex;",
        "  align-items: center;",
        "  justify-content: center;",
        "}",
        /* 柔和外扩散光晕（纯 GPU opacity + transform） */
        ".agy-mb-halo {",
        "  position: absolute;",
        "  inset: -7px;",
        "  border-radius: 999px;",
        "  background: radial-gradient(circle, var(--agy-mb-glow, rgba(167,139,250,0.65)) 0%, var(--agy-mb-glow-soft, rgba(139,124,255,0.22)) 46%, rgba(0,0,0,0) 74%);",
        "  opacity: 0.48;",
        "  pointer-events: none;",
        "  transition: opacity 0.35s ease, transform 0.35s ease;",
        "}",
        "." + BADGE_CLASS + ".is-thinking .agy-mb-halo {",
        "  will-change: transform, opacity;",
        "  animation: agyBadgePulse 2.0s cubic-bezier(0.4, 0, 0.6, 1) infinite;",
        "}",
        /* 精致双层光圈：底层柔光环 + 顶层流光旋转环 */
        ".agy-mb-ring-base {",
        "  position: absolute;",
        "  inset: 0;",
        "  border-radius: 999px;",
        "  border: 1.5px solid var(--agy-mb-c1, #a78bfa);",
        "  opacity: 0.55;",
        "  box-shadow: 0 0 10px var(--agy-mb-glow, rgba(167,139,250,0.55)), inset 0 0 6px var(--agy-mb-glow, rgba(167,139,250,0.35));",
        "  pointer-events: none;",
        "}",
        "." + BADGE_CLASS + ".is-thinking .agy-mb-ring-base {",
        "  opacity: 0.78;",
        "}",
        ".agy-mb-ring {",
        "  position: absolute;",
        "  inset: -1px;",
        "  border-radius: 999px;",
        "  padding: 2.2px;",
        "  background: conic-gradient(from 0deg, var(--agy-mb-c1, #a78bfa), var(--agy-mb-c2, #818cf8), var(--agy-mb-c3, #38bdf8), var(--agy-mb-c1, #a78bfa));",
        "  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);",
        "  -webkit-mask-composite: xor;",
        "  mask-composite: exclude;",
        "  opacity: 0.78;",
        "  pointer-events: none;",
        "  transition: opacity 0.3s ease;",
        "}",
        "." + BADGE_CLASS + ".is-thinking .agy-mb-ring {",
        "  opacity: 1;",
        "  will-change: transform;",
        "  background: conic-gradient(from 0deg, rgba(255,255,255,0.04) 0deg, var(--agy-mb-c1, #c084fc) 85deg, #ffffff 170deg, var(--agy-mb-c2, #818cf8) 235deg, var(--agy-mb-c3, #38bdf8) 310deg, rgba(255,255,255,0.04) 360deg);",
        "  animation: agyBadgeOrbit 1.65s linear infinite;",
        "}",
        /* 内圈圆盘 */
        ".agy-mb-core {",
        "  position: relative;",
        "  z-index: 1;",
        "  width: 28px;",
        "  height: 28px;",
        "  border-radius: 999px;",
        "  display: flex;",
        "  align-items: center;",
        "  justify-content: center;",
        "  background: radial-gradient(circle at 32% 28%, var(--agy-mb-core-hi, rgba(46, 42, 74, 0.96)), rgba(14, 16, 26, 0.96));",
        "  box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 4px rgba(0,0,0,0.45);",
        "  color: #f8fafc;",
        "  font-family: 'Segoe UI', 'Inter', system-ui, -apple-system, sans-serif;",
        "  font-size: 12.5px;",
        "  font-weight: 700;",
        "  letter-spacing: -0.02em;",
        "  line-height: 1;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-core {",
        "  background: radial-gradient(circle at 32% 28%, #ffffff, #eef2ff);",
        "  color: #1e1b4b;",
        "  box-shadow: inset 0 1px 0 rgba(255,255,255,0.9), 0 1px 4px rgba(15,23,42,0.12);",
        "}",
        /* 右侧文字信息区 */
        ".agy-mb-meta {",
        "  display: flex;",
        "  flex-direction: column;",
        "  justify-content: center;",
        "  min-width: 0;",
        "  gap: 1px;",
        "}",
        ".agy-mb-title-row {",
        "  display: flex;",
        "  align-items: center;",
        "  gap: 7px;",
        "  line-height: 1.25;",
        "}",
        ".agy-mb-name {",
        "  font-size: 13.5px;",
        "  font-weight: 650;",
        "  letter-spacing: -0.01em;",
        "  color: rgba(244, 246, 255, 0.96);",
        "  white-space: nowrap;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-name {",
        "  color: rgba(15, 23, 42, 0.92);",
        "}",
        ".agy-mb-effort {",
        "  font-size: 11px;",
        "  font-weight: 600;",
        "  padding: 1px 7px;",
        "  border-radius: 999px;",
        "  letter-spacing: 0.01em;",
        "  color: var(--agy-mb-pill-fg, #ddd6fe);",
        "  background: var(--agy-mb-pill-bg, rgba(139, 124, 255, 0.16));",
        "  border: 1px solid var(--agy-mb-pill-border, rgba(167, 139, 250, 0.28));",
        "  line-height: 1.45;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort {",
        "  color: var(--agy-mb-c2, #4f46e5);",
        "  background: rgba(99, 102, 241, 0.10);",
        "  border-color: rgba(99, 102, 241, 0.24);",
        "}",
        /* 控制中心大一统：模型头像光圈三种风格（aurora 默认 / wallpaper 跟随壁纸主色 / minimal 简约静默） */
        "html[data-agy-badge-style='wallpaper'] .agy-mb-halo {",
        "  background: radial-gradient(circle, var(--agy-wp-accent-glow, rgba(167,139,250,0.65)) 0%, var(--agy-wp-accent-soft, rgba(139,124,255,0.22)) 48%, rgba(0,0,0,0) 74%) !important;",
        "}",
        "html[data-agy-badge-style='wallpaper'] .agy-mb-ring-base {",
        "  border-color: var(--agy-wp-accent, #a78bfa) !important;",
        "  box-shadow: 0 0 12px var(--agy-wp-accent-glow, rgba(167,139,250,0.55)), inset 0 0 6px var(--agy-wp-accent-soft, rgba(167,139,250,0.35)) !important;",
        "}",
        "html[data-agy-badge-style='wallpaper'] .agy-mb-ring {",
        "  background: conic-gradient(from 0deg, var(--agy-wp-accent, #a78bfa), rgba(255,255,255,0.88), var(--agy-wp-accent, #a78bfa)) !important;",
        "}",
        "html[data-agy-badge-style='wallpaper'] .agy-mb-effort {",
        "  color: var(--agy-wp-accent, #ddd6fe) !important;",
        "  background: color-mix(in srgb, var(--agy-wp-accent, #a78bfa) 16%, transparent) !important;",
        "  border-color: color-mix(in srgb, var(--agy-wp-accent, #a78bfa) 34%, transparent) !important;",
        "}",
        "html[data-agy-badge-style='minimal'] .agy-mb-halo {",
        "  opacity: 0 !important;",
        "  animation: none !important;",
        "}",
        "html[data-agy-badge-style='minimal'] .agy-mb-ring {",
        "  opacity: 0.28 !important;",
        "}",
        "html[data-agy-badge-style='minimal'] .agy-mb-ring-base {",
        "  opacity: 0.35 !important;",
        "  box-shadow: none !important;",
        "}",
        ".agy-mb-status {",
        "  font-size: 12px;",
        "  font-weight: 500;",
        "  line-height: 1.3;",
        "  display: none;",
        "  background: linear-gradient(90deg, rgba(168,176,204,0.52) 0%, rgba(255,255,255,0.95) 45%, rgba(168,176,204,0.52) 90%);",
        "  background-size: 240% 100%;",
        "  -webkit-background-clip: text;",
        "  background-clip: text;",
        "  color: transparent;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-status {",
        "  background: linear-gradient(90deg, rgba(100,116,139,0.6) 0%, rgba(15,23,42,0.95) 45%, rgba(100,116,139,0.6) 90%);",
        "  background-size: 240% 100%;",
        "  -webkit-background-clip: text;",
        "  background-clip: text;",
        "}",
        "." + BADGE_CLASS + ".is-thinking .agy-mb-status {",
        "  display: block;",
        "  animation: agyBadgeTextShimmer 2.2s linear infinite;",
        "}"
      ].join("\n");
      (document.head || document.documentElement).appendChild(style);
    }

    function getFiber(el) {
      if (!el) return null;
      var keys = Object.keys(el);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].indexOf("__reactFiber$") === 0) return el[keys[i]];
      }
      return null;
    }

    function syncLiveCatalogIfNeeded(force) {
      var now = Date.now();
      if (!force && now - lastCatalogSyncAt < 8000) return;
      var mt = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!mt) return;
      lastCatalogSyncAt = now;
      var f = getFiber(mt);
      for (var d = 0; d < 24 && f; d++, f = f.return) {
        var p = f.memoizedProps;
        if (!p || typeof p !== "object") continue;
        var ks = Object.keys(p);
        for (var i = 0; i < ks.length; i++) {
          var v = p[ks[i]];
          if (Array.isArray(v) && v.length >= 3 && v[0] && v[0].label && v[0].value != null) {
            for (var j = 0; j < v.length; j++) {
              if (v[j] && v[j].value != null && v[j].label) {
                liveCatalog[v[j].value] = String(v[j].label);
              }
            }
            return;
          }
        }
      }
    }

    function getCurrentSelectorLabel() {
      var mt = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!mt) return "";
      return (mt.textContent || "").replace(/\s+/g, " ").trim();
    }

    function isValidModelId(v) {
      if (v == null || v === "" || v === 0 || v === "0") return false;
      var n = Number(v);
      return Number.isFinite(n) ? n > 0 : true;
    }

    function findGeneratorModelForResponse(respEl) {
      var root = getFiber(respEl);
      if (!root) return null;
      var stack = [{ f: root, d: 0 }];
      var visited = 0;
      while (stack.length && visited < 120) {
        var cur = stack.pop();
        visited++;
        var f = cur.f;
        var d = cur.d;
        var p = f.memoizedProps;
        if (p && typeof p === "object") {
          if (p.metadata && isValidModelId(p.metadata.generatorModel)) return p.metadata.generatorModel;
          if (p.step && p.step.metadata && isValidModelId(p.step.metadata.generatorModel)) return p.step.metadata.generatorModel;
          if (Array.isArray(p.steps)) {
            for (var i = 0; i < p.steps.length; i++) {
              var s = p.steps[i];
              if (s && s.metadata && isValidModelId(s.metadata.generatorModel)) {
                return s.metadata.generatorModel;
              }
            }
          }
        }
        if (d < 10) {
          if (f.sibling && d > 0) stack.push({ f: f.sibling, d: d });
          if (f.child) stack.push({ f: f.child, d: d + 1 });
        }
      }
      return null;
    }

    function parseModelProfile(rawLabel) {
      var clean = String(rawLabel || "Antigravity").replace(/\s+/g, " ").trim();
      var effort = "";
      // 提取括号内档位如 "Gemini 4 Neon (High)" / "(Extra High)" 或结尾档位 "Gemini 4 Neon Extra High"
      var mParen = clean.match(/\((Extra\s+High|XHigh|Extra|High|Medium|Low|Minimal|Max)\)\s*$/i);
      if (mParen) {
        effort = mParen[1];
        clean = clean.slice(0, mParen.index).trim();
      } else {
        var mTail = clean.match(/\s+(Extra\s+High|XHigh|Extra|High|Medium|Low|Minimal|Max)\s*$/i);
        if (mTail) {
          effort = mTail[1];
          clean = clean.slice(0, mTail.index).trim();
        }
      }
      if (/^(xhigh|extra\s+high)$/i.test(effort)) effort = "Extra High";

      var lower = clean.toLowerCase();
      var symbol = "AI";
      var c1 = "#a78bfa", c2 = "#818cf8", c3 = "#38bdf8";
      var glow = "rgba(139, 124, 255, 0.62)";
      var coreHi = "rgba(49, 41, 86, 0.96)";
      var pillFg = "#ddd6fe", pillBg = "rgba(139, 124, 255, 0.16)", pillBorder = "rgba(167, 139, 250, 0.30)";

      if (lower.indexOf("neon") >= 0) {
        symbol = "Ne";
        c1 = "#c084fc"; c2 = "#a855f7"; c3 = "#38bdf8";
        glow = "rgba(192, 132, 252, 0.68)";
        coreHi = "rgba(62, 34, 92, 0.96)";
        pillFg = "#e9d5ff"; pillBg = "rgba(168, 85, 247, 0.18)"; pillBorder = "rgba(192, 132, 252, 0.34)";
      } else if (lower.indexOf("argon") >= 0) {
        symbol = "Ar";
        c1 = "#a5b4fc"; c2 = "#818cf8"; c3 = "#6366f1";
        glow = "rgba(129, 140, 248, 0.68)";
        coreHi = "rgba(42, 42, 84, 0.96)";
        pillFg = "#c7d2fe"; pillBg = "rgba(99, 102, 241, 0.18)"; pillBorder = "rgba(129, 140, 248, 0.34)";
      } else if (lower.indexOf("hydrogen") >= 0) {
        symbol = "H";
        c1 = "#38bdf8"; c2 = "#60a5fa"; c3 = "#22d3ee";
        glow = "rgba(56, 189, 248, 0.66)";
        coreHi = "rgba(22, 54, 78, 0.96)";
        pillFg = "#bae6fd"; pillBg = "rgba(56, 189, 248, 0.16)"; pillBorder = "rgba(56, 189, 248, 0.32)";
      } else if (lower.indexOf("carbon") >= 0) {
        symbol = "C";
        c1 = "#e2e8f0"; c2 = "#94a3b8"; c3 = "#38bdf8";
        glow = "rgba(148, 163, 184, 0.58)";
        coreHi = "rgba(44, 52, 68, 0.96)";
        pillFg = "#e2e8f0"; pillBg = "rgba(148, 163, 184, 0.16)"; pillBorder = "rgba(148, 163, 184, 0.30)";
      } else if (lower.indexOf("flash") >= 0) {
        symbol = "Fl";
        c1 = "#fde047"; c2 = "#f59e0b"; c3 = "#fb923c";
        glow = "rgba(245, 158, 11, 0.65)";
        coreHi = "rgba(74, 52, 22, 0.96)";
        pillFg = "#fde68a"; pillBg = "rgba(245, 158, 11, 0.16)"; pillBorder = "rgba(251, 191, 36, 0.32)";
      } else if (lower.indexOf("opus") >= 0) {
        symbol = "Op";
        c1 = "#fdba74"; c2 = "#f97316"; c3 = "#fb7185";
        glow = "rgba(249, 115, 22, 0.68)";
        coreHi = "rgba(78, 42, 28, 0.96)";
        pillFg = "#fed7aa"; pillBg = "rgba(249, 115, 22, 0.16)"; pillBorder = "rgba(251, 146, 60, 0.34)";
      } else if (lower.indexOf("sonnet") >= 0) {
        symbol = "So";
        c1 = "#fef08a"; c2 = "#f59e0b"; c3 = "#fbbf24";
        glow = "rgba(245, 158, 11, 0.72)";
        coreHi = "rgba(74, 54, 18, 0.96)";
        pillFg = "#fde68a"; pillBg = "rgba(245, 158, 11, 0.16)"; pillBorder = "rgba(251, 191, 36, 0.38)";
      } else if (lower.indexOf("haiku") >= 0) {
        symbol = "Hk";
        c1 = "#fda4af"; c2 = "#f43f5e"; c3 = "#e879f9";
        glow = "rgba(244, 63, 94, 0.68)";
        coreHi = "rgba(78, 24, 46, 0.96)";
        pillFg = "#fecdd3"; pillBg = "rgba(244, 63, 94, 0.16)"; pillBorder = "rgba(251, 113, 133, 0.34)";
      } else if (lower.indexOf("claude") >= 0) {
        symbol = "Cl";
        c1 = "#fdba74"; c2 = "#f97316"; c3 = "#fb7185";
        glow = "rgba(249, 115, 22, 0.64)";
        coreHi = "rgba(78, 42, 28, 0.96)";
        pillFg = "#fed7aa"; pillBg = "rgba(249, 115, 22, 0.16)"; pillBorder = "rgba(251, 146, 60, 0.32)";
      } else if (lower.indexOf("gpt") >= 0) {
        symbol = "G";
        c1 = "#6ee7b7"; c2 = "#10b981"; c3 = "#2dd4bf";
        glow = "rgba(16, 185, 129, 0.64)";
        coreHi = "rgba(20, 62, 50, 0.96)";
        pillFg = "#a7f3d0"; pillBg = "rgba(16, 185, 129, 0.16)"; pillBorder = "rgba(52, 211, 153, 0.32)";
      } else if (lower.indexOf("orchestrator") >= 0) {
        symbol = "Or";
        c1 = "#c084fc"; c2 = "#f472b6"; c3 = "#38bdf8";
        glow = "rgba(244, 114, 182, 0.66)";
        coreHi = "rgba(66, 32, 68, 0.96)";
        pillFg = "#fbcfe8"; pillBg = "rgba(244, 114, 182, 0.16)"; pillBorder = "rgba(244, 114, 182, 0.32)";
      } else {
        // 自动识别未来新元素或模型名缩写
        var words = lower.split(/[^a-z0-9]+/).filter(Boolean);
        var matchedElem = "";
        for (var i = 0; i < words.length; i++) {
          if (ELEMENT_SYMBOLS[words[i]]) {
            matchedElem = ELEMENT_SYMBOLS[words[i]];
            break;
          }
        }
        if (matchedElem) {
          symbol = matchedElem;
        } else if (clean.length >= 2) {
          symbol = clean.slice(0, 2);
        }
      }

      return {
        name: clean || "Antigravity",
        effort: effort,
        symbol: symbol,
        c1: c1,
        c2: c2,
        c3: c3,
        glow: glow,
        coreHi: coreHi,
        pillFg: pillFg,
        pillBg: pillBg,
        pillBorder: pillBorder
      };
    }

    function createBadgeElement() {
      var row = document.createElement("div");
      row.className = BADGE_CLASS;
      row.setAttribute("data-ag-localization-skip", "true");

      var avatar = document.createElement("div");
      avatar.className = "agy-mb-avatar";
      avatar.setAttribute("data-ag-localization-skip", "true");

      var halo = document.createElement("div");
      halo.className = "agy-mb-halo";

      var ringBase = document.createElement("div");
      ringBase.className = "agy-mb-ring-base";

      var ring = document.createElement("div");
      ring.className = "agy-mb-ring";

      var core = document.createElement("div");
      core.className = "agy-mb-core";
      core.setAttribute("data-ag-localization-skip", "true");

      avatar.appendChild(halo);
      avatar.appendChild(ringBase);
      avatar.appendChild(ring);
      avatar.appendChild(core);

      var meta = document.createElement("div");
      meta.className = "agy-mb-meta";
      meta.setAttribute("data-ag-localization-skip", "true");

      var titleRow = document.createElement("div");
      titleRow.className = "agy-mb-title-row";

      var nameEl = document.createElement("span");
      nameEl.className = "agy-mb-name";
      nameEl.setAttribute("data-ag-localization-skip", "true");

      var effortEl = document.createElement("span");
      effortEl.className = "agy-mb-effort";
      effortEl.setAttribute("data-ag-localization-skip", "true");

      titleRow.appendChild(nameEl);
      titleRow.appendChild(effortEl);

      var statusEl = document.createElement("div");
      statusEl.className = "agy-mb-status";
      statusEl.setAttribute("data-ag-localization-skip", "true");
      statusEl.textContent = "Thinking...";

      meta.appendChild(titleRow);
      meta.appendChild(statusEl);

      row.appendChild(avatar);
      row.appendChild(meta);
      return row;
    }

    function updateBadgeElement(badge, profile, isThinking) {
      var key = profile.name + "|" + profile.effort + "|" + profile.symbol + "|" + (isThinking ? "1" : "0");
      if (badge.getAttribute("data-agy-mb-key") === key) return;
      badge.setAttribute("data-agy-mb-key", key);

      badge.style.setProperty("--agy-mb-c1", profile.c1);
      badge.style.setProperty("--agy-mb-c2", profile.c2);
      badge.style.setProperty("--agy-mb-c3", profile.c3);
      badge.style.setProperty("--agy-mb-glow", profile.glow);
      badge.style.setProperty("--agy-mb-core-hi", profile.coreHi);
      badge.style.setProperty("--agy-mb-pill-fg", profile.pillFg);
      badge.style.setProperty("--agy-mb-pill-bg", profile.pillBg);
      badge.style.setProperty("--agy-mb-pill-border", profile.pillBorder);

      var core = badge.querySelector(".agy-mb-core");
      if (core && core.textContent !== profile.symbol) core.textContent = profile.symbol;

      var nameEl = badge.querySelector(".agy-mb-name");
      if (nameEl && nameEl.textContent !== profile.name) nameEl.textContent = profile.name;

      var effortEl = badge.querySelector(".agy-mb-effort");
      if (effortEl) {
        if (profile.effort) {
          effortEl.textContent = profile.effort;
          effortEl.style.display = "";
        } else {
          effortEl.style.display = "none";
        }
      }

      if (isThinking) {
        badge.classList.add("is-thinking");
      } else {
        badge.classList.remove("is-thinking");
      }
    }

    function syncAllBadges() {
      if (destroyed) return;
      ensureStyle();
      syncLiveCatalogIfNeeded(false);

      var responses = document.querySelectorAll('[data-testid="agent-response"]');
      if (!responses || !responses.length) return;

      var isGlobalGenerating = Boolean(document.querySelector('[data-testid="input-cancel-button"]'));
      var anyThinking = isGlobalGenerating;
      var fallbackLabel = getCurrentSelectorLabel();

      for (var i = 0; i < responses.length; i++) {
        var el = responses[i];
        var isLast = i === responses.length - 1;
        var hasSpinner = Boolean(el.querySelector('[data-testid="status-loading-spinner"]'));
        var isThinking = hasSpinner || (isLast && isGlobalGenerating);
        if (isThinking) anyThinking = true;

        var cached = responseModelCache.get(el);
        var gm = cached && isValidModelId(cached.gm) ? cached.gm : findGeneratorModelForResponse(el);
        var rawLabel = "";
        if (isValidModelId(gm)) {
          if (!liveCatalog[gm]) syncLiveCatalogIfNeeded(true);
          rawLabel = liveCatalog[gm] || fallbackLabel || ("Model " + gm);
        } else if (cached && cached.rawLabel && cached.rawLabel !== "Model 0") {
          rawLabel = cached.rawLabel;
        } else if (fallbackLabel) {
          rawLabel = fallbackLabel;
        } else {
          rawLabel = "Antigravity";
        }

        var profile;
        if (cached && cached.rawLabel === rawLabel && cached.gm === gm && cached.parsed) {
          profile = cached.parsed;
        } else {
          profile = parseModelProfile(rawLabel);
          responseModelCache.set(el, { gm: gm, rawLabel: rawLabel, parsed: profile });
        }

        // 查找已挂载的徽章（直接子节点）
        var badge = null;
        for (var c = 0; c < el.children.length; c++) {
          if (el.children[c].classList && el.children[c].classList.contains(BADGE_CLASS)) {
            badge = el.children[c];
            break;
          }
        }
        if (!badge) {
          badge = createBadgeElement();
          // 插在 .sr-only 无障碍标题之后，确保视觉处于最顶部
          var firstEl = el.firstElementChild;
          if (firstEl && firstEl.classList && firstEl.classList.contains("sr-only")) {
            el.insertBefore(badge, firstEl.nextSibling);
          } else {
            el.insertBefore(badge, el.firstChild);
          }
        }
        updateBadgeElement(badge, profile, isThinking);
      }

      if (anyThinking) {
        if (document.documentElement.getAttribute("data-agy-streaming") !== "true") {
          document.documentElement.setAttribute("data-agy-streaming", "true");
        }
      } else if (document.documentElement.hasAttribute("data-agy-streaming")) {
        document.documentElement.removeAttribute("data-agy-streaming");
      }
    }

    function scheduleSync() {
      if (destroyed || scanScheduled) return;
      scanScheduled = true;
      window.requestAnimationFrame(function () {
        scanScheduled = false;
        syncAllBadges();
      });
    }

    function attachObserver() {
      if (destroyed || typeof MutationObserver !== "function") return;
      var root =
        document.querySelector('[data-testid="conversation-view"]') ||
        document.querySelector("[data-main-content-body]") ||
        document.body;
      if (!root || root === observedRoot) return;
      if (observer) {
        try { observer.disconnect(); } catch (_) {}
      }
      observedRoot = root;
      observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var t = mutations[i].target;
          if (t && t.closest && t.closest("." + BADGE_CLASS)) continue;
          scheduleSync();
          return;
        }
      });
      observer.observe(root, { childList: true, subtree: true });
    }

    function boot() {
      if (destroyed) return;
      ensureStyle();
      attachObserver();
      syncAllBadges();
      watchdogTimer = setInterval(function () {
        if (destroyed) return;
        attachObserver();
        syncAllBadges();
      }, 900);
    }

    var instance = {
      stop: function () {
        destroyed = true;
        if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = null; }
        if (observer) { try { observer.disconnect(); } catch (_) {} observer = null; }
        observedRoot = null;
        var badges = document.querySelectorAll("." + BADGE_CLASS);
        for (var i = 0; i < badges.length; i++) {
          if (badges[i].parentNode) badges[i].parentNode.removeChild(badges[i]);
        }
        var st = document.getElementById(STYLE_ID);
        if (st && st.parentNode) st.parentNode.removeChild(st);
        if (window.__agyModelBadgeInstance === instance) {
          delete window.__agyModelBadgeInstance;
        }
      },
      refresh: function () {
        syncLiveCatalogIfNeeded(true);
        syncAllBadges();
      },
      getState: function () {
        var badges = document.querySelectorAll("." + BADGE_CLASS);
        var thinking = document.querySelectorAll("." + BADGE_CLASS + ".is-thinking");
        return {
          badgeCount: badges.length,
          thinkingCount: thinking.length,
          catalogSize: Object.keys(liveCatalog).length
        };
      }
    };

    window.__agyModelBadgeInstance = instance;

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
      boot();
    }
  } catch (err) {
    try { console.error("[AgyModelBadge] init error:", err); } catch (_) {}
  }
})();
