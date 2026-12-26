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
    var visObserver = null;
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
        "@keyframes agyEffortSheen {",
        "  0%, 62% { transform: translateX(-140%) skewX(-22deg); opacity: 0; }",
        "  70% { opacity: 0.72; }",
        "  100% { transform: translateX(260%) skewX(-22deg); opacity: 0; }",
        "}",
        "@keyframes agyEffortHolo {",
        "  0% { background-position: 0% 50%; }",
        "  50% { background-position: 100% 50%; }",
        "  100% { background-position: 0% 50%; }",
        "}",
        "@keyframes agyEffortDotBreath {",
        "  0%, 100% { opacity: 0.62; transform: scale(0.88); }",
        "  50% { opacity: 1; transform: scale(1.18); }",
        "}",
        "@keyframes agyEffortStarTwinkle {",
        "  0%, 100% { transform: scale(0.92) rotate(0deg); opacity: 0.85; }",
        "  50% { transform: scale(1.22) rotate(18deg); opacity: 1; }",
        "}",
        "@keyframes agyEffortAuraPulse {",
        "  0%, 100% { box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.50), 0 0 14px color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 44%, transparent), 0 0 8px color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 32%, transparent); }",
        "  50% { box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 0 22px color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 68%, transparent), 0 0 14px color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 52%, transparent); }",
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
        "  position: relative;",
        "  display: inline-flex;",
        "  align-items: center;",
        "  gap: 5px;",
        "  overflow: hidden;",
        "  font-size: 11px;",
        "  font-weight: 650;",
        "  padding: 1.5px 8.5px 1.5px 7px;",
        "  border-radius: 999px;",
        "  letter-spacing: 0.015em;",
        "  color: var(--agy-mb-pill-fg, #ddd6fe);",
        "  background: var(--agy-mb-pill-bg, rgba(139, 124, 255, 0.16));",
        "  border: 1px solid var(--agy-mb-pill-border, rgba(167, 139, 250, 0.28));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20);",
        "  line-height: 1.45;",
        "  white-space: nowrap;",
        "}",
        ".agy-mb-effort::before {",
        "  content: '';",
        "  width: 5px;",
        "  height: 5px;",
        "  border-radius: 999px;",
        "  flex-shrink: 0;",
        "  background: currentColor;",
        "  box-shadow: 0 0 6px currentColor;",
        "}",
        /* 挡位 1：Low / Minimal — 晨露柔脉（柔和呼吸能量点 + 6.5s 轻盈石英扫光） */
        ".agy-mb-effort[data-effort-tier='low'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 76%, #e2e8f0);",
        "  background: linear-gradient(135deg, color-mix(in srgb, var(--agy-mb-c2, #6366f1) 14%, rgba(15, 23, 42, 0.22)) 0%, color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 10%, rgba(15, 23, 42, 0.22)) 100%);",
        "  border-color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 34%, rgba(255, 255, 255, 0.10));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 0 7px color-mix(in srgb, var(--agy-mb-c2, #6366f1) 18%, transparent);",
        "}",
        ".agy-mb-effort[data-effort-tier='low']::before {",
        "  width: 5px;",
        "  height: 5px;",
        "  background: var(--agy-mb-c1, #ddd6fe);",
        "  box-shadow: 0 0 6px var(--agy-mb-c1, #ddd6fe);",
        "  animation: agyEffortDotBreath 2.8s ease-in-out infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='low']::after {",
        "  content: '';",
        "  position: absolute;",
        "  inset: -2px 0;",
        "  width: 38%;",
        "  background: linear-gradient(90deg, rgba(255,255,255,0) 0%, color-mix(in srgb, var(--agy-mb-c1, #ffffff) 32%, rgba(255,255,255,0.34)) 50%, rgba(255,255,255,0) 100%);",
        "  pointer-events: none;",
        "  animation: agyEffortSheen 6.5s ease-in-out infinite;",
        "}",
        /* 挡位 2：Medium — 丝滑星流（Pro 日常主力：双色液态流光底 + 律动能量点 + 5.0s 珍珠扫光） */
        ".agy-mb-effort[data-effort-tier='medium'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 82%, #ffffff);",
        "  background: linear-gradient(125deg, color-mix(in srgb, var(--agy-mb-c2, #6366f1) 28%, transparent) 0%, color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 22%, transparent) 50%, color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 24%, transparent) 100%);",
        "  background-size: 200% 100%;",
        "  border-color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 52%, rgba(255, 255, 255, 0.16));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.30), 0 0 11px color-mix(in srgb, var(--agy-mb-c2, #6366f1) 34%, transparent);",
        "  animation: agyEffortHolo 7.2s ease-in-out infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='medium']::before {",
        "  background: var(--agy-mb-c1, #ddd6fe);",
        "  box-shadow: 0 0 4px #ffffff, 0 0 8px var(--agy-mb-c1, #ddd6fe);",
        "  animation: agyEffortDotBreath 2.2s ease-in-out infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='medium']::after {",
        "  content: '';",
        "  position: absolute;",
        "  inset: -2px 0;",
        "  width: 42%;",
        "  background: linear-gradient(90deg, rgba(255,255,255,0) 0%, color-mix(in srgb, var(--agy-mb-c1, #ffffff) 36%, rgba(255,255,255,0.52)) 50%, rgba(255,255,255,0) 100%);",
        "  pointer-events: none;",
        "  animation: agyEffortSheen 5.0s ease-in-out infinite;",
        "}",
        /* 挡位 3：High — 深度炽亮态（高饱和三色流动 + ◆ 晶钻脉冲徽标 + 3.6s 炽亮斜扫光） */
        ".agy-mb-effort[data-effort-tier='high'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 22%, #ffffff);",
        "  text-shadow: 0 0 8px color-mix(in srgb, var(--agy-mb-c2, #6366f1) 58%, transparent);",
        "  background: linear-gradient(125deg, color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 36%, transparent) 0%, color-mix(in srgb, var(--agy-mb-c2, #6366f1) 34%, transparent) 48%, color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 32%, transparent) 100%);",
        "  background-size: 220% 100%;",
        "  border-color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 72%, #ffffff);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 0 15px color-mix(in srgb, var(--agy-mb-c2, #6366f1) 48%, transparent), 0 0 7px color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 30%, transparent);",
        "  animation: agyEffortHolo 5.4s ease infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='high']::before {",
        "  content: '◆';",
        "  width: auto;",
        "  height: auto;",
        "  background: none;",
        "  box-shadow: none;",
        "  font-size: 8px;",
        "  line-height: 1;",
        "  color: #ffffff;",
        "  text-shadow: 0 0 5px #ffffff, 0 0 10px var(--agy-mb-c1, #ddd6fe);",
        "  animation: agyEffortDotBreath 1.8s ease-in-out infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='high']::after {",
        "  content: '';",
        "  position: absolute;",
        "  inset: -2px 0;",
        "  width: 46%;",
        "  background: linear-gradient(90deg, rgba(255,255,255,0) 0%, color-mix(in srgb, var(--agy-mb-c1, #ffffff) 40%, rgba(255,255,255,0.68)) 50%, rgba(255,255,255,0) 100%);",
        "  pointer-events: none;",
        "  animation: agyEffortSheen 3.6s ease-in-out infinite;",
        "}",
        /* 挡位 4：Extra High / Max — 满血过载态（疾速全息极光 + 旋转闪烁 ✦ 星芒 + 呼吸双层光环 + 2.6s 金属扫光） */
        ".agy-mb-effort[data-effort-tier='xhigh'] {",
        "  color: #ffffff;",
        "  text-shadow: 0 0 10px var(--agy-mb-c1, #ddd6fe);",
        "  background: linear-gradient(120deg, color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 48%, transparent) 0%, color-mix(in srgb, var(--agy-mb-c2, #6366f1) 46%, transparent) 34%, color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 48%, transparent) 68%, color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 50%, rgba(255,255,255,0.28)) 100%);",
        "  background-size: 240% 100%;",
        "  border-color: color-mix(in srgb, var(--agy-mb-c1, #ddd6fe) 82%, #ffffff);",
        "  animation: agyEffortHolo 3.6s ease infinite, agyEffortAuraPulse 3.0s ease-in-out infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='xhigh']::before {",
        "  content: '✦';",
        "  width: auto;",
        "  height: auto;",
        "  background: none;",
        "  box-shadow: none;",
        "  font-size: 10.5px;",
        "  line-height: 1;",
        "  color: #ffffff;",
        "  text-shadow: 0 0 6px #ffffff, 0 0 12px var(--agy-mb-c1, #ddd6fe);",
        "  animation: agyEffortStarTwinkle 2.6s ease-in-out infinite;",
        "}",
        ".agy-mb-effort[data-effort-tier='xhigh']::after {",
        "  content: '';",
        "  position: absolute;",
        "  inset: -2px 0;",
        "  width: 50%;",
        "  background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.78) 50%, rgba(255,255,255,0) 100%);",
        "  pointer-events: none;",
        "  animation: agyEffortSheen 2.6s ease-in-out infinite;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='low'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 48%, #1e293b);",
        "  background: linear-gradient(135deg, rgba(255, 255, 255, 0.90) 0%, color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 14%, rgba(255, 255, 255, 0.84)) 100%);",
        "  border-color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 36%, rgba(15, 23, 42, 0.12));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 1px 4px rgba(15, 23, 42, 0.08);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='low']::before {",
        "  background: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 72%, #0f172a);",
        "  box-shadow: 0 0 5px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 45%, transparent);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='medium'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 56%, #0f172a);",
        "  background: linear-gradient(125deg, color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 18%, rgba(255, 255, 255, 0.92)) 0%, color-mix(in srgb, var(--agy-mb-c3, #22d3ee) 16%, rgba(255, 255, 255, 0.88)) 50%, color-mix(in srgb, var(--agy-mb-c1, #a78bfa) 18%, rgba(255, 255, 255, 0.92)) 100%);",
        "  background-size: 200% 100%;",
        "  border-color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 48%, rgba(15, 23, 42, 0.10));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 2px 8px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 22%, rgba(15, 23, 42, 0.08));",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='medium']::before {",
        "  background: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 76%, #0f172a);",
        "  box-shadow: 0 0 6px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 55%, transparent);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='high'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 62%, #090d16);",
        "  text-shadow: none;",
        "  background: linear-gradient(125deg, color-mix(in srgb, var(--agy-mb-c1, #a78bfa) 28%, rgba(255, 255, 255, 0.88)) 0%, color-mix(in srgb, var(--agy-mb-c2, #6366f1) 24%, rgba(255, 255, 255, 0.88)) 50%, color-mix(in srgb, var(--agy-mb-c3, #38bdf8) 26%, rgba(255, 255, 255, 0.88)) 100%);",
        "  background-size: 220% 100%;",
        "  border-color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 56%, rgba(15, 23, 42, 0.12));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 3px 10px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 26%, rgba(15, 23, 42, 0.10));",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='high']::before {",
        "  color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 78%, #0f172a);",
        "  text-shadow: 0 0 6px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 42%, transparent);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='xhigh'] {",
        "  color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 66%, #090d16);",
        "  text-shadow: none;",
        "  background: linear-gradient(120deg, color-mix(in srgb, var(--agy-mb-c1, #c084fc) 34%, rgba(255, 255, 255, 0.86)) 0%, color-mix(in srgb, var(--agy-mb-c2, #a855f7) 30%, rgba(255, 255, 255, 0.86)) 50%, color-mix(in srgb, var(--agy-mb-c3, #38bdf8) 32%, rgba(255, 255, 255, 0.86)) 100%);",
        "  background-size: 240% 100%;",
        "  border-color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 68%, rgba(15, 23, 42, 0.14));",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 3px 14px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 34%, rgba(15, 23, 42, 0.12));",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-mb-effort[data-effort-tier='xhigh']::before {",
        "  color: color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 82%, #0f172a);",
        "  text-shadow: 0 0 8px color-mix(in srgb, var(--agy-mb-c2, #4f46e5) 52%, transparent);",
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
        "html[data-agy-badge-style='minimal'] .agy-mb-halo {",
        "  opacity: 0 !important;",
        "  animation: none !important;",
        "}",
        "html[data-agy-power-idle='true'] .agy-mb-halo,",
        "html[data-agy-power-idle='true'] .agy-mb-ring,",
        "html[data-agy-power-idle='true'] .agy-mb-effort,",
        "html[data-agy-power-idle='true'] .agy-mb-effort::before,",
        "html[data-agy-power-idle='true'] .agy-mb-effort::after {",
        "  animation-play-state: paused !important;",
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
        /* 视口外历史徽章自动暂停所有 GPU 动画，长对话省电不发热 */
        "." + BADGE_CLASS + ".is-offscreen .agy-mb-effort,",
        "." + BADGE_CLASS + ".is-offscreen .agy-mb-effort::before,",
        "." + BADGE_CLASS + ".is-offscreen .agy-mb-effort::after,",
        "." + BADGE_CLASS + ".is-offscreen .agy-mb-ring,",
        "." + BADGE_CLASS + ".is-offscreen .agy-mb-halo,",
        "." + BADGE_CLASS + ".is-offscreen .agy-mb-status {",
        "  animation-play-state: paused !important;",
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
        c1 = "#ddd6fe"; c2 = "#6366f1"; c3 = "#22d3ee";
        glow = "rgba(99, 102, 241, 0.68)";
        coreHi = "rgba(32, 34, 78, 0.96)";
        pillFg = "#e0e7ff"; pillBg = "rgba(99, 102, 241, 0.20)"; pillBorder = "rgba(165, 180, 252, 0.44)";
      } else if (lower.indexOf("helium") >= 0) {
        symbol = "He";
        c1 = "#e0f2fe"; c2 = "#38bdf8"; c3 = "#818cf8";
        glow = "rgba(125, 211, 252, 0.62)";
        coreHi = "rgba(30, 52, 82, 0.96)";
        pillFg = "#e0f2fe"; pillBg = "rgba(56, 189, 248, 0.18)"; pillBorder = "rgba(186, 230, 253, 0.44)";
      } else if (lower.indexOf("argon") >= 0) {
        symbol = "Ar";
        c1 = "#a5b4fc"; c2 = "#818cf8"; c3 = "#6366f1";
        glow = "rgba(129, 140, 248, 0.68)";
        coreHi = "rgba(42, 42, 84, 0.96)";
        pillFg = "#c7d2fe"; pillBg = "rgba(99, 102, 241, 0.18)"; pillBorder = "rgba(129, 140, 248, 0.34)";
      } else if (lower.indexOf("hydrogen") >= 0) {
        symbol = "H";
        c1 = "#6ee7b7"; c2 = "#14b8a6"; c3 = "#22d3ee";
        glow = "rgba(20, 184, 166, 0.64)";
        coreHi = "rgba(14, 58, 56, 0.96)";
        pillFg = "#99f6e4"; pillBg = "rgba(20, 184, 166, 0.16)"; pillBorder = "rgba(110, 231, 183, 0.36)";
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
      if (visObserver) {
        try { visObserver.observe(row); } catch (_) {}
      }
      return row;
    }

    function resolveEffortTier(effort) {
      var low = String(effort || "").toLowerCase().trim();
      if (!low) return "";
      if (low.indexOf("extra") >= 0 || low.indexOf("xhigh") >= 0 || low.indexOf("max") >= 0) return "xhigh";
      if (low.indexOf("high") >= 0) return "high";
      if (low.indexOf("medium") >= 0 || low.indexOf("med") >= 0) return "medium";
      if (low.indexOf("low") >= 0 || low.indexOf("min") >= 0) return "low";
      return "medium";
    }

    function updateBadgeElement(badge, profile, isThinking) {
      var key = "t2|" + profile.name + "|" + profile.effort + "|" + profile.symbol + "|" + (isThinking ? "1" : "0");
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
          effortEl.setAttribute("data-effort-tier", resolveEffortTier(profile.effort));
          effortEl.style.display = "";
        } else {
          effortEl.removeAttribute("data-effort-tier");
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

    function ensureVisObserver() {
      if (visObserver || typeof IntersectionObserver !== "function") return;
      try {
        visObserver = new IntersectionObserver(function (entries) {
          for (var i = 0; i < entries.length; i++) {
            var en = entries[i];
            if (!en.target) continue;
            en.target.classList.toggle("is-offscreen", !en.isIntersecting);
          }
        }, { root: null, rootMargin: "120px 0px" });
      } catch (_) {
        visObserver = null;
      }
    }

    function boot() {
      if (destroyed) return;
      ensureStyle();
      ensureVisObserver();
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
        if (visObserver) { try { visObserver.disconnect(); } catch (_) {} visObserver = null; }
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
