"use strict";

/**
 * Antigravity 自定义壁纸与毛玻璃主题工坊 v2 (Apple 级丝滑渲染架构)
 *
 * 性能与零 Bug 铁律：
 * 1. 预烘焙静态画布渲染 (#agy-wallpaper-canvas)：壁纸的模糊 (blur) 与亮度 (brightness) 直接烘焙到
 *    离屏/静态 Canvas 位图，零实时 CSS filter: blur() 开销；界面气泡/输入框绝不使用高开销 backdrop-filter，
 *    彻底保证开启壁纸与模糊后，底部「推理等级」滑条和对话滚动依然满帧 120fps 丝滑！
 * 2. Apple macOS / iOS 风格定制物理滑块：全 GPU transform (translate3d + scaleX) 驱动、指针捕获 +
 *    rAF 帧对齐 + 按下弹性放大 + 点击平滑滑行，无浏览器原生蓝框，零全页样式重排。
 * 3. 绝不把 :root 的 --background / --card / --secondary / --muted 改写成 transparent；
 *    绝不触碰 [data-base-ui-portal]、[role="menu"]、z-index: 99999、:has(...) 选择器；
 *    绝不劫持 getComputedStyle 或挂全树 MutationObserver。
 * 4. 所有自建 DOM 均带 data-ag-localization-skip="true"，与一键汉化引擎物理隔离。
 */
(function (root) {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    if (
      window.__agyWallpaperInstance &&
      typeof window.__agyWallpaperInstance.stop === "function"
    ) {
      try {
        window.__agyWallpaperInstance.stop();
      } catch (_) {}
    }

    var STYLE_ID = "agy-wallpaper-studio-style";
    var BACKDROP_ID = "agy-wallpaper-backdrop";
    var BTN_WRAP_ID = "agy-wallpaper-btn-wrap";
    var PANEL_ID = "agy-wallpaper-panel";
    var FALLBACK_STORAGE_KEY = "agy-wallpaper-fallback-v1";
    var SESSION_CACHE_KEY = "agy_wallpaper_session_v1";

    var PRESETS = [
      {
        id: "stock",
        name: "官方原版",
        nameDark: "官方原版",
        swatch: "linear-gradient(135deg, #27272a 0%, #09090b 100%)",
        swatchLight: "linear-gradient(135deg, #ffffff 0%, #e4e4e7 100%)",
        barDark: null,
        barLight: null,
        darkStops: null,
        lightStops: null
      },
      {
        id: "art-eclipse",
        name: "日冕黑洞",
        nameDark: "日冕黑洞",
        cat: "vision",
        pattern: "artwork",
        artVariant: "eclipse",
        swatch: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cdefs%3E%3CradialGradient id='eg' cx='62%25' cy='48%25' r='36%25'%3E%3Cstop offset='0%25' stop-color='%23fff3c4'/%3E%3Cstop offset='42%25' stop-color='%23ff8c1a' stop-opacity='0.88'/%3E%3Cstop offset='100%25' stop-color='%23c23616' stop-opacity='0'/%3E%3C/radialGradient%3E%3ClinearGradient id='ed' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0%25' stop-color='%23ff6b1a' stop-opacity='0'/%3E%3Cstop offset='30%25' stop-color='%23ffae33' stop-opacity='0.95'/%3E%3Cstop offset='52%25' stop-color='%23fff8dc'/%3E%3Cstop offset='74%25' stop-color='%23ff6b1a' stop-opacity='0.9'/%3E%3Cstop offset='100%25' stop-color='%23ff6b1a' stop-opacity='0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Ccircle cx='74' cy='35' r='28' fill='url(%23eg)'/%3E%3Cellipse cx='74' cy='36' rx='46' ry='7.5' transform='rotate(-14 74 36)' fill='none' stroke='url(%23ed)' stroke-width='4.2'/%3E%3Ccircle cx='74' cy='35' r='14' fill='%23020308' stroke='%23ffe49e' stroke-width='1.5'/%3E%3Cellipse cx='74' cy='36' rx='42' ry='6' transform='rotate(-14 74 36)' fill='none' stroke='%23fff3c4' stroke-opacity='0.85' stroke-width='1.2' stroke-dasharray='66 200' stroke-dashoffset='-8'/%3E%3Ccircle cx='62' cy='27' r='2.4' fill='%23ffffff'/%3E%3C/svg%3E\") center/cover no-repeat, radial-gradient(ellipse 75% 75% at 64% 48%, rgba(255,140,26,0.42) 0%, transparent 62%), #040409",
        swatchLight: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cellipse cx='74' cy='36' rx='44' ry='7' transform='rotate(-14 74 36)' fill='none' stroke='%23f59e0b' stroke-width='3'/%3E%3Ccircle cx='74' cy='35' r='13' fill='%230f172a' stroke='%23fbbf24' stroke-width='1.5'/%3E%3C/svg%3E\") center/cover no-repeat, #fff7ed",
        barDark: "#06050b",
        barLight: "#fff7ed",
        accentDark: [255, 174, 66],
        accentLight: [217, 119, 6],
        gradStops: ["#fff1c9", "#ff9e2c", "#c23616"],
        darkStops: {
          base: ["#030308", "#09060d", "#04040a"],
          blobs: [
            [0.72, 0.44, 0.48, "rgba(255,126,26,0.28)"],
            [0.76, 0.42, 0.28, "rgba(255,212,128,0.22)"],
            [0.18, 0.80, 0.48, "rgba(56,189,248,0.10)"],
            [0.88, 0.78, 0.40, "rgba(185,28,28,0.18)"]
          ]
        },
        lightStops: {
          base: ["#fff8f1", "#ffedd5", "#fef3c7"],
          blobs: [
            [0.72, 0.44, 0.44, "rgba(251,146,60,0.30)"],
            [0.20, 0.78, 0.46, "rgba(253,186,116,0.24)"]
          ]
        }
      },
      {
        id: "art-prism",
        name: "棱镜碎光",
        nameDark: "棱镜碎光",
        cat: "vision",
        pattern: "artwork",
        artVariant: "prism",
        swatch: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cdefs%3E%3ClinearGradient id='pf' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23ff1f8e' stop-opacity='0.95'/%3E%3Cstop offset='35%25' stop-color='%238b5cf6' stop-opacity='0.9'/%3E%3Cstop offset='68%25' stop-color='%2300f5ff' stop-opacity='0.92'/%3E%3Cstop offset='100%25' stop-color='%23ffe600' stop-opacity='0.88'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cline x1='0' y1='42' x2='52' y2='34' stroke='%23ffffff' stroke-width='2.2' stroke-opacity='0.92'/%3E%3Cpolygon points='58,28 120,4 120,66 64,42' fill='url(%23pf)' fill-opacity='0.68'/%3E%3Cpolygon points='56,14 36,54 78,54' fill='rgba(255,255,255,0.08)' stroke='%23e0f2fe' stroke-width='1.6'/%3E%3Cline x1='56' y1='14' x2='60' y2='54' stroke='%2300f5ff' stroke-opacity='0.5' stroke-width='0.9'/%3E%3C/svg%3E\") center/cover no-repeat, radial-gradient(ellipse 75% 75% at 88% 36%, rgba(255,31,142,0.40) 0%, transparent 58%), radial-gradient(ellipse 70% 70% at 84% 72%, rgba(0,245,255,0.38) 0%, transparent 58%), #05050d",
        swatchLight: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cpolygon points='56,14 36,54 78,54' fill='none' stroke='%237c3aed' stroke-width='1.8'/%3E%3C/svg%3E\") center/cover no-repeat, #f5f3ff",
        barDark: "#060610",
        barLight: "#f5f3ff",
        accentDark: [0, 245, 255],
        accentLight: [124, 58, 237],
        gradStops: ["#ff1f8e", "#8b5cf6", "#00f5ff"],
        darkStops: {
          base: ["#04040b", "#080716", "#05060f"],
          blobs: [
            [0.86, 0.24, 0.44, "rgba(255,31,142,0.24)"],
            [0.90, 0.62, 0.46, "rgba(0,245,255,0.22)"],
            [0.72, 0.46, 0.40, "rgba(139,92,246,0.22)"],
            [0.14, 0.56, 0.36, "rgba(224,242,254,0.08)"]
          ]
        },
        lightStops: {
          base: ["#f8fafc", "#f5f3ff", "#ecfeff"],
          blobs: [
            [0.84, 0.24, 0.44, "rgba(244,114,182,0.22)"],
            [0.86, 0.68, 0.44, "rgba(34,211,238,0.22)"]
          ]
        }
      },
      {
        id: "art-crimson",
        name: "赤金流焰",
        nameDark: "赤金流焰",
        cat: "vision",
        pattern: "artwork",
        artVariant: "crimson",
        swatch: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cdefs%3E%3ClinearGradient id='cr' x1='0' y1='1' x2='1' y2='0'%3E%3Cstop offset='0%25' stop-color='%23ff1e56'/%3E%3Cstop offset='50%25' stop-color='%23ff5722'/%3E%3Cstop offset='100%25' stop-color='%23ffd166'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M-8 66 C 28 52, 34 14, 68 24 C 94 32, 98 10, 128 6' fill='none' stroke='url(%23cr)' stroke-width='9' stroke-opacity='0.65'/%3E%3Cpath d='M-8 56 C 26 42, 38 20, 72 30 C 98 38, 102 18, 128 14' fill='none' stroke='%23ffd166' stroke-width='2' stroke-opacity='0.92'/%3E%3Cpath d='M-8 74 C 36 58, 44 26, 78 36 C 102 44, 106 28, 128 24' fill='none' stroke='%23ff1e56' stroke-width='4' stroke-opacity='0.78'/%3E%3C/svg%3E\") center/cover no-repeat, radial-gradient(ellipse 74% 74% at 84% 18%, rgba(255,209,102,0.44) 0%, transparent 56%), radial-gradient(ellipse 76% 76% at 18% 82%, rgba(255,30,86,0.52) 0%, transparent 60%), #0c0308",
        swatchLight: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cpath d='M-8 64 C 28 48, 34 16, 68 26 C 94 34, 98 12, 128 8' fill='none' stroke='%23e11d48' stroke-width='5'/%3E%3C/svg%3E\") center/cover no-repeat, #fff1f2",
        barDark: "#10040a",
        barLight: "#fff1f2",
        accentDark: [255, 87, 108],
        accentLight: [225, 29, 72],
        gradStops: ["#ff1e56", "#ff5722", "#ffd166"],
        darkStops: {
          base: ["#090206", "#160510", "#0b030c"],
          blobs: [
            [0.86, 0.16, 0.46, "rgba(255,190,66,0.28)"],
            [0.24, 0.84, 0.50, "rgba(255,30,86,0.34)"],
            [0.62, 0.42, 0.46, "rgba(234,88,12,0.24)"],
            [0.12, 0.18, 0.42, "rgba(88,28,135,0.22)"]
          ]
        },
        lightStops: {
          base: ["#fff1f2", "#ffedd5", "#fef9c3"],
          blobs: [
            [0.84, 0.18, 0.46, "rgba(251,146,60,0.28)"],
            [0.18, 0.82, 0.48, "rgba(244,63,94,0.24)"]
          ]
        }
      },
      {
        id: "art-synthwave",
        name: "霓虹山海",
        nameDark: "霓虹山海",
        cat: "vision",
        pattern: "artwork",
        artVariant: "synthwave",
        swatch: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cdefs%3E%3ClinearGradient id='ss' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23ffe066'/%3E%3Cstop offset='50%25' stop-color='%23ff5e7e'/%3E%3Cstop offset='100%25' stop-color='%23d90077'/%3E%3C/linearGradient%3E%3C/defs%3E%3Ccircle cx='78' cy='36' r='19' fill='url(%23ss)'/%3E%3Crect x='56' y='34' width='44' height='1.6' fill='%230d0524'/%3E%3Crect x='56' y='39' width='44' height='2.2' fill='%230d0524'/%3E%3Crect x='56' y='44' width='44' height='2.8' fill='%230d0524'/%3E%3Cpolygon points='0,50 26,32 48,46 66,36 88,48 106,30 120,42 120,52 0,52' fill='%2309031c' stroke='%2300f0ff' stroke-opacity='0.75' stroke-width='0.9'/%3E%3Cline x1='0' y1='52' x2='120' y2='52' stroke='%23ff2a85' stroke-width='1.3'/%3E%3Cpath d='M60 52 L10 72 M60 52 L36 72 M60 52 L60 72 M60 52 L84 72 M60 52 L110 72 M0 59 L120 59 M0 66 L120 66' stroke='%2300f0ff' stroke-opacity='0.6' stroke-width='0.8'/%3E%3C/svg%3E\") center/cover no-repeat, linear-gradient(180deg, #070316 0%, #240747 68%, #09031c 100%)",
        swatchLight: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Ccircle cx='78' cy='36' r='18' fill='%23fb7185'/%3E%3C/svg%3E\") center/cover no-repeat, #fdf2f8",
        barDark: "#09041c",
        barLight: "#fdf2f8",
        accentDark: [255, 62, 148],
        accentLight: [219, 39, 119],
        gradStops: ["#ffe066", "#ff2a85", "#00f0ff"],
        darkStops: {
          base: ["#050212", "#160630", "#08031a"],
          blobs: [
            [0.70, 0.48, 0.44, "rgba(255,42,133,0.34)"],
            [0.70, 0.36, 0.30, "rgba(255,159,28,0.22)"],
            [0.24, 0.78, 0.46, "rgba(0,240,255,0.20)"],
            [0.88, 0.82, 0.42, "rgba(139,92,246,0.26)"]
          ]
        },
        lightStops: {
          base: ["#fdf2f8", "#f3e8ff", "#ecfeff"],
          blobs: [
            [0.70, 0.46, 0.44, "rgba(244,114,182,0.26)"],
            [0.24, 0.78, 0.44, "rgba(34,211,238,0.22)"]
          ]
        }
      },
      {
        id: "art-aurora",
        name: "极光裂隙",
        nameDark: "极光裂隙",
        cat: "vision",
        pattern: "artwork",
        artVariant: "aurora",
        swatch: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cdefs%3E%3ClinearGradient id='au' x1='0' y1='1' x2='0' y2='0'%3E%3Cstop offset='0%25' stop-color='%2300ffaa' stop-opacity='0.95'/%3E%3Cstop offset='50%25' stop-color='%2300d4ff' stop-opacity='0.75'/%3E%3Cstop offset='100%25' stop-color='%23c026d3' stop-opacity='0.2'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M0 44 C 24 22, 46 38, 72 16 C 92 2, 108 18, 120 10 L120 48 L0 48 Z' fill='url(%23au)' fill-opacity='0.68'/%3E%3Cpolygon points='0,52 22,38 42,48 64,34 86,46 108,32 120,44 120,54 0,54' fill='%23020812'/%3E%3Crect x='0' y='54' width='120' height='18' fill='%2300ffaa' fill-opacity='0.14'/%3E%3Cline x1='0' y1='54' x2='120' y2='54' stroke='%2300ffaa' stroke-opacity='0.55' stroke-width='0.8'/%3E%3C/svg%3E\") center/cover no-repeat, #020812",
        swatchLight: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cpath d='M0 44 C 24 22, 46 38, 72 16 C 92 2, 108 18, 120 10' fill='none' stroke='%2310b981' stroke-width='4'/%3E%3C/svg%3E\") center/cover no-repeat, #ecfdf5",
        barDark: "#030b18",
        barLight: "#ecfdf5",
        accentDark: [0, 255, 170],
        accentLight: [5, 150, 105],
        gradStops: ["#00ffaa", "#00d4ff", "#c026d3"],
        darkStops: {
          base: ["#01060e", "#031022", "#020814"],
          blobs: [
            [0.68, 0.24, 0.46, "rgba(0,255,170,0.28)"],
            [0.36, 0.28, 0.44, "rgba(0,212,255,0.22)"],
            [0.86, 0.14, 0.40, "rgba(192,38,211,0.24)"],
            [0.54, 0.86, 0.42, "rgba(0,255,170,0.14)"]
          ]
        },
        lightStops: {
          base: ["#ecfdf5", "#ecfeff", "#faf5ff"],
          blobs: [
            [0.68, 0.24, 0.46, "rgba(16,185,129,0.24)"],
            [0.34, 0.30, 0.44, "rgba(6,182,212,0.22)"]
          ]
        }
      },
      {
        id: "art-chrome",
        name: "液态霓虹",
        nameDark: "液态霓虹",
        cat: "vision",
        pattern: "artwork",
        artVariant: "chrome",
        swatch: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Cdefs%3E%3CradialGradient id='ch' cx='32%25' cy='28%25' r='70%25'%3E%3Cstop offset='0%25' stop-color='%23ffffff'/%3E%3Cstop offset='26%25' stop-color='%2334f5c5'/%3E%3Cstop offset='58%25' stop-color='%237c3aed'/%3E%3Cstop offset='88%25' stop-color='%23ff4d8d'/%3E%3Cstop offset='100%25' stop-color='%231e1b4b'/%3E%3C/radialGradient%3E%3C/defs%3E%3Cellipse cx='78' cy='38' rx='34' ry='10' transform='rotate(-24 78 38)' fill='none' stroke='%2334f5c5' stroke-opacity='0.78' stroke-width='1.5'/%3E%3Ccircle cx='78' cy='38' r='17' fill='url(%23ch)'/%3E%3Ccircle cx='34' cy='50' r='8' fill='url(%23ch)' opacity='0.88'/%3E%3Ccircle cx='58' cy='18' r='5' fill='url(%23ch)' opacity='0.82'/%3E%3C/svg%3E\") center/cover no-repeat, radial-gradient(ellipse 76% 76% at 72% 40%, rgba(124,58,237,0.46) 0%, transparent 60%), radial-gradient(ellipse 70% 70% at 24% 78%, rgba(52,245,197,0.34) 0%, transparent 58%), #06060f",
        swatchLight: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 72'%3E%3Ccircle cx='78' cy='38' r='17' fill='%238b5cf6'/%3E%3C/svg%3E\") center/cover no-repeat, #f5f3ff",
        barDark: "#070712",
        barLight: "#f5f3ff",
        accentDark: [52, 245, 197],
        accentLight: [124, 58, 237],
        gradStops: ["#34f5c5", "#7c3aed", "#ff4d8d"],
        darkStops: {
          base: ["#05050d", "#0c0820", "#070714"],
          blobs: [
            [0.74, 0.48, 0.46, "rgba(124,58,237,0.34)"],
            [0.24, 0.72, 0.44, "rgba(52,245,197,0.22)"],
            [0.86, 0.22, 0.40, "rgba(255,77,141,0.24)"],
            [0.54, 0.22, 0.36, "rgba(56,189,248,0.16)"]
          ]
        },
        lightStops: {
          base: ["#f5f3ff", "#ecfdf5", "#fdf2f8"],
          blobs: [
            [0.74, 0.48, 0.44, "rgba(139,92,246,0.24)"],
            [0.24, 0.72, 0.44, "rgba(52,211,153,0.22)"]
          ]
        }
      },
      {
        id: "tahoe",
        name: "太浩晨光",
        nameDark: "太浩极光",
        swatch: "radial-gradient(ellipse 75% 75% at 86% 16%, rgba(23,212,192,0.88) 0%, transparent 58%), radial-gradient(ellipse 70% 74% at 14% 86%, rgba(14,92,230,0.92) 0%, transparent 60%), radial-gradient(ellipse 62% 64% at 88% 92%, rgba(123,63,228,0.86) 0%, transparent 58%), #070d1a",
        swatchLight: "radial-gradient(ellipse 75% 75% at 86% 16%, rgba(45,212,191,0.52) 0%, transparent 60%), radial-gradient(ellipse 70% 74% at 14% 86%, rgba(96,165,250,0.55) 0%, transparent 60%), radial-gradient(ellipse 62% 64% at 88% 92%, rgba(167,139,250,0.48) 0%, transparent 58%), #eef6ff",
        barDark: "#081224",
        barLight: "#eaf4ff",
        accentDark: [45, 212, 191],
        accentLight: [14, 116, 144],
        gradStops: ["#17d4c0", "#38bdf8", "#8b5cf6"],
        darkStops: {
          base: ["#060c18", "#0a162b", "#0d1226"],
          blobs: [
            [0.84, 0.16, 0.56, "rgba(23,212,192,0.40)"],
            [0.14, 0.84, 0.58, "rgba(14,92,230,0.44)"],
            [0.86, 0.88, 0.54, "rgba(123,63,228,0.38)"],
            [0.24, 0.20, 0.52, "rgba(15,40,95,0.45)"]
          ]
        },
        lightStops: {
          base: ["#eef6ff", "#ecfeff", "#f3f0ff"],
          blobs: [
            [0.84, 0.16, 0.54, "rgba(45,212,191,0.34)"],
            [0.14, 0.84, 0.56, "rgba(96,165,250,0.36)"],
            [0.86, 0.88, 0.52, "rgba(167,139,250,0.30)"]
          ]
        }
      },
      {
        id: "sakura",
        name: "樱落微光",
        nameDark: "夜樱飘雪",
        swatch: "radial-gradient(ellipse 76% 74% at 82% 18%, rgba(249,168,212,0.78) 0%, transparent 56%), radial-gradient(ellipse 74% 72% at 16% 84%, rgba(129,140,248,0.72) 0%, transparent 58%), radial-gradient(ellipse 62% 60% at 54% 48%, rgba(236,72,153,0.44) 0%, transparent 60%), #11091a",
        swatchLight: "radial-gradient(ellipse 76% 74% at 82% 18%, rgba(249,168,212,0.58) 0%, transparent 58%), radial-gradient(ellipse 74% 72% at 16% 84%, rgba(165,180,252,0.46) 0%, transparent 60%), #fff1f7",
        barDark: "#150b1f",
        barLight: "#fff0f6",
        accentDark: [249, 168, 212],
        accentLight: [219, 39, 119],
        gradStops: ["#f9a8d4", "#c084fc", "#818cf8"],
        darkStops: {
          base: ["#100818", "#1b0f29", "#130b22"],
          blobs: [
            [0.82, 0.18, 0.56, "rgba(249,168,212,0.36)"],
            [0.16, 0.84, 0.58, "rgba(129,140,248,0.38)"],
            [0.54, 0.48, 0.52, "rgba(236,72,153,0.24)"],
            [0.86, 0.84, 0.46, "rgba(253,186,116,0.16)"]
          ]
        },
        lightStops: {
          base: ["#fff1f7", "#fdf2f8", "#f5f3ff"],
          blobs: [
            [0.82, 0.18, 0.56, "rgba(249,168,212,0.42)"],
            [0.16, 0.84, 0.56, "rgba(165,180,252,0.34)"]
          ]
        }
      },
      {
        id: "glacier",
        name: "极境冰川",
        nameDark: "冰川午夜",
        swatch: "radial-gradient(ellipse 74% 70% at 78% 18%, rgba(103,232,249,0.68) 0%, transparent 56%), radial-gradient(ellipse 76% 74% at 18% 78%, rgba(37,99,235,0.82) 0%, transparent 60%), #060b16",
        swatchLight: "radial-gradient(ellipse 74% 70% at 78% 18%, rgba(103,232,249,0.48) 0%, transparent 58%), radial-gradient(ellipse 76% 74% at 18% 78%, rgba(96,165,250,0.44) 0%, transparent 60%), #edf7ff",
        barDark: "#071021",
        barLight: "#eaf5ff",
        accentDark: [103, 232, 249],
        accentLight: [2, 132, 199],
        gradStops: ["#67e8f9", "#38bdf8", "#3b82f6"],
        darkStops: {
          base: ["#050a14", "#0a162b", "#071122"],
          blobs: [
            [0.78, 0.18, 0.54, "rgba(103,232,249,0.34)"],
            [0.18, 0.78, 0.58, "rgba(37,99,235,0.42)"],
            [0.82, 0.86, 0.50, "rgba(56,189,248,0.26)"]
          ]
        },
        lightStops: {
          base: ["#edf8ff", "#e6f4ff", "#f0f7ff"],
          blobs: [
            [0.78, 0.18, 0.54, "rgba(103,232,249,0.36)"],
            [0.18, 0.78, 0.56, "rgba(96,165,250,0.32)"]
          ]
        }
      },
      {
        id: "burgundy",
        name: "玫瑰丝绒",
        nameDark: "勃艮第丝绒",
        swatch: "radial-gradient(ellipse 74% 72% at 78% 22%, rgba(244,114,182,0.54) 0%, transparent 56%), radial-gradient(ellipse 78% 76% at 16% 78%, rgba(157,23,77,0.88) 0%, transparent 60%), radial-gradient(ellipse 68% 66% at 86% 86%, rgba(88,28,135,0.78) 0%, transparent 58%), #14070d",
        swatchLight: "radial-gradient(ellipse 74% 72% at 78% 22%, rgba(244,114,182,0.40) 0%, transparent 58%), radial-gradient(ellipse 78% 76% at 16% 78%, rgba(225,29,72,0.26) 0%, transparent 60%), #fdf2f6",
        barDark: "#190912",
        barLight: "#fdf0f5",
        accentDark: [244, 114, 182],
        accentLight: [190, 24, 93],
        gradStops: ["#f472b6", "#db2777", "#9333ea"],
        darkStops: {
          base: ["#13060c", "#200b16", "#160a1c"],
          blobs: [
            [0.78, 0.22, 0.54, "rgba(244,114,182,0.28)"],
            [0.16, 0.78, 0.60, "rgba(157,23,77,0.44)"],
            [0.86, 0.86, 0.56, "rgba(88,28,135,0.40)"]
          ]
        },
        lightStops: {
          base: ["#fdf2f6", "#fce7f3", "#f5f0ff"],
          blobs: [
            [0.78, 0.22, 0.54, "rgba(244,114,182,0.32)"],
            [0.16, 0.78, 0.56, "rgba(251,113,133,0.24)"],
            [0.86, 0.86, 0.52, "rgba(192,132,252,0.24)"]
          ]
        }
      },
      {
        id: "moss",
        name: "竹影青苔",
        nameDark: "京都苔森",
        swatch: "radial-gradient(ellipse 72% 70% at 80% 20%, rgba(52,211,153,0.58) 0%, transparent 56%), radial-gradient(ellipse 78% 76% at 18% 82%, rgba(15,118,110,0.86) 0%, transparent 60%), #06110d",
        swatchLight: "radial-gradient(ellipse 72% 70% at 80% 20%, rgba(52,211,153,0.40) 0%, transparent 58%), radial-gradient(ellipse 78% 76% at 18% 82%, rgba(45,212,191,0.34) 0%, transparent 60%), #ecfbf5",
        barDark: "#071611",
        barLight: "#eafaf3",
        accentDark: [52, 211, 153],
        accentLight: [15, 118, 110],
        gradStops: ["#34d399", "#14b8a6", "#10b981"],
        darkStops: {
          base: ["#06100c", "#0a1c16", "#071411"],
          blobs: [
            [0.80, 0.20, 0.54, "rgba(52,211,153,0.30)"],
            [0.18, 0.82, 0.58, "rgba(15,118,110,0.44)"],
            [0.52, 0.16, 0.46, "rgba(163,230,53,0.14)"]
          ]
        },
        lightStops: {
          base: ["#ecfdf5", "#f0fdfa", "#f3faf5"],
          blobs: [
            [0.80, 0.20, 0.54, "rgba(52,211,153,0.30)"],
            [0.18, 0.82, 0.56, "rgba(45,212,191,0.28)"]
          ]
        }
      },
      {
        id: "bigsur",
        name: "大苏尔晨曦",
        nameDark: "大苏尔暮光",
        swatch: "radial-gradient(ellipse 72% 70% at 82% 20%, rgba(234,88,12,0.80) 0%, transparent 58%), radial-gradient(ellipse 74% 72% at 22% 78%, rgba(79,70,229,0.84) 0%, transparent 60%), radial-gradient(ellipse 68% 66% at 52% 48%, rgba(219,39,119,0.62) 0%, transparent 58%), #0d0a1f",
        swatchLight: "radial-gradient(ellipse 72% 70% at 82% 20%, rgba(251,146,60,0.48) 0%, transparent 58%), radial-gradient(ellipse 74% 72% at 22% 78%, rgba(129,140,248,0.44) 0%, transparent 60%), radial-gradient(ellipse 68% 66% at 52% 48%, rgba(244,114,182,0.34) 0%, transparent 58%), #fdf4f0",
        barDark: "#120c24",
        barLight: "#fcf2ee",
        accentDark: [192, 132, 252],
        accentLight: [147, 51, 234],
        gradStops: ["#818cf8", "#f472b6", "#fb923c"],
        darkStops: {
          base: ["#0c091c", "#18102c", "#160c1f"],
          blobs: [
            [0.82, 0.20, 0.54, "rgba(234,88,12,0.38)"],
            [0.22, 0.78, 0.56, "rgba(79,70,229,0.42)"],
            [0.52, 0.48, 0.52, "rgba(219,39,119,0.30)"]
          ]
        },
        lightStops: {
          base: ["#fff5f0", "#fdf2f8", "#f1f0ff"],
          blobs: [
            [0.82, 0.20, 0.54, "rgba(251,146,60,0.34)"],
            [0.22, 0.78, 0.56, "rgba(129,140,248,0.30)"],
            [0.52, 0.48, 0.50, "rgba(244,114,182,0.26)"]
          ]
        }
      },
      {
        id: "moonstone",
        name: "月光珍珠",
        nameDark: "月光石韵",
        swatch: "radial-gradient(ellipse 76% 72% at 82% 18%, rgba(196,181,253,0.78) 0%, transparent 56%), radial-gradient(ellipse 76% 74% at 16% 84%, rgba(99,102,241,0.88) 0%, transparent 58%), radial-gradient(ellipse 60% 60% at 86% 84%, rgba(139,92,246,0.72) 0%, transparent 56%), #09091f",
        swatchLight: "radial-gradient(ellipse 76% 72% at 82% 18%, rgba(196,181,253,0.48) 0%, transparent 58%), radial-gradient(ellipse 74% 74% at 18% 82%, rgba(129,140,248,0.44) 0%, transparent 60%), #f3f2ff",
        barDark: "#0c0b24",
        barLight: "#f1f0ff",
        accentDark: [196, 181, 253],
        accentLight: [99, 102, 241],
        gradStops: ["#c4b5fd", "#818cf8", "#e2e8f0"],
        darkStops: {
          base: ["#0a0920", "#171438", "#0d0b28"],
          blobs: [
            [0.80, 0.14, 0.42, "rgba(233,213,255,0.58)"],
            [0.74, 0.22, 0.34, "rgba(248,250,252,0.34)"],
            [0.20, 0.78, 0.48, "rgba(129,140,248,0.62)"],
            [0.48, 0.42, 0.44, "rgba(196,181,253,0.40)"],
            [0.88, 0.86, 0.42, "rgba(167,139,250,0.44)"]
          ]
        },
        lightStops: {
          base: ["#f4f3ff", "#eef0ff", "#f6f5ff"],
          blobs: [
            [0.82, 0.18, 0.56, "rgba(196,181,253,0.38)"],
            [0.18, 0.82, 0.56, "rgba(129,140,248,0.34)"]
          ]
        }
      },
      {
        id: "amber",
        name: "暖阳琥珀",
        nameDark: "落日琥珀",
        swatch: "radial-gradient(ellipse 74% 70% at 82% 22%, rgba(245,158,11,0.68) 0%, transparent 56%), radial-gradient(ellipse 78% 76% at 18% 82%, rgba(194,65,12,0.82) 0%, transparent 60%), #140c07",
        swatchLight: "radial-gradient(ellipse 74% 70% at 82% 22%, rgba(251,191,36,0.44) 0%, transparent 58%), radial-gradient(ellipse 78% 76% at 18% 82%, rgba(251,146,60,0.36) 0%, transparent 60%), #fdf6ed",
        barDark: "#190f09",
        barLight: "#fcf4ea",
        accentDark: [253, 138, 120],
        accentLight: [217, 119, 6],
        gradStops: ["#fbbf24", "#fb7185", "#f97316"],
        darkStops: {
          base: ["#130b06", "#21130a", "#170e08"],
          blobs: [
            [0.82, 0.22, 0.54, "rgba(245,158,11,0.34)"],
            [0.18, 0.82, 0.58, "rgba(194,65,12,0.42)"],
            [0.50, 0.50, 0.50, "rgba(120,53,15,0.30)"]
          ]
        },
        lightStops: {
          base: ["#fff8ee", "#fef3c7", "#ffedd5"],
          blobs: [
            [0.82, 0.22, 0.54, "rgba(251,191,36,0.34)"],
            [0.18, 0.82, 0.56, "rgba(251,146,60,0.28)"]
          ]
        }
      },
      {
        id: "aurora",
        name: "四色极光",
        nameDark: "暗夜极光",
        swatch: "linear-gradient(135deg, #3b82f6 0%, #8b5cf6 50%, #ec4899 100%)",
        barDark: "#0f1626",
        barLight: "#eef3fe",
        accentDark: [96, 165, 250],
        accentLight: [66, 133, 244],
        gradStops: ["#60a5fa", "#c084fc", "#f87171"],
        darkStops: {
          base: ["#090e1a", "#0f172a", "#131b31"],
          blobs: [
            [0.18, 0.20, 0.50, "rgba(66,133,244,0.36)"],
            [0.82, 0.18, 0.46, "rgba(234,67,53,0.24)"],
            [0.14, 0.78, 0.48, "rgba(52,168,83,0.22)"],
            [0.86, 0.82, 0.52, "rgba(168,85,247,0.32)"]
          ]
        },
        lightStops: {
          base: ["#eef4ff", "#f5f3ff", "#fdf2f8"],
          blobs: [
            [0.18, 0.20, 0.52, "rgba(96,165,250,0.34)"],
            [0.82, 0.20, 0.50, "rgba(244,114,182,0.26)"],
            [0.20, 0.82, 0.50, "rgba(52,211,153,0.24)"],
            [0.84, 0.82, 0.52, "rgba(167,139,250,0.30)"]
          ]
        }
      },
      {
        id: "sky",
        name: "蔚蓝晴空",
        nameDark: "深海晴空",
        swatch: "linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)",
        barDark: "#0b1929",
        barLight: "#e4f3fe",
        accentDark: [56, 189, 248],
        accentLight: [2, 132, 199],
        gradStops: ["#38bdf8", "#60a5fa", "#818cf8"],
        darkStops: {
          base: ["#071321", "#0c1f35", "#091729"],
          blobs: [
            [0.22, 0.18, 0.54, "rgba(56,189,248,0.34)"],
            [0.80, 0.80, 0.54, "rgba(37,99,235,0.30)"]
          ]
        },
        lightStops: {
          base: ["#e0f2fe", "#f0f9ff", "#e8f1ff"],
          blobs: [
            [0.22, 0.18, 0.54, "rgba(56,189,248,0.36)"],
            [0.80, 0.80, 0.54, "rgba(96,165,250,0.28)"]
          ]
        }
      },
      {
        id: "cyber",
        name: "紫罗幽兰",
        nameDark: "幻夜幽紫",
        swatch: "linear-gradient(135deg, #a855f7 0%, #6366f1 55%, #22d3ee 100%)",
        barDark: "#161026",
        barLight: "#f1eafd",
        accentDark: [192, 132, 252],
        accentLight: [139, 92, 246],
        gradStops: ["#c084fc", "#818cf8", "#22d3ee"],
        darkStops: {
          base: ["#100b1d", "#19112b", "#0e1326"],
          blobs: [
            [0.20, 0.22, 0.52, "rgba(168,85,247,0.38)"],
            [0.82, 0.76, 0.50, "rgba(34,211,238,0.24)"],
            [0.55, 0.45, 0.55, "rgba(99,102,241,0.22)"]
          ]
        },
        lightStops: {
          base: ["#f3e8ff", "#ede9fe", "#ecfeff"],
          blobs: [
            [0.20, 0.22, 0.52, "rgba(192,132,252,0.36)"],
            [0.82, 0.76, 0.50, "rgba(103,232,249,0.28)"]
          ]
        }
      },
      {
        id: "emerald",
        name: "碧水青波",
        nameDark: "幽谷碧波",
        swatch: "linear-gradient(135deg, #2dd4bf 0%, #059669 100%)",
        barDark: "#091c1b",
        barLight: "#e7fcf8",
        accentDark: [45, 212, 191],
        accentLight: [13, 148, 136],
        gradStops: ["#2dd4bf", "#34d399", "#38bdf8"],
        darkStops: {
          base: ["#061617", "#0b2221", "#08181b"],
          blobs: [
            [0.20, 0.20, 0.52, "rgba(45,212,191,0.30)"],
            [0.80, 0.82, 0.54, "rgba(16,185,129,0.26)"]
          ]
        },
        lightStops: {
          base: ["#e6fffa", "#ecfdf5", "#f0fdfa"],
          blobs: [
            [0.20, 0.20, 0.52, "rgba(94,234,212,0.36)"],
            [0.80, 0.82, 0.54, "rgba(110,231,183,0.30)"]
          ]
        }
      },
      {
        id: "sunset",
        name: "落霞暖橙",
        nameDark: "熔岩暮色",
        swatch: "linear-gradient(135deg, #fb923c 0%, #f43f5e 100%)",
        barDark: "#1e1210",
        barLight: "#fff4eb",
        accentDark: [251, 146, 60],
        accentLight: [234, 88, 12],
        gradStops: ["#fb923c", "#fb7185", "#f59e0b"],
        darkStops: {
          base: ["#1b100b", "#241315", "#170e14"],
          blobs: [
            [0.18, 0.20, 0.52, "rgba(251,146,60,0.32)"],
            [0.82, 0.80, 0.54, "rgba(244,63,94,0.28)"]
          ]
        },
        lightStops: {
          base: ["#fff7ed", "#fff1f2", "#fef2f2"],
          blobs: [
            [0.18, 0.20, 0.52, "rgba(253,186,116,0.40)"],
            [0.82, 0.80, 0.54, "rgba(253,164,175,0.32)"]
          ]
        }
      },
      {
        id: "crimson",
        name: "丹霞绯红",
        nameDark: "丝绒酒红",
        swatch: "linear-gradient(135deg, #fb7185 0%, #be123c 100%)",
        barDark: "#211016",
        barLight: "#fff1f2",
        accentDark: [251, 113, 133],
        accentLight: [225, 29, 72],
        gradStops: ["#fb7185", "#f472b6", "#c084fc"],
        darkStops: {
          base: ["#1a0c12", "#261019", "#170c16"],
          blobs: [
            [0.20, 0.22, 0.52, "rgba(251,113,133,0.32)"],
            [0.80, 0.78, 0.52, "rgba(192,132,252,0.24)"]
          ]
        },
        lightStops: {
          base: ["#fff1f2", "#fdf2f8", "#faf5ff"],
          blobs: [
            [0.20, 0.22, 0.52, "rgba(253,164,175,0.42)"],
            [0.80, 0.78, 0.52, "rgba(249,168,212,0.34)"]
          ]
        }
      }
    ];

    var DEFAULT_CONFIG = {
      mode: "stock", // "stock" | "preset" | "image"
      presetId: "aurora",
      imageFile: "",
      imageName: "",
      scrim: 38,          // 0..88 (%)
      blur: 0,            // 0..24 (px)
      panelAlpha: 34,     // 0..85 (%)
      brightness: 95,     // 40..130 (%)
      fit: "cover-center", // "cover-center" | "cover-top" | "cover-bottom" | "contain"
      composerGlow: "google", // "google" | "gemini" | "off"
      popoverTheme: "auto", // "auto" | "amber" | "glacier" | "emerald" | "sakura" | "moonstone" | "bigsur" | "nebula" | "obsidian"
      sliderTheme: "auto", // "auto" | "spring" | "summer" | "autumn" | "winter" | "nebula"
      ctxBarMode: "slider", // "slider" | "wallpaper"
      composerSeasonFx: "follow", // "follow" | "spring" | "summer" | "autumn" | "winter" | "off"
      badgeStyle: "aurora", // "aurora" | "wallpaper" | "minimal"
      sidebarGlowStyle: "off", // "off" | "wallpaper" | "classic"（新用户/更新默认关闭，可按需开启）
      sidebarGlowOpacity: 28, // 10..60 (%) 柔光光晕强度
      windowOpacity: 100, // 50..100 (%) 整窗透明度（默认 100% 不打扰新用户）
      windowAlwaysOnTop: false, // 窗口置顶
      windowBlurDim: false, // 失焦自动半透
      autoThemeWallpaper: false, // 深/浅模式自动记忆并切换各自壁纸
      darkWallpaper: null, // { mode, presetId, imageFile, imageName }
      lightWallpaper: null, // { mode, presetId, imageFile, imageName }
      launchSplash: true, // 开机 Apple hello 丝绸渐变动画开关
      splashTheme: "monterey", // "monterey" | "sonoma" | "ventura" | "tahoe" | "imac_rose" | "titanium" | "random"
      splashText: "", // 空或 "hello" 用官方手写花体 SVG，其它任意文字自定义展示
      folderIcons: {}, // { [projectName]: { color?: string, emoji?: string } }
      starredTurns: {} // { [convPath]: { [turnKey]: true } }
    };

    var state = {
      config: Object.assign({}, DEFAULT_CONFIG),
      activeDataUrl: "",
      images: [],
      fallbackImages: [],
      wallpaperDir: "",
      tab: "wallpaper",
      wpSubTab: "presets",
      wpCat: "all",
      panelOpen: false,
      zenMode: false
    };

    var imageDataCache = new Map();
    var decodedImgCache = new Map(); // dataUrl -> HTMLImageElement
    var thumbCache = new Map();
    var destroyed = false;
    var saveTimer = null;
    var watchdogTimer = null;
    var themeClassObserver = null;
    var lastIsDark = null;

    // 帧对齐调度句柄（杜绝拖动滑块时重复绘制或全页回流）
    var canvasBakeRaf = null;
    var canvasBakeFast = false;
    var canvasFinalTimer = null;
    var panelAlphaRaf = null;
    var resizeBakeTimer = null;

    function getBridge() {
      var b = window.__agyWallpaperBridge;
      if (b && typeof b.getState === "function") return b;
      return null;
    }

    function isDarkMode() {
      try {
        var b = document.body;
        var h = document.documentElement;
        return Boolean(
          (b && (b.classList.contains("dark") || b.classList.contains("dark-theme") || b.classList.contains("theme-dark"))) ||
          (h && (h.classList.contains("dark") || h.classList.contains("dark-theme") || h.classList.contains("theme-dark")))
        );
      } catch (_) {
        return true;
      }
    }

    function clampNum(v, min, max, fallback) {
      var n = Number(v);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    }

    function normalizeConfig(raw) {
      var c = Object.assign({}, DEFAULT_CONFIG, raw && typeof raw === "object" ? raw : {});
      if (c.mode !== "stock" && c.mode !== "preset" && c.mode !== "image") {
        c.mode = "stock";
      }
      if (!PRESETS.some(function (p) { return p.id === c.presetId; })) {
        c.presetId = "art-eclipse";
      }
      c.scrim = clampNum(c.scrim, 0, 88, DEFAULT_CONFIG.scrim);
      c.blur = clampNum(c.blur, 0, 24, DEFAULT_CONFIG.blur);
      c.panelAlpha = clampNum(c.panelAlpha, 0, 85, DEFAULT_CONFIG.panelAlpha);
      c.brightness = clampNum(c.brightness, 40, 130, DEFAULT_CONFIG.brightness);
      c.launchSplash = c.launchSplash !== false;
      if (["monterey", "sonoma", "ventura", "tahoe", "imac_rose", "titanium", "random"].indexOf(c.splashTheme) < 0) {
        c.splashTheme = "monterey";
      }
      c.splashText = typeof c.splashText === "string" ? c.splashText.slice(0, 32) : "";
      if (["cover-center", "cover-top", "cover-bottom", "contain"].indexOf(c.fit) < 0) {
        c.fit = "cover-center";
      }
      if (["google", "gemini", "off"].indexOf(c.composerGlow) < 0) {
        c.composerGlow = "google";
      }
      if (["auto", "amber", "glacier", "emerald", "sakura", "moonstone", "bigsur", "nebula", "obsidian"].indexOf(c.popoverTheme) < 0) {
        c.popoverTheme = "auto";
      }
      if (["auto", "spring", "summer", "autumn", "winter", "nebula"].indexOf(c.sliderTheme) < 0) {
        c.sliderTheme = "auto";
      }
      if (c.ctxBarMode !== "slider" && c.ctxBarMode !== "wallpaper") {
        c.ctxBarMode = "slider";
      }
      if (["aurora", "wallpaper", "minimal"].indexOf(c.badgeStyle) < 0) {
        c.badgeStyle = "aurora";
      }
      if (c.sidebarGlowStyle !== "off" && c.sidebarGlowStyle !== "wallpaper" && c.sidebarGlowStyle !== "classic") {
        c.sidebarGlowStyle = "off";
      }
      c.sidebarGlowOpacity = clampNum(c.sidebarGlowOpacity, 10, 60, 28);
      c.windowOpacity = clampNum(c.windowOpacity, 50, 100, 100);
      c.windowAlwaysOnTop = Boolean(c.windowAlwaysOnTop);
      c.windowBlurDim = Boolean(c.windowBlurDim);
      c.autoThemeWallpaper = Boolean(c.autoThemeWallpaper);
      function normThemeWp(v) {
        if (!v || typeof v !== "object") return null;
        var m = v.mode === "image" ? "image" : (v.mode === "preset" ? "preset" : (v.mode === "stock" ? "stock" : null));
        if (!m) return null;
        return {
          mode: m,
          presetId: typeof v.presetId === "string" ? v.presetId : "aurora",
          imageFile: typeof v.imageFile === "string" ? v.imageFile : "",
          imageName: typeof v.imageName === "string" ? v.imageName : ""
        };
      }
      c.darkWallpaper = normThemeWp(raw && raw.darkWallpaper);
      c.lightWallpaper = normThemeWp(raw && raw.lightWallpaper);
      var fi = {};
      if (raw && raw.folderIcons && typeof raw.folderIcons === "object" && !Array.isArray(raw.folderIcons)) {
        Object.keys(raw.folderIcons).forEach(function (k) {
          var v = raw.folderIcons[k];
          if (v && typeof v === "object") {
            fi[String(k)] = {
              color: typeof v.color === "string" ? v.color : "auto",
              emoji: typeof v.emoji === "string" ? v.emoji : ""
            };
          }
        });
      }
      c.folderIcons = fi;
      return c;
    }

    function getPreset(id) {
      return PRESETS.find(function (p) { return p.id === id; }) || PRESETS[0];
    }

    function activeDisplayName() {
      var cfg = state.config;
      var dark = isDarkMode();
      if (cfg.mode === "image" && (cfg.imageName || cfg.imageFile)) {
        var nm = cfg.imageName || cfg.imageFile;
        return nm.length > 10 ? nm.slice(0, 9) + "…" : nm;
      }
      if (cfg.mode === "preset") {
        var p = getPreset(cfg.presetId);
        return dark && p.nameDark ? p.nameDark : p.name;
      }
      return "壁纸";
    }

    function isActiveWallpaper() {
      var cfg = state.config;
      if (cfg.mode === "stock") return false;
      if (cfg.mode === "preset" && cfg.presetId === "stock") return false;
      if (cfg.mode === "image" && !state.activeDataUrl) return false;
      return true;
    }

    function isAnimatedGif(dataUrl) {
      return typeof dataUrl === "string" && dataUrl.slice(0, 22).toLowerCase().indexOf("data:image/gif") === 0;
    }

    // ── 核心 CSS（零实时 backdrop-filter / 零实时全屏 filter，满帧 120fps） ────────
    function buildStaticCss() {
      return [
        /* 壁纸层：固定在 body 最底层，零事件拦截，独立合成层 */
        "#" + BACKDROP_ID + " {",
        "  position: fixed;",
        "  inset: 0;",
        "  z-index: -1;",
        "  pointer-events: none;",
        "  overflow: hidden;",
        "  contain: strict;",
        "  display: none;",
        "  transform: translateZ(0);",
        "}",
        "html[data-agy-wallpaper-active='true'] #" + BACKDROP_ID + " {",
        "  display: block;",
        "}",
        "#agy-wallpaper-canvas {",
        "  position: absolute;",
        "  inset: 0;",
        "  width: 100%;",
        "  height: 100%;",
        "  display: block;",
        "  pointer-events: none;",
        "}",
        "#agy-wallpaper-gif {",
        "  position: absolute;",
        "  inset: -24px;",
        "  background-repeat: no-repeat;",
        "  background-position: center center;",
        "  background-size: cover;",
        "  display: none;",
        "  pointer-events: none;",
        "}",
        "#agy-wallpaper-scrim {",
        "  position: absolute;",
        "  inset: 0;",
        "  pointer-events: none;",
        "  will-change: opacity;",
        "}",
        /* ── 开机 Apple 丝绸渐变 hello / 自定义文字动画 ── */
        "#agy-launch-splash {",
        "  position: fixed;",
        "  inset: 0;",
        "  z-index: 2147483646;",
        "  display: flex;",
        "  flex-direction: column;",
        "  align-items: center;",
        "  justify-content: center;",
        "  background: #2b0078;",
        "  overflow: hidden;",
        "  user-select: none;",
        "  cursor: pointer;",
        "  -webkit-app-region: no-drag !important;",
        "  app-region: no-drag !important;",
        "  transition: opacity 0.38s cubic-bezier(0.22, 1, 0.36, 1), transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);",
        "  will-change: opacity, transform;",
        "}",
        "#agy-launch-splash.is-leaving {",
        "  opacity: 0;",
        "  transform: scale(1.045);",
        "  pointer-events: none;",
        "}",
        "#agy-splash-canvas {",
        "  position: absolute;",
        "  inset: -8%;",
        "  width: 116%;",
        "  height: 116%;",
        "  pointer-events: none;",
        "  will-change: transform;",
        "  animation: agySilkDrift 5s ease-in-out infinite alternate;",
        "}",
        "@keyframes agySilkDrift {",
        "  from { transform: translate3d(-1.8%, -1.2%, 0) scale(1.02); }",
        "  to { transform: translate3d(1.8%, 1.2%, 0) scale(1.06); }",
        "}",
        ".agy-tahoe-wrap {",
        "  position: relative;",
        "  z-index: 2;",
        "  display: flex;",
        "  flex-direction: column;",
        "  align-items: center;",
        "  gap: 18px;",
        "  max-width: 86vw;",
        "  pointer-events: none;",
        "}",
        ".agy-tahoe-svg {",
        "  width: min(500px, 76vw);",
        "  height: auto;",
        "  overflow: visible;",
        "  filter: drop-shadow(0 8px 28px rgba(0, 0, 0, 0.24));",
        "}",
        ".agy-tahoe-white {",
        "  fill: none;",
        "  stroke: #ffffff;",
        "  stroke-width: 13;",
        "  stroke-linecap: round;",
        "  stroke-linejoin: round;",
        "  stroke-dasharray: 1850;",
        "  stroke-dashoffset: 1850;",
        "  animation: agyTahoeWrite 0.88s cubic-bezier(0.32, 0.04, 0.22, 1) 0.04s forwards;",
        "}",
        ".agy-splash-custom-text {",
        "  font-family: 'Segoe Script', 'Snell Roundhand', 'Apple Chancery', 'SF Pro Display', 'PingFang SC', 'Microsoft YaHei', sans-serif;",
        "  font-size: clamp(46px, 7.6vw, 96px);",
        "  font-weight: 600;",
        "  line-height: 1.2;",
        "  letter-spacing: 0.03em;",
        "  color: #ffffff;",
        "  text-align: center;",
        "  padding: 6px 20px;",
        "  text-shadow: 0 8px 30px rgba(0, 0, 0, 0.24), 0 0 22px rgba(255, 255, 255, 0.35);",
        "  clip-path: inset(0 100% 0 0);",
        "  opacity: 0.25;",
        "  transform: scale(0.95);",
        "  animation: agyCustomWrite 0.82s cubic-bezier(0.22, 1, 0.36, 1) 0.05s forwards;",
        "}",
        ".agy-tahoe-sub {",
        "  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif;",
        "  font-size: 11.5px;",
        "  font-weight: 500;",
        "  letter-spacing: 0.26em;",
        "  padding: 5px 16px 5px 19px;",
        "  border-radius: 999px;",
        "  color: rgba(255, 255, 255, 0.90);",
        "  background: rgba(255, 255, 255, 0.12);",
        "  border: 1px solid rgba(255, 255, 255, 0.26);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 8px 24px rgba(0, 0, 0, 0.18);",
        "  opacity: 0;",
        "  transform: translate3d(0, 10px, 0) scale(0.96);",
        "  animation: agySplashTitleIn 0.38s cubic-bezier(0.16, 1, 0.3, 1) 0.52s forwards;",
        "}",
        ".agy-splash-skip {",
        "  position: absolute;",
        "  bottom: 24px;",
        "  font-size: 11px;",
        "  letter-spacing: 0.08em;",
        "  color: rgba(255, 255, 255, 0.46);",
        "  pointer-events: none;",
        "}",
        ".agy-splash-swatches {",
        "  display: flex;",
        "  align-items: center;",
        "  gap: 6px;",
        "  margin-top: 2px;",
        "}",
        ".agy-splash-swatch {",
        "  width: 24px;",
        "  height: 24px;",
        "  border-radius: 999px;",
        "  border: 1.5px solid rgba(255, 255, 255, 0.35);",
        "  cursor: pointer;",
        "  padding: 0;",
        "  display: inline-flex;",
        "  align-items: center;",
        "  justify-content: center;",
        "  font-size: 11px;",
        "  color: #fff;",
        "  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);",
        "  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;",
        "}",
        ".agy-splash-swatch:hover { transform: scale(1.14); }",
        ".agy-splash-swatch.is-active {",
        "  border-color: #ffffff;",
        "  transform: scale(1.16);",
        "  box-shadow: 0 0 0 2.5px rgba(255, 255, 255, 0.48), 0 4px 10px rgba(0, 0, 0, 0.32);",
        "}",
        ".agy-splash-text-input {",
        "  width: 100%;",
        "  height: 30px;",
        "  margin-top: 5px;",
        "  padding: 0 10px;",
        "  border-radius: 9px;",
        "  border: 1px solid rgba(255, 255, 255, 0.18);",
        "  background: rgba(255, 255, 255, 0.07);",
        "  color: inherit;",
        "  font-size: 12px;",
        "  font-family: inherit;",
        "  outline: none;",
        "  user-select: text !important;",
        "  -webkit-app-region: no-drag !important;",
        "  transition: border-color 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;",
        "}",
        ".agy-splash-text-input::placeholder { color: rgba(255, 255, 255, 0.42); }",
        ".agy-splash-text-input:focus {",
        "  border-color: var(--agy-wp-accent, rgba(56, 189, 248, 0.88));",
        "  background: rgba(255, 255, 255, 0.11);",
        "  box-shadow: 0 0 0 2px color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 42%, transparent);",
        "}",
        "@keyframes agyTahoeWrite {",
        "  to { stroke-dashoffset: 0; }",
        "}",
        "@keyframes agyCustomWrite {",
        "  0% { clip-path: inset(0 100% 0 0); opacity: 0.25; transform: scale(0.95); }",
        "  100% { clip-path: inset(0 0% 0 0); opacity: 1; transform: scale(1); }",
        "}",
        "@keyframes agySplashTitleIn {",
        "  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }",
        "}",
        "@keyframes agyRootReveal {",
        "  from { transform: scale(0.985); }",
        "  to { transform: scale(1); }",
        "}",
        "html.agy-splash-reveal #root {",
        "  animation: agyRootReveal 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards;",
        "}",
        ".agy-wp-plate {",
        "  position: absolute;",
        "  top: 0;",
        "  left: 0;",
        "  pointer-events: none;",
        "  will-change: opacity;",
        "}",

        /* 仅在开启壁纸/预设时，将最外层布局壳置透（绝不碰 :root 变量与弹窗 Portal） */
        "html[data-agy-wallpaper-active='true'] body {",
        "  background-color: transparent !important;",
        "  position: relative;",
        "  z-index: 0;",
        "}",
        "html[data-agy-wallpaper-active='true'] #root,",
        "html[data-agy-wallpaper-active='true'] .agy-shell,",
        "html[data-agy-wallpaper-active='true'] .agy-inset-shell,",
        "html[data-agy-wallpaper-active='true'] .agy-sheet {",
        "  background-color: transparent !important;",
        "  --shell-canvas: transparent !important;",
        "}",

        /* 顶栏无界通透（去掉生硬横线，壁纸从窗口最顶部完整流淌到底部） */
        "html[data-agy-wallpaper-active='true'] [data-testid='title-menu-bar'] {",
        "  background-color: transparent !important;",
        "  border-bottom: none !important;",
        "}",
        /* macOS Tahoe 悬浮独立液态玻璃侧边栏（四周呼吸边距 + 18px 圆角 + 壁纸主色微染，彻底融入壁纸） */
        "html[data-agy-wallpaper-active='true'] [role='navigation'].bg-sidebar {",
        "  position: relative !important;",
        "  isolation: isolate !important;",
        "  margin: 8px 4px 8px 8px !important;",
        "  height: calc(100% - 16px) !important;",
        "  width: calc(100% - 12px) !important;",
        "  border-radius: 18px !important;",
        "  background: linear-gradient(165deg, color-mix(in srgb, var(--agy-wp-accent) 16%, rgba(12, 22, 38, 0.24)) 0%, color-mix(in srgb, var(--agy-wp-accent) 8%, rgba(8, 14, 28, 0.34)) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.16) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 -1px 0 rgba(255, 255, 255, 0.06), 0 14px 40px rgba(0, 0, 0, 0.28) !important;",
        "  overflow: hidden !important;",
        "}",
        /* ── 侧边栏 / 壁纸工坊 / 设置面板 120fps 纯无边框柔光光晕（零矩形边界、零布局/零重绘纯 GPU 合成） ── */
        "[role='navigation'].bg-sidebar {",
        "  position: relative !important;",
        "}",
        "#" + PANEL_ID + " {",
        "  isolation: isolate;",
        "}",
        "#" + PANEL_ID + " > :not(.agy-glow-clip):not(.agy-ambient-glow-orb) {",
        "  position: relative;",
        "  z-index: 1;",
        "}",
        "[role='dialog'].agy-glow-host,",
        "[role='menu'].agy-glow-host,",
        "[role='listbox']:not(#typeahead-menu).agy-glow-host,",
        ".surface-popover.agy-glow-host,",
        "[data-base-ui-portal] .bg-popover.agy-glow-host {",
        "  isolation: isolate;",
        "}",
        ".agy-glow-clip {",
        "  position: absolute;",
        "  inset: 0;",
        "  border-radius: inherit;",
        "  overflow: hidden;",
        "  pointer-events: none !important;",
        "  z-index: 0;",
        "}",
        ".agy-ambient-glow-orb {",
        "  position: absolute;",
        "  left: 0;",
        "  top: 0;",
        "  width: 260px;",
        "  height: 260px;",
        "  border-radius: 50%;",
        "  pointer-events: none !important;",
        "  z-index: 0;",
        "  opacity: 0;",
        "  will-change: transform, opacity;",
        "  contain: strict;",
        "  background: radial-gradient(circle, color-mix(in srgb, var(--agy-wp-accent, #7dd3fc) 52%, #ffffff) 0%, color-mix(in srgb, var(--agy-wp-accent, #7dd3fc) 44%, transparent) 30%, color-mix(in srgb, var(--agy-wp-accent, #7dd3fc) 16%, transparent) 54%, transparent 74%);",
        "  transition: opacity 180ms ease;",
        "}",
        ".agy-ambient-glow-orb.is-on {",
        "  opacity: var(--agy-glow-alpha, 0.28);",
        "}",
        "#" + PANEL_ID + " .agy-ambient-glow-orb.is-on,",
        "[role='dialog'] .agy-ambient-glow-orb.is-on {",
        "  opacity: var(--agy-glow-alpha, 0.28);",
        "}",
        "html[data-agy-sidebar-glow='classic'] .agy-ambient-glow-orb {",
        "  background: radial-gradient(circle, rgba(255, 255, 255, 0.94) 0%, rgba(255, 255, 255, 0.40) 30%, rgba(255, 255, 255, 0.12) 54%, transparent 74%);",
        "}",
        "html[data-agy-sidebar-glow='classic'] .agy-ambient-glow-orb.is-on {",
        "  opacity: calc(var(--agy-glow-alpha, 0.28) * 0.82);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-ambient-glow-orb {",
        "  background: radial-gradient(circle, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 46%, #ffffff) 0%, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 22%, transparent) 38%, transparent 74%);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-ambient-glow-orb.is-on {",
        "  opacity: min(0.85, calc(var(--agy-glow-alpha, 0.28) * 1.55));",
        "}",
        "html[data-agy-sidebar-glow='classic'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-ambient-glow-orb {",
        "  background: radial-gradient(circle, rgba(255, 255, 255, 0.98) 0%, rgba(255, 255, 255, 0.44) 38%, transparent 74%);",
        "}",
        "html[data-agy-sidebar-glow='classic'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-ambient-glow-orb.is-on {",
        "  opacity: min(0.92, calc(var(--agy-glow-alpha, 0.28) * 1.9));",
        "}",
        "html[data-agy-sidebar-glow='off'] .agy-ambient-glow-orb,",
        "html[data-agy-sidebar-dragging='true'] [role='navigation'].bg-sidebar .agy-ambient-glow-orb {",
        "  opacity: 0 !important;",
        "  display: none !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='navigation'].bg-sidebar {",
        "  background: linear-gradient(165deg, rgba(255, 255, 255, 0.36) 0%, color-mix(in srgb, var(--agy-wp-accent) 6%, rgba(255, 255, 255, 0.48)) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.86) !important;",
        "  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.98), inset 0 -1px 0 rgba(255, 255, 255, 0.40), 0 14px 38px rgba(15, 23, 42, 0.11) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [role='navigation'].bg-sidebar .bg-sidebar {",
        "  background-color: transparent !important;",
        "}",
        /* 二级项目文件夹：开启柔光光晕时无边框通透提亮；关闭光晕时恢复经典液态玻璃悬停胶囊 */
        "html[data-agy-wallpaper-active='true'] [role='navigation'].bg-sidebar [data-testid='project-header'] {",
        "  margin: 2px 0 !important;",
        "  border-radius: 10px !important;",
        "  background-color: transparent !important;",
        "  background-image: none !important;",
        "  border: 1px solid transparent !important;",
        "  box-shadow: none !important;",
        "  color: rgba(255, 255, 255, 0.88) !important;",
        "  transition: background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, color 0.14s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true']:not([data-agy-sidebar-glow='off']) [role='navigation'].bg-sidebar [data-testid='project-header']:hover {",
        "  background-color: transparent !important;",
        "  background-image: none !important;",
        "  border-color: transparent !important;",
        "  box-shadow: none !important;",
        "  color: #ffffff !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-sidebar-glow='off']:not([data-agy-sidebar-dragging='true']) [role='navigation'].bg-sidebar [data-testid='project-header']:hover {",
        "  background-color: rgba(255, 255, 255, 0.07) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.06) 50%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.24) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.48), 0 4px 14px rgba(0, 0, 0, 0.22) !important;",
        "  color: #ffffff !important;",
        "}",
        /* ── 侧边栏项目丝滑拖拽排序（对齐 Windows 11 开始菜单：零延迟 1:1 自由 2D 跟手 + Fluent 顺滑让位 + 松手回弹归位） ── */
        "html[data-agy-sidebar-dragging='true'] [role='navigation'].bg-sidebar [data-testid='project-header'] {",
        "  transition: background-color 0.14s ease, border-color 0.14s ease !important;",
        "}",
        /* 隐藏原生仅限竖向且用 top 重排的卡顿浮层，避免与 120fps GPU 浮卡重影 */
        "html[data-agy-sidebar-dragging='true'] .surface-opaque.pointer-events-none:has([data-testid='project-header']) {",
        "  opacity: 0 !important;",
        "  visibility: hidden !important;",
        "}",
        /* 隐藏原生虚线占位框，像 Win11 开始菜单一样留出干净的空位 */
        "html[data-agy-sidebar-dragging='true'] [data-testid='conversation-list-sidebar'] .border-dashed {",
        "  opacity: 0 !important;",
        "}",
        /* 给周围让位的虚拟列表行套上 Win11 Fluent 丝滑缓动曲线（不拖慢占位槽本身） */
        "html[data-agy-sidebar-dragging='true'] [data-testid='conversation-list-sidebar'] > div > div:not(:has(.border-dashed)) {",
        "  transition: transform 300ms cubic-bezier(0.2, 0.9, 0.2, 1) !important;",
        "  will-change: transform;",
        "}",
        ".agy-drag-landing-hidden {",
        "  opacity: 0 !important;",
        "  transition: none !important;",
        "}",
        "#agy-drag-ghost {",
        "  position: fixed;",
        "  left: 0;",
        "  top: 0;",
        "  z-index: 2147483642;",
        "  pointer-events: none !important;",
        "  user-select: none !important;",
        "  margin: 0 !important;",
        "  border-radius: 12px !important;",
        "  background: linear-gradient(155deg, color-mix(in srgb, var(--agy-wp-accent, #5ea8ff) 24%, rgba(30, 44, 68, 0.84)) 0%, color-mix(in srgb, var(--agy-wp-accent, #5ea8ff) 12%, rgba(16, 26, 44, 0.92)) 100%) !important;",
        "  border: 1px solid color-mix(in srgb, var(--agy-wp-accent, #5ea8ff) 48%, rgba(255, 255, 255, 0.40)) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.56), inset 0 -1px 0 rgba(255, 255, 255, 0.10), 0 20px 44px rgba(0, 0, 0, 0.42), 0 6px 16px rgba(0, 0, 0, 0.24), 0 0 24px var(--agy-wp-accent-glow, rgba(94, 168, 255, 0.26)) !important;",
        "  backdrop-filter: blur(18px) saturate(165%);",
        "  -webkit-backdrop-filter: blur(18px) saturate(165%);",
        "  color: #ffffff !important;",
        "  will-change: transform;",
        "  transform-origin: center center;",
        "  overflow: hidden;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) #agy-drag-ghost {",
        "  background: linear-gradient(155deg, rgba(255, 255, 255, 0.94) 0%, color-mix(in srgb, var(--agy-wp-accent, #2563eb) 10%, rgba(244, 248, 255, 0.90)) 100%) !important;",
        "  border-color: color-mix(in srgb, var(--agy-wp-accent, #2563eb) 38%, rgba(255, 255, 255, 0.96)) !important;",
        "  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.98), 0 18px 38px rgba(15, 23, 42, 0.20), 0 4px 12px rgba(15, 23, 42, 0.10) !important;",
        "  color: rgba(15, 23, 42, 0.94) !important;",
        "}",
        "#agy-drag-ghost.is-settling {",
        "  transition: transform 230ms cubic-bezier(0.2, 0.9, 0.2, 1), box-shadow 230ms ease !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 4px 12px rgba(0, 0, 0, 0.16) !important;",
        "}",
        /* 三级对话行：未选中清爽无框，悬停/当前选中亮起 iOS 26 液态玻璃胶囊 + 左侧光条 */
        "html[data-agy-wallpaper-active='true'] [data-testid^='conversation-row-'],",
        "html[data-agy-wallpaper-active='true'] .agy-sidebar-row {",
        "  margin: 2px 0 !important;",
        "  border-radius: 11px !important;",
        "  background-color: transparent !important;",
        "  background-image: none !important;",
        "  border: 1px solid transparent !important;",
        "  box-shadow: none !important;",
        "  color: rgba(255, 255, 255, 0.84) !important;",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, color 0.16s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] :is([data-testid^='conversation-row-'], .agy-sidebar-row) .text-secondary-foreground {",
        "  color: rgba(255, 255, 255, 0.86) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] :is([data-testid^='conversation-row-'][data-selected='true'], .agy-sidebar-row[data-selected='true'], [data-testid^='conversation-row-']:hover, .agy-sidebar-row:hover) .text-secondary-foreground {",
        "  color: #ffffff !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) :is([data-testid^='conversation-row-'], .agy-sidebar-row) .text-secondary-foreground {",
        "  color: rgba(15, 23, 42, 0.88) !important;",
        "}",
        "html[data-agy-wallpaper-active='true']:not([data-agy-sidebar-glow='off']) [data-testid^='conversation-row-']:not([data-selected='true']):hover,",
        "html[data-agy-wallpaper-active='true']:not([data-agy-sidebar-glow='off']) .agy-sidebar-row:not([data-selected='true']):hover {",
        "  background-color: transparent !important;",
        "  background-image: none !important;",
        "  border-color: transparent !important;",
        "  box-shadow: none !important;",
        "  color: #ffffff !important;",
        "  border-radius: 10px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-sidebar-glow='off'] [data-testid^='conversation-row-']:not([data-selected='true']):hover,",
        "html[data-agy-wallpaper-active='true'][data-agy-sidebar-glow='off'] .agy-sidebar-row:not([data-selected='true']):hover {",
        "  background-color: rgba(255, 255, 255, 0.07) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.06) 50%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.24) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.48), 0 4px 14px rgba(0, 0, 0, 0.22) !important;",
        "  color: #ffffff !important;",
        "  border-radius: 11px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid^='conversation-row-'][data-selected='true'],",
        "html[data-agy-wallpaper-active='true'] .agy-sidebar-row[data-selected='true'] {",
        "  background-color: var(--agy-wp-row-active) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.08) 52%, rgba(255, 255, 255, 0.025) 100%) !important;",
        "  border-color: var(--agy-wp-accent-border) !important;",
        "  border-radius: 11px !important;",
        "  box-shadow: inset 3px 0 0 var(--agy-wp-accent), inset 0 1px 0 rgba(255, 255, 255, 0.56), inset 0 0 0 1px var(--agy-wp-accent-border), 0 6px 18px rgba(0, 0, 0, 0.28), 0 0 16px var(--agy-wp-accent-glow) !important;",
        "  color: #ffffff !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] :is([data-testid^='conversation-row-'], [data-testid='conversation-row-history']) :is(.agy-row-actions, [class*='top-0 bottom-0'])::before {",
        "  background: none !important;",
        "  background-image: none !important;",
        "  box-shadow: none !important;",
        "}",

        /* ── Apple iOS 26 Liquid Glass 液态玻璃按钮体系（纯 CSS 菲涅耳高光 + 零 backdrop-filter，满帧 120fps） ── */
        "html[data-agy-wallpaper-active='true'] [data-testid='new-conversation-button'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='automations-button'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='plugins-button'] {",
        "  position: relative !important;",
        "  border-radius: 11px !important;",
        "  background-color: rgba(255, 255, 255, 0.045) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.17) 0%, rgba(255, 255, 255, 0.055) 48%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.16) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.40), inset 0 -1px 0 rgba(255, 255, 255, 0.07), 0 4px 12px rgba(0, 0, 0, 0.22) !important;",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease !important;",
        "}",
        /* 左下角设置按钮：平时无框纯净，悬停浮现液态玻璃 */
        "html[data-agy-wallpaper-active='true'] [data-testid='settings-button'] {",
        "  position: relative !important;",
        "  border-radius: 11px !important;",
        "  background-color: transparent !important;",
        "  background-image: none !important;",
        "  border: 1px solid transparent !important;",
        "  box-shadow: none !important;",
        "  outline: none !important;",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='new-conversation-button'] {",
        "  background-color: var(--agy-wp-row-hover) !important;",
        "  border-color: var(--agy-wp-accent-border) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.46), inset 0 -1px 0 rgba(255, 255, 255, 0.08), 0 5px 16px rgba(0, 0, 0, 0.26) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='new-conversation-button']:hover,",
        "html[data-agy-wallpaper-active='true'] [data-testid='automations-button']:hover,",
        "html[data-agy-wallpaper-active='true'] [data-testid='plugins-button']:hover,",
        "html[data-agy-wallpaper-active='true'] [data-testid='settings-button']:hover {",
        "  background-color: var(--agy-wp-row-active) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.25) 0%, rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.03) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.34) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.60), inset 0 -1px 0 rgba(255, 255, 255, 0.12), 0 6px 18px rgba(0, 0, 0, 0.30), 0 0 14px var(--agy-wp-accent-glow) !important;",
        "  transform: translate3d(0, -0.5px, 0) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='new-conversation-button']:active,",
        "html[data-agy-wallpaper-active='true'] [data-testid='automations-button']:active,",
        "html[data-agy-wallpaper-active='true'] [data-testid='plugins-button']:active,",
        "html[data-agy-wallpaper-active='true'] [data-testid='settings-button']:active {",
        "  transform: scale(0.975) !important;",
        "}",
        /* 顶栏与输入框液态玻璃胶囊（壁纸按钮、打开 IDE、模型选择、极速模式、隐藏 snow） */
        "html[data-agy-wallpaper-active='true'] #agy-wallpaper-btn,",
        "html[data-agy-wallpaper-active='true'] [data-testid='open-editor-empty'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='holiday-frost-dismiss-button'] {",
        "  border-radius: 999px !important;",
        "  background-color: rgba(255, 255, 255, 0.06) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.20) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.48), inset 0 -1px 0 rgba(255, 255, 255, 0.08), 0 4px 12px rgba(0, 0, 0, 0.24) !important;",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] #agy-wallpaper-btn:hover,",
        "html[data-agy-wallpaper-active='true'] [data-testid='open-editor-empty']:hover,",
        "html[data-agy-wallpaper-active='true'] [data-testid='holiday-frost-dismiss-button']:hover {",
        "  background-color: var(--agy-wp-row-active) !important;",
        "  border-color: rgba(255, 255, 255, 0.38) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 6px 16px rgba(0, 0, 0, 0.30), 0 0 12px var(--agy-wp-accent-glow) !important;",
        "  transform: translate3d(0, -0.5px, 0) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-trigger'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='permissions-selector-trigger'] {",
        "  border-radius: 999px !important;",
        "  background-color: rgba(255, 255, 255, 0.10) !important;",
        "  background-image: none !important;",
        "  border: none !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22) !important;",
        "  transition: transform 0.15s ease, background-color 0.16s ease, box-shadow 0.16s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-trigger']:hover,",
        "html[data-agy-wallpaper-active='true'] [data-testid='permissions-selector-trigger']:hover {",
        "  background-color: rgba(255, 255, 255, 0.17) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.36), 0 4px 12px rgba(0, 0, 0, 0.16) !important;",
        "}",
        /* 左下角 + 附件按钮 & 右侧 🎙 语音按钮：升级为与模型胶囊 1:1 对称的 28px VisionOS 圆形液态玻璃胶囊 */
        "html[data-agy-wallpaper-active='true'] [data-testid='add-context-button'],",
        "html[data-agy-wallpaper-active='true'] .agy-composer-footer .shrink-0 button.w-7.h-7:not([data-testid]) {",
        "  display: inline-flex !important;",
        "  align-items: center !important;",
        "  justify-content: center !important;",
        "  width: 28px !important;",
        "  height: 28px !important;",
        "  border-radius: 999px !important;",
        "  background-color: rgba(255, 255, 255, 0.10) !important;",
        "  background-image: none !important;",
        "  border: none !important;",
        "  color: rgba(255, 255, 255, 0.90) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22) !important;",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.16s ease, box-shadow 0.16s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='add-context-button'] {",
        "  margin-right: 6px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='add-context-button'] svg {",
        "  transform: scale(1.12);",
        "  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='add-context-button']:hover svg {",
        "  transform: scale(1.16) rotate(90deg);",
        "}",
        "html[data-agy-wallpaper-active='true'] .agy-composer-footer {",
        "  position: relative !important;",
        "  padding-top: 6px !important;",
        "  margin-top: 2px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] .agy-composer-footer::before {",
        "  content: '';",
        "  position: absolute;",
        "  top: 0; left: 10px; right: 10px; height: 1px;",
        "  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.13) 22%, rgba(255, 255, 255, 0.13) 78%, transparent 100%);",
        "  pointer-events: none;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-composer-footer::before {",
        "  background: linear-gradient(90deg, transparent 0%, rgba(15, 23, 42, 0.08) 22%, rgba(15, 23, 42, 0.08) 78%, transparent 100%);",
        "}",
        "html[data-agy-wallpaper-active='true'] .agy-composer-footer .shrink-0 {",
        "  gap: 5px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] .agy-composer-footer .shrink-0 button.w-7.h-7:not([data-testid]) {",
        "  margin-left: 0 !important;",
        "  margin-right: 0 !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='add-context-button']:hover,",
        "html[data-agy-wallpaper-active='true'] .agy-composer-footer .shrink-0 button.w-7.h-7:not([data-testid]):hover {",
        "  background-color: rgba(255, 255, 255, 0.18) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.38), 0 4px 12px rgba(0, 0, 0, 0.16) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='add-context-button'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-composer-footer .shrink-0 button.w-7.h-7:not([data-testid]) {",
        "  background-color: rgba(15, 23, 42, 0.06) !important;",
        "  color: rgba(15, 23, 42, 0.84) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85) !important;",
        "}",
        /* 官方上下文/额度小圆圈 → 1:1 缩小版「推理等级滑条」流光进度条（联动四季配色，原版与壁纸模式均生效） */
        "[data-testid='context-usage-indicator'] {",
        "  position: relative !important;",
        "  width: 116px !important;",
        "  min-width: 116px !important;",
        "  height: 26px !important;",
        "  padding: 0 !important;",
        "  border-radius: 999px !important;",
        "  background-color: rgba(255, 255, 255, 0.08) !important;",
        "  background-image: none !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.16) !important;",
        "  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.36) !important;",
        "  overflow: visible !important;",
        "  transition: transform 0.15s ease, border-color 0.16s ease, box-shadow 0.16s ease !important;",
        "}",
        "[data-testid='context-usage-indicator']:hover {",
        "  border-color: rgba(255, 255, 255, 0.30) !important;",
        "  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.36), 0 0 12px var(--agy-wp-accent-glow, rgba(96, 165, 250, 0.32)) !important;",
        "}",
        "[data-testid='context-usage-indicator']::before {",
        "  content: '' !important;",
        "  position: absolute !important;",
        "  inset: 0 !important;",
        "  border-radius: 999px !important;",
        "  pointer-events: none !important;",
        "  clip-path: inset(0 calc(100% - var(--agy-ctx-pct, 0%)) 0 0 round 999px) !important;",
        "  background-image:",
        "    radial-gradient(circle 1.6px at 11px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(56,189,248,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 24px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(56,189,248,0.8) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 38px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(56,189,248,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 54px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(56,189,248,0.8) 85%, transparent 100%),",
        "    radial-gradient(circle 1.6px at 70px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(56,189,248,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.3px at 86px 15px, #fff 0%, rgba(255,255,255,0.85) 55%, rgba(56,189,248,0.8) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 100px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(56,189,248,0.85) 85%, transparent 100%),",
        "    linear-gradient(90deg, #3b82f6 0%, #60a5fa 45%, #bae6fd 85%, #e0f2fe 100%) !important;",
        "  box-shadow: 0 0 10px rgba(96, 165, 250, 0.50) !important;",
        "  transition: clip-path 0.28s cubic-bezier(0.22, 1, 0.36, 1) !important;",
        "}",
        "html[data-agy-slider-theme='spring'] [data-testid='context-usage-indicator']::before {",
        "  background-image:",
        "    radial-gradient(circle 1.6px at 11px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(101,163,13,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 24px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(101,163,13,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 38px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(101,163,13,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 54px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(101,163,13,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.6px at 70px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(101,163,13,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.3px at 86px 15px, #fff 0%, rgba(255,255,255,0.85) 55%, rgba(101,163,13,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 100px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(101,163,13,0.9) 85%, transparent 100%),",
        "    linear-gradient(90deg, #65a30d 0%, #84cc16 42%, #bef264 78%, #ecfccb 100%) !important;",
        "}",
        "html[data-agy-slider-theme='summer'] [data-testid='context-usage-indicator']::before {",
        "  background-image:",
        "    radial-gradient(circle 1.6px at 11px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(14,165,233,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 24px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(14,165,233,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 38px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(14,165,233,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 54px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(14,165,233,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.6px at 70px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(14,165,233,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.3px at 86px 15px, #fff 0%, rgba(255,255,255,0.85) 55%, rgba(14,165,233,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 100px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(14,165,233,0.9) 85%, transparent 100%),",
        "    linear-gradient(90deg, #0284c7 0%, #06b6d4 44%, #38bdf8 78%, #a5f3fc 100%) !important;",
        "}",
        "html[data-agy-slider-theme='autumn'] [data-testid='context-usage-indicator']::before {",
        "  background-image:",
        "    radial-gradient(circle 1.6px at 11px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(234,88,12,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 24px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(234,88,12,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 38px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(234,88,12,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 54px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(234,88,12,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.6px at 70px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(234,88,12,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.3px at 86px 15px, #fff 0%, rgba(255,255,255,0.85) 55%, rgba(234,88,12,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 100px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(234,88,12,0.9) 85%, transparent 100%),",
        "    linear-gradient(90deg, #c2410c 0%, #f97316 42%, #fbbf24 76%, #fef08a 100%) !important;",
        "}",
        "html[data-agy-slider-theme='nebula'] [data-testid='context-usage-indicator']::before {",
        "  background-image:",
        "    radial-gradient(circle 1.6px at 11px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(139,92,246,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 24px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(139,92,246,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 38px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(139,92,246,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 54px 16px, #fff 0%, rgba(255,255,255,0.8) 55%, rgba(139,92,246,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.6px at 70px 7px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(139,92,246,0.9) 85%, transparent 100%),",
        "    radial-gradient(circle 1.3px at 86px 15px, #fff 0%, rgba(255,255,255,0.85) 55%, rgba(139,92,246,0.85) 85%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 100px 8px, #fff 0%, rgba(255,255,255,0.9) 55%, rgba(139,92,246,0.9) 85%, transparent 100%),",
        "    linear-gradient(90deg, #6d28d9 0%, #8b5cf6 52%, #c4b5fd 100%) !important;",
        "}",
        /* 上下文进度条可选「跟随壁纸主色」（高优先级覆盖四季滑条色，零冲突；原版无壁纸时自动回落四季色） */
        "html[data-agy-wallpaper-active='true'][data-agy-ctx-theme='wallpaper'] [data-testid='context-usage-indicator']::before {",
        "  background-image:",
        "    radial-gradient(circle 1.6px at 11px 7px, #fff 0%, rgba(255,255,255,0.92) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 24px 16px, #fff 0%, rgba(255,255,255,0.85) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 38px 8px, #fff 0%, rgba(255,255,255,0.92) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    radial-gradient(circle 1.2px at 54px 16px, #fff 0%, rgba(255,255,255,0.85) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    radial-gradient(circle 1.6px at 70px 7px, #fff 0%, rgba(255,255,255,0.92) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    radial-gradient(circle 1.3px at 86px 15px, #fff 0%, rgba(255,255,255,0.88) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    radial-gradient(circle 1.5px at 100px 8px, #fff 0%, rgba(255,255,255,0.92) 55%, var(--agy-wp-accent) 88%, transparent 100%),",
        "    var(--agy-wp-scroll-grad-h) !important;",
        "  box-shadow: 0 0 12px var(--agy-wp-accent-glow) !important;",
        "}",
        /* 把按钮自带 <svg> 直接样式化成纯白发光游标球，零 DOM 增删（用 margin 居中以免疫官方 -rotate-90 类） */
        "[data-testid='context-usage-indicator'] svg {",
        "  position: absolute !important;",
        "  top: 50% !important;",
        "  left: clamp(11px, var(--agy-ctx-pct, 0%), calc(100% - 11px)) !important;",
        "  margin-top: -10.5px !important;",
        "  margin-left: -10.5px !important;",
        "  transform: none !important;",
        "  width: 21px !important;",
        "  height: 21px !important;",
        "  border-radius: 50% !important;",
        "  background: #ffffff !important;",
        "  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.42), 0 0 8px rgba(255, 255, 255, 0.65) !important;",
        "  pointer-events: none !important;",
        "  z-index: 3 !important;",
        "  transition: left 0.28s cubic-bezier(0.22, 1, 0.36, 1) !important;",
        "}",
        "[data-testid='context-usage-indicator'] svg * {",
        "  opacity: 0 !important;",
        "}",
        "[data-testid='context-usage-indicator'][data-agy-ctx-pct]::after {",
        "  content: attr(data-agy-ctx-pct);",
        "  position: absolute !important;",
        "  top: 50% !important;",
        "  right: 9px !important;",
        "  left: auto !important;",
        "  transform: translateY(-50%) !important;",
        "  font-size: 11px;",
        "  font-weight: 600;",
        "  font-variant-numeric: tabular-nums;",
        "  line-height: 1;",
        "  color: rgba(255, 255, 255, 0.86);",
        "  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);",
        "  pointer-events: none;",
        "  z-index: 2;",
        "}",
        "[data-testid='context-usage-indicator'][data-agy-ctx-high='true']::after {",
        "  right: auto !important;",
        "  left: 9px !important;",
        "  color: #ffffff;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='context-usage-indicator'] {",
        "  background-color: rgba(15, 23, 42, 0.10) !important;",
        "  border-color: rgba(15, 23, 42, 0.16) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='context-usage-indicator'][data-agy-ctx-pct]::after {",
        "  color: rgba(15, 23, 42, 0.85);",
        "  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.65);",
        "}",
        /* 浅色模式液态玻璃适配 */
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) :is([data-testid='new-conversation-button'], [data-testid='automations-button'], [data-testid='plugins-button'], #agy-wallpaper-btn, [data-testid='open-editor-empty'], [data-testid='model-selector-trigger'], [data-testid='permissions-selector-trigger']) {",
        "  background-color: rgba(255, 255, 255, 0.42) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.32) 55%, rgba(255, 255, 255, 0.18) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.72) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 3px 10px rgba(15, 23, 42, 0.08) !important;",
        "}",

        /* ── 模型选择弹层与下拉菜单：偏黑星空液态玻璃（纯黑曜石星夜底 + 细腻星尘微光，绝不受暖色壁纸混色发棕） ── */
        "html[data-agy-wallpaper-active='true'] [role='menu'],",
        "html[data-agy-wallpaper-active='true'] [role='listbox']:not(#typeahead-menu),",
        "html[data-agy-wallpaper-active='true'] .surface-menu,",
        "html[data-agy-wallpaper-active='true'] .surface-popover,",
        "html[data-agy-wallpaper-active='true'] [data-base-ui-portal] .bg-popover,",
        "html[data-agy-wallpaper-active='true'] [data-base-ui-portal] .bg-card,",
        "html[data-agy-wallpaper-active='true'] [data-testid='overview-panel-host-header'].bg-card,",
        "html[data-agy-wallpaper-active='true'] [data-testid='overview-panel-overview-card'] {",
        "  background-color: var(--agy-pop-bg, rgba(7, 9, 17, 0.96)) !important;",
        "  background-image: radial-gradient(1.3px 1.3px at 14% 18%, rgba(255, 255, 255, 0.50) 50%, transparent 100%), radial-gradient(1px 1px at 84% 12%, var(--agy-pop-star1, rgba(196, 181, 253, 0.55)) 50%, transparent 100%), radial-gradient(1.2px 1.2px at 66% 34%, var(--agy-pop-star2, rgba(125, 211, 252, 0.44)) 50%, transparent 100%), radial-gradient(1px 1px at 26% 62%, rgba(255, 255, 255, 0.34) 50%, transparent 100%), radial-gradient(1.3px 1.3px at 90% 72%, rgba(255, 255, 255, 0.42) 50%, transparent 100%), radial-gradient(1px 1px at 42% 88%, var(--agy-pop-star1, rgba(165, 180, 252, 0.40)) 50%, transparent 100%), radial-gradient(95% 55% at 88% 4%, var(--agy-pop-nebula1, rgba(99, 102, 241, 0.16)) 0%, transparent 62%), radial-gradient(85% 50% at 10% 96%, var(--agy-pop-nebula2, rgba(56, 189, 248, 0.11)) 0%, transparent 60%), linear-gradient(160deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0.01) 50%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border: 1px solid var(--agy-pop-border, rgba(255, 255, 255, 0.16)) !important;",
        "  border-radius: 16px !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.32), inset 0 -1px 0 rgba(255, 255, 255, 0.05), 0 24px 60px rgba(0, 0, 0, 0.72), 0 0 24px var(--agy-pop-glow, rgba(99, 102, 241, 0.12)) !important;",
        "}",
        /* v2.39+ 右侧辅助面板（概览 / 浏览器 / 终端 / 新标签页）彻底透明化透出壁纸 + 轻盈壁纸主色玻璃 */
        "html[data-agy-wallpaper-active='true'] [data-testid='aux-pane-split'] {",
        "  background: color-mix(in srgb, var(--agy-wp-accent) 12%, rgba(10, 18, 34, 0.22)) !important;",
        "  border-color: var(--agy-wp-border) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='aux-pane-split'] {",
        "  background: transparent !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='aux-pane-split'] > *,",
        "html[data-agy-wallpaper-active='true'] [data-testid='aux-pane-split'] .border-border,",
        "html[data-agy-wallpaper-active='true'] [data-testid='aux-pane-split'] .group\\/pane,",
        "html[data-agy-wallpaper-active='true'] [data-testid='side-panel-new-tab-view'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='aux-pane-split'] :is(.bg-background, .bg-sidebar, .bg-card, .bg-secondary):not(button):not(input):not([role='menu']):not([role='listbox']):not([data-mention-menu]):not([data-testid='overview-panel-host-header']):not([data-testid='overview-panel-overview-card']) {",
        "  background-color: transparent !important;",
        "  border-color: var(--agy-wp-border) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='new-tab-search-input'] {",
        "  background-color: rgba(255, 255, 255, 0.05) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.03) 55%, rgba(255, 255, 255, 0.01) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.20) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.30), 0 4px 14px rgba(0, 0, 0, 0.22) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='new-tab-search-input']:focus {",
        "  border-color: var(--agy-wp-accent) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 0 16px var(--agy-wp-accent-glow) !important;",
        "}",
        /* 右侧新标签页列表项：丝滑液态玻璃微光 Hover 反馈（用 inset 描边避免 1px 抖动） */
        "html[data-agy-wallpaper-active='true'] [data-testid='side-panel-new-tab-view'] :is(button, [role='button'], [role='menuitem'], a) {",
        "  border-radius: 10px !important;",
        "  transition: background-color 0.16s ease, box-shadow 0.16s ease, transform 0.14s cubic-bezier(0.22, 1, 0.36, 1) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='side-panel-new-tab-view'] :is(button, [role='button'], [role='menuitem'], a):hover {",
        "  background-color: rgba(255, 255, 255, 0.07) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.05) 52%, rgba(255, 255, 255, 0.015) 100%) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.44), inset 0 0 0 1px rgba(255, 255, 255, 0.18), 0 4px 12px rgba(0, 0, 0, 0.22) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='menu'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='listbox']:not(#typeahead-menu),",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .surface-menu {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(255, 255, 255, 0.94)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.78) 55%, rgba(248, 250, 252, 0.72) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.90) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 16px 42px rgba(15, 23, 42, 0.16) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-panel'],",
        "html[data-agy-wallpaper-active='true'] [role='menu'] .bg-popover:not([role='menu']),",
        "html[data-agy-wallpaper-active='true'] [role='menu'] .bg-card:not([role='menu']),",
        "html[data-agy-wallpaper-active='true'] [role='menu'] .bg-background:not([role='menu']) {",
        "  background-color: transparent !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-panel'] [role='menuitem'],",
        "html[data-agy-wallpaper-active='true'] [role='menu'] [role='menuitem'] {",
        "  border-radius: 10px !important;",
        "  transition: background-color 0.14s ease, box-shadow 0.14s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-panel'] [data-ces-model-selected='true'],",
        "html[data-agy-wallpaper-active='true'] [role='menu'] [role='menuitem']:hover,",
        "html[data-agy-wallpaper-active='true'] [role='menu'] [role='menuitem'][data-highlighted] {",
        "  background-color: var(--agy-wp-row-active) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.01) 100%) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.36), inset 0 0 0 1px var(--agy-wp-accent-border) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-panel'] a,",
        "html[data-agy-wallpaper-active='true'] [data-testid='model-selector-panel'] button:not([role='menuitem']):not(.agy-slider-dot) {",
        "  border-radius: 999px !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.05) 55%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.22) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.46), 0 3px 10px rgba(0, 0, 0, 0.22) !important;",
        "}",

        /* ── 全局悬浮提示框（Tooltip，含模型「新建 ⓘ」提示）：自适应液态玻璃 ── */
        "html[data-agy-wallpaper-active='true'] [role='tooltip'],",
        "html[data-agy-wallpaper-active='true'] .compact-tooltip,",
        "html[data-agy-wallpaper-active='true'] [class*='reactTooltipComponenttooltip'],",
        "html[data-agy-wallpaper-active='true'] [class*='reactTooltipCoretooltip'] {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 18%, rgba(10, 16, 28, 0.93)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 50%, rgba(255, 255, 255, 0.01) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.22) !important;",
        "  border-radius: 12px !important;",
        "  color: rgba(241, 245, 249, 0.95) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.44), 0 12px 30px rgba(0, 0, 0, 0.48), 0 0 14px var(--agy-wp-accent-glow) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) :is([role='tooltip'], .compact-tooltip, [class*='reactTooltipComponenttooltip'], [class*='reactTooltipCoretooltip']) {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(255, 255, 255, 0.94)) !important;",
        "  border-color: rgba(255, 255, 255, 0.90) !important;",
        "  color: rgba(15, 23, 42, 0.92) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 10px 26px rgba(15, 23, 42, 0.14) !important;",
        "}",

        /* ── 设置弹窗与模态对话框（[role='dialog']）：macOS 26 液态玻璃面板 ── */
        "html[data-agy-wallpaper-active='true'] [role='dialog'] {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 16%, rgba(10, 16, 28, 0.91)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.03) 40%, rgba(255, 255, 255, 0.01) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.20) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 24px 64px rgba(0, 0, 0, 0.56), 0 0 26px var(--agy-wp-accent-glow) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [role='dialog'] .bg-background,",
        "html[data-agy-wallpaper-active='true'] [role='dialog'] .surface-opaque {",
        "  background-color: transparent !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [role='dialog'] .bg-sidebar {",
        "  background-color: rgba(255, 255, 255, 0.035) !important;",
        "  border-color: rgba(255, 255, 255, 0.10) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [role='dialog'] .bg-card,",
        "html[data-agy-wallpaper-active='true'] [role='dialog'] .bg-popover {",
        "  background-color: rgba(255, 255, 255, 0.045) !important;",
        "  border-color: rgba(255, 255, 255, 0.13) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='dialog'] {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(255, 255, 255, 0.93)) !important;",
        "  border-color: rgba(255, 255, 255, 0.88) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 20px 54px rgba(15, 23, 42, 0.16) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='dialog'] .bg-sidebar {",
        "  background-color: rgba(15, 23, 42, 0.035) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='dialog'] :is(.bg-card, .bg-popover) {",
        "  background-color: rgba(255, 255, 255, 0.65) !important;",
        "  border-color: rgba(15, 23, 42, 0.10) !important;",
        "}",
        /* 设置页分段切换按钮（排队/立即发送、Enter/Ctrl+Enter、默认/详细、主题、对比度、打开方式等）→ iOS 26 液态玻璃胶囊 */
        "html[data-agy-wallpaper-active='true'] [data-slot='toggle-group'] {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 12%, rgba(255, 255, 255, 0.04)) !important;",
        "  background-image: linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 255, 255, 0.04) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.18) !important;",
        "  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.26), 0 1px 0 rgba(255, 255, 255, 0.12) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-slot='toggle-group'] button {",
        "  border: 1px solid transparent !important;",
        "  transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, color 0.18s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-slot='toggle-group'] button:hover:not([data-pressed]):not([aria-pressed='true']) {",
        "  background-color: rgba(255, 255, 255, 0.08) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-slot='toggle-group'] button[data-pressed],",
        "html[data-agy-wallpaper-active='true'] [data-slot='toggle-group'] button[aria-pressed='true'] {",
        "  background-color: var(--agy-wp-row-hover) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.08) 50%, rgba(255, 255, 255, 0.03) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.30) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.50), inset 0 -1px 0 rgba(255, 255, 255, 0.08), 0 3px 10px rgba(0, 0, 0, 0.24) !important;",
        "  color: #ffffff !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-slot='toggle-group'] {",
        "  background-color: rgba(15, 23, 42, 0.05) !important;",
        "  border-color: rgba(15, 23, 42, 0.12) !important;",
        "  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-slot='toggle-group'] button[data-pressed],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-slot='toggle-group'] button[aria-pressed='true'] {",
        "  background-color: rgba(255, 255, 255, 0.85) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.68) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.95) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 1), 0 2px 8px rgba(15, 23, 42, 0.12) !important;",
        "  color: #0f172a !important;",
        "}",
        /* 设置页下拉框（如 极速 / 跟随系统）同样液态玻璃化 */
        "html[data-agy-wallpaper-active='true'] [role='combobox'] {",
        "  background-color: rgba(255, 255, 255, 0.05) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.015) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.18) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 3px 10px rgba(0, 0, 0, 0.20) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [role='combobox']:hover {",
        "  background-color: var(--agy-wp-row-hover) !important;",
        "  border-color: rgba(255, 255, 255, 0.30) !important;",
        "}",
        /* 去掉内层输入框矩形描边与套框感，让聚焦流光统一由外层 .surface-composer 液态玻璃胶囊呈现 */
        "html[data-agy-wallpaper-active='true'] .surface-composer [contenteditable='true'],",
        "html[data-agy-wallpaper-active='true'] .surface-composer [contenteditable='true']:focus,",
        "html[data-agy-wallpaper-active='true'] .surface-composer textarea,",
        "html[data-agy-wallpaper-active='true'] .surface-composer textarea:focus {",
        "  background: transparent !important;",
        "  border-color: transparent !important;",
        "  box-shadow: none !important;",
        "  outline: none !important;",
        "}",

        /* ── macOS 液态玻璃立体文件夹图标 & SF 风格双色矢量图标 + 星空选单 ── */
        "[data-testid='project-header-icon'] {",
        "  width: 24px !important;",
        "  height: 24px !important;",
        "  margin-right: 2px !important;",
        "}",
        ".agy-folder-icon {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  justify-content: center;",
        "  width: 24px;",
        "  height: 24px;",
        "  flex-shrink: 0;",
        "  border-radius: 7.5px;",
        "  cursor: pointer;",
        "  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), filter 0.16s ease;",
        "}",
        ".agy-folder-icon:hover {",
        "  transform: scale(1.10);",
        "  filter: brightness(1.14);",
        "}",
        ".agy-folder-icon svg.agy-folder-svg {",
        "  width: 22px;",
        "  height: 22px;",
        "  display: block;",
        "  overflow: visible;",
        "  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.38));",
        "}",
        ".agy-folder-glyph-badge {",
        "  width: 24px;",
        "  height: 24px;",
        "  border-radius: 6.8px;",
        "  display: inline-flex;",
        "  align-items: center;",
        "  justify-content: center;",
        "  position: relative;",
        "  overflow: hidden;",
        "  box-shadow: inset 0 1px 0.5px rgba(255,255,255,0.44), inset 0 -1px 1px rgba(0,0,0,0.26), 0 2px 6px rgba(0,0,0,0.34);",
        "}",
        ".agy-folder-glyph-badge svg.agy-folder-svg {",
        "  width: 17px;",
        "  height: 17px;",
        "  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.26));",
        "}",
        ".agy-folder-glyph-badge.is-tulip-badge svg.agy-folder-svg {",
        "  width: 19px;",
        "  height: 19px;",
        "  filter: drop-shadow(0 1.2px 2.4px rgba(0,0,0,0.34));",
        "}",
        "#agy-folder-picker {",
        "  position: fixed;",
        "  z-index: 2147483005;",
        "  width: 298px;",
        "  padding: 13px;",
        "  border-radius: 18px;",
        "  background-color: var(--agy-pop-bg, rgba(10, 12, 22, 0.96));",
        "  background-image: radial-gradient(1.2px 1.2px at 18% 12%, rgba(255,255,255,0.45) 50%, transparent 100%), radial-gradient(1px 1px at 84% 20%, var(--agy-pop-star1, rgba(196,181,253,0.48)) 50%, transparent 100%), radial-gradient(95% 52% at 88% 4%, var(--agy-pop-nebula1, rgba(99,102,241,0.18)) 0%, transparent 62%), radial-gradient(90% 48% at 10% 96%, var(--agy-pop-nebula2, rgba(45,212,191,0.12)) 0%, transparent 60%), linear-gradient(160deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.01) 52%, rgba(255,255,255,0.02) 100%);",
        "  border: 1px solid var(--agy-pop-border, rgba(255,255,255,0.18));",
        "  box-shadow: inset 0 1px 0 rgba(255,255,255,0.34), inset 0 -1px 0 rgba(255,255,255,0.06), 0 24px 60px rgba(0,0,0,0.72), 0 0 24px var(--agy-pop-glow, rgba(99,102,241,0.14));",
        "  color: #f1f5f9;",
        "  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', 'Microsoft YaHei UI', sans-serif;",
        "  user-select: none;",
        "  visibility: hidden;",
        "  opacity: 0;",
        "  pointer-events: none;",
        "  transform: translate3d(-6px, 0, 0) scale(0.96);",
        "  transform-origin: left top;",
        "  will-change: transform, opacity;",
        "  contain: layout style paint;",
        "  transition: opacity 0.15s cubic-bezier(0.2, 0, 0, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0.22s;",
        "}",
        "#agy-folder-picker.is-open {",
        "  visibility: visible;",
        "  opacity: 1;",
        "  pointer-events: auto;",
        "  transform: translate3d(0, 0, 0) scale(1);",
        "  transition: opacity 0.16s cubic-bezier(0.2, 0, 0, 1), transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0s;",
        "}",
        ".agy-fp-head {",
        "  display: flex; align-items: center; justify-content: space-between; gap: 8px;",
        "  margin-bottom: 10px; padding-bottom: 9px;",
        "  border-bottom: 1px solid rgba(255,255,255,0.09);",
        "}",
        ".agy-fp-title { font-size: 12.5px; font-weight: 600; letter-spacing: -0.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }",
        ".agy-fp-reset {",
        "  flex-shrink: 0; white-space: nowrap; font-size: 11px; padding: 3px 9px; border-radius: 999px; cursor: pointer;",
        "  background: rgba(255,255,255,0.07); color: rgba(241,245,249,0.86);",
        "  border: 1px solid rgba(255,255,255,0.14); transition: background-color 0.14s ease, border-color 0.14s ease;",
        "}",
        ".agy-fp-reset:hover { background: rgba(255,255,255,0.16); border-color: rgba(255,255,255,0.28); color: #ffffff; }",
        ".agy-fp-label { font-size: 11px; opacity: 0.68; margin: 4px 0 7px; letter-spacing: 0.01em; }",
        ".agy-fp-colors { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 12px; }",
        ".agy-fp-color {",
        "  width: 24px; height: 24px; border-radius: 999px; cursor: pointer; border: 2px solid rgba(255,255,255,0.20);",
        "  box-shadow: inset 0 1.5px 2px rgba(255,255,255,0.45), 0 2px 6px rgba(0,0,0,0.34);",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.14s ease, box-shadow 0.14s ease;",
        "}",
        ".agy-fp-color:hover { transform: scale(1.14); }",
        ".agy-fp-color.is-selected { border-color: #ffffff; transform: scale(1.14); box-shadow: 0 0 0 2.5px rgba(255,255,255,0.28), 0 3px 10px rgba(0,0,0,0.4); }",
        ".agy-fp-emojis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }",
        ".agy-fp-emoji {",
        "  height: 42px; border-radius: 11px; cursor: pointer; display: flex; align-items: center; justify-content: center;",
        "  background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.07);",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;",
        "}",
        ".agy-fp-emoji .agy-folder-glyph-badge { width: 30px; height: 30px; border-radius: 8.5px; pointer-events: none; }",
        ".agy-fp-emoji .agy-folder-glyph-badge svg.agy-folder-svg { width: 20.5px; height: 20.5px; }",
        ".agy-fp-emoji .agy-folder-glyph-badge.is-tulip-badge svg.agy-folder-svg { width: 23.5px; height: 23.5px; }",
        ".agy-fp-emoji > svg.agy-folder-svg { width: 28px; height: 28px; display: block; overflow: visible; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.38)); }",
        ".agy-fp-emoji:hover { background: rgba(255,255,255,0.11); border-color: rgba(255,255,255,0.22); transform: translateY(-1.5px) scale(1.06); }",
        ".agy-fp-emoji.is-selected { background: rgba(255,255,255,0.15); border-color: rgba(255,255,255,0.58); box-shadow: inset 0 1px 0 rgba(255,255,255,0.38), 0 0 14px rgba(255,255,255,0.14); }",
        ".agy-fp-tip { margin-top: 10px; font-size: 10.5px; opacity: 0.52; text-align: center; }",

        /* ── 推理等级滑条：四季主题 + 经典极光紫配色（纯 CSS 零开销，兼容原版与壁纸模式） ── */
        /* 🌸 春 · 阳光嫩叶黄绿（从 0% 起就清亮透光，嫩芽萤火粒子带清晰轮廓） */
        "html[data-agy-slider-theme='spring'] .ces-inline:not([data-theme='claude']) .ces-fill,",
        "html[data-agy-slider-theme='spring'] .ces-root:not([data-theme='claude']) .ces-fill {",
        "  background: linear-gradient(90deg, #74b816 0%, #94d82d 38%, #c0eb75 74%, #e9f998 100%) !important;",
        "}",
        "html[data-agy-slider-theme='spring'] .ces-inline:not([data-theme='claude']) .ces-energy,",
        "html[data-agy-slider-theme='spring'] .ces-root:not([data-theme='claude']) .ces-energy {",
        "  background: linear-gradient(90deg, #65a30d 0%, #84cc16 36%, #bef264 72%, #f0f99d 100%) !important;",
        "}",
        "html[data-agy-slider-theme='spring'] .ces-inline:not([data-theme='claude']) .ces-star__dot,",
        "html[data-agy-slider-theme='spring'] .ces-root:not([data-theme='claude']) .ces-star__dot {",
        "  width: 3.6px !important;",
        "  height: 3.6px !important;",
        "  background: #ffffff !important;",
        "  box-shadow: 0 0 0 1px rgba(63, 98, 18, 0.48), 0 0 6px rgba(101, 163, 13, 0.85) !important;",
        "}",
        "html[data-agy-slider-theme='spring'] .ces-track.is-dragging .ces-knob {",
        "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.44), 0 0 0 4px rgba(163, 230, 53, 0.34) !important;",
        "}",
        "html[data-agy-slider-theme='spring'] .ces-ag-effort-row {",
        "  border-color: rgba(163, 230, 53, 0.40) !important;",
        "  box-shadow: 0 0 14px rgba(132, 204, 22, 0.16) !important;",
        "}",

        /* 🌊 夏 · 薄荷晴空 */
        "html[data-agy-slider-theme='summer'] .ces-inline:not([data-theme='claude']) .ces-fill,",
        "html[data-agy-slider-theme='summer'] .ces-root:not([data-theme='claude']) .ces-fill {",
        "  background: linear-gradient(90deg, #0284c7 0%, #06b6d4 36%, #2dd4bf 72%, #7dd3fc 100%) !important;",
        "}",
        "html[data-agy-slider-theme='summer'] .ces-inline:not([data-theme='claude']) .ces-energy,",
        "html[data-agy-slider-theme='summer'] .ces-root:not([data-theme='claude']) .ces-energy {",
        "  background: linear-gradient(90deg, #0369a1 0%, #0891b2 32%, #22d3ee 66%, #99f6e4 100%) !important;",
        "}",
        "html[data-agy-slider-theme='summer'] .ces-inline:not([data-theme='claude']) .ces-star__dot,",
        "html[data-agy-slider-theme='summer'] .ces-root:not([data-theme='claude']) .ces-star__dot {",
        "  background: #f0fdfa !important;",
        "  box-shadow: 0 0 6px rgba(125, 211, 252, 0.96) !important;",
        "}",
        "html[data-agy-slider-theme='summer'] .ces-track.is-dragging .ces-knob {",
        "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.44), 0 0 0 4px rgba(34, 211, 238, 0.30) !important;",
        "}",
        "html[data-agy-slider-theme='summer'] .ces-ag-effort-row {",
        "  border-color: rgba(45, 212, 191, 0.40) !important;",
        "  box-shadow: 0 0 14px rgba(6, 182, 212, 0.16) !important;",
        "}",

        /* 🍁 秋 · 枫叶琥珀 */
        "html[data-agy-slider-theme='autumn'] .ces-inline:not([data-theme='claude']) .ces-fill,",
        "html[data-agy-slider-theme='autumn'] .ces-root:not([data-theme='claude']) .ces-fill {",
        "  background: linear-gradient(90deg, #9a3412 0%, #ea580c 34%, #f59e0b 68%, #fde047 100%) !important;",
        "}",
        "html[data-agy-slider-theme='autumn'] .ces-inline:not([data-theme='claude']) .ces-energy,",
        "html[data-agy-slider-theme='autumn'] .ces-root:not([data-theme='claude']) .ces-energy {",
        "  background: linear-gradient(90deg, #7c2d12 0%, #dc2626 28%, #f59e0b 66%, #fef08a 100%) !important;",
        "}",
        "html[data-agy-slider-theme='autumn'] .ces-inline:not([data-theme='claude']) .ces-star__dot,",
        "html[data-agy-slider-theme='autumn'] .ces-root:not([data-theme='claude']) .ces-star__dot {",
        "  background: #fffbeb !important;",
        "  box-shadow: 0 0 6px rgba(253, 224, 71, 0.96) !important;",
        "}",
        "html[data-agy-slider-theme='autumn'] .ces-track.is-dragging .ces-knob {",
        "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.44), 0 0 0 4px rgba(245, 158, 11, 0.32) !important;",
        "}",
        "html[data-agy-slider-theme='autumn'] .ces-ag-effort-row {",
        "  border-color: rgba(245, 158, 11, 0.42) !important;",
        "  box-shadow: 0 0 14px rgba(234, 88, 12, 0.16) !important;",
        "}",

        /* ❄️ 冬 · 浅色寒冰晶雪（清透冰蓝底 + 冰晶折射描边雪花粒子，全段清晰可见） */
        "html[data-agy-slider-theme='winter'] .ces-inline:not([data-theme='claude']) .ces-fill,",
        "html[data-agy-slider-theme='winter'] .ces-root:not([data-theme='claude']) .ces-fill {",
        "  background: linear-gradient(90deg, #60a5fa 0%, #7dd3fc 36%, #bae6fd 72%, #dbeafe 100%) !important;",
        "}",
        "html[data-agy-slider-theme='winter'] .ces-inline:not([data-theme='claude']) .ces-energy,",
        "html[data-agy-slider-theme='winter'] .ces-root:not([data-theme='claude']) .ces-energy {",
        "  background: linear-gradient(90deg, #3b82f6 0%, #7dd3fc 36%, #bae6fd 72%, #e0f2fe 100%) !important;",
        "}",
        "html[data-agy-slider-theme='winter'] .ces-inline:not([data-theme='claude']) .ces-star__dot,",
        "html[data-agy-slider-theme='winter'] .ces-root:not([data-theme='claude']) .ces-star__dot {",
        "  width: 3.6px !important;",
        "  height: 3.6px !important;",
        "  background: #ffffff !important;",
        "  box-shadow: 0 0 0 1px rgba(2, 132, 199, 0.56), 0 0 6px rgba(14, 165, 233, 0.90), 0 0 2px rgba(15, 23, 42, 0.28) !important;",
        "}",
        "html[data-agy-slider-theme='winter'] .ces-track.is-dragging .ces-knob {",
        "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.44), 0 0 0 4px rgba(203, 224, 242, 0.38) !important;",
        "}",
        "html[data-agy-slider-theme='winter'] .ces-ag-effort-row {",
        "  border-color: rgba(203, 224, 242, 0.36) !important;",
        "  box-shadow: 0 0 14px rgba(148, 179, 206, 0.18) !important;",
        "}",

        /* 模型菜单内「推理等级」快捷切换色点（彩色实体圆点） */
        ".agy-slider-dots {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  gap: 6px;",
        "  margin-top: 6px;",
        "  align-self: flex-start;",
        "  padding: 3px 8px;",
        "  border-radius: 999px;",
        "  background: rgba(255, 255, 255, 0.05);",
        "  border: 1px solid rgba(255, 255, 255, 0.12);",
        "}",
        ".agy-slider-dot {",
        "  width: 11px !important;",
        "  height: 11px !important;",
        "  min-width: 11px !important;",
        "  border-radius: 999px !important;",
        "  border: 1.4px solid rgba(255, 255, 255, 0.45) !important;",
        "  outline: none !important;",
        "  padding: 0 !important;",
        "  cursor: pointer;",
        "  opacity: 0.80;",
        "  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35) !important;",
        "  transition: transform 0.14s ease, opacity 0.14s ease, box-shadow 0.14s ease !important;",
        "}",
        ".agy-slider-dot[data-slider-theme-id='auto'] { background: conic-gradient(#a3e635, #22d3ee, #f59e0b, #cbd5e1, #a3e635) !important; }",
        ".agy-slider-dot[data-slider-theme-id='spring'] { background: linear-gradient(135deg, #84cc16, #fef08a) !important; }",
        ".agy-slider-dot[data-slider-theme-id='summer'] { background: linear-gradient(135deg, #06b6d4, #7dd3fc) !important; }",
        ".agy-slider-dot[data-slider-theme-id='autumn'] { background: linear-gradient(135deg, #ea580c, #fde047) !important; }",
        ".agy-slider-dot[data-slider-theme-id='winter'] { background: linear-gradient(135deg, #93c5fd, #f8fbff) !important; }",
        ".agy-slider-dot[data-slider-theme-id='nebula'] { background: linear-gradient(135deg, #6366f1, #c084fc) !important; }",
        ".agy-slider-dot:hover { opacity: 1; transform: scale(1.26); }",
        ".agy-slider-dot.is-active {",
        "  opacity: 1;",
        "  transform: scale(1.24);",
        "  border-color: #ffffff !important;",
        "  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.48), 0 0 8px rgba(255, 255, 255, 0.4) !important;",
        "}",
        ".agy-wp-season-grid {",
        "  display: grid;",
        "  grid-template-columns: repeat(3, 1fr);",
        "  gap: 5px;",
        "}",

        /* 主对话区与辅助面板（去硬边横线，全屏沉浸） */
        "html[data-agy-wallpaper-active='true'] [data-main-content-body] {",
        "  background-color: transparent !important;",
        "  border-color: transparent !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-main-content-body] .border-b {",
        "  border-bottom-color: rgba(255, 255, 255, 0.06) !important;",
        "}",
        /* 欢迎页电影级质感：极光慢呼吸悬浮 A Logo + 液态银白柔光标题（精确命中 v2.39+ home-greeting） */
        "@keyframes agyWelcomeBreath {",
        "  0%, 100% { filter: drop-shadow(0 0 16px var(--agy-wp-accent-glow)) drop-shadow(0 0 4px rgba(255,255,255,0.22)); opacity: 0.46; transform: translate3d(0, 0px, 0); }",
        "  50% { filter: drop-shadow(0 0 34px var(--agy-wp-accent-glow)) drop-shadow(0 0 10px rgba(255,255,255,0.42)); opacity: 0.86; transform: translate3d(0, -3px, 0); }",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='home-greeting'] .home-greeting-mark {",
        "  -webkit-mask-image: linear-gradient(rgb(0, 0, 0) 58%, rgba(0, 0, 0, 0.25) 100%) !important;",
        "  mask-image: linear-gradient(rgb(0, 0, 0) 58%, rgba(0, 0, 0, 0.25) 100%) !important;",
        "  animation: agyWelcomeBreath 4.2s ease-in-out infinite !important;",
        "  will-change: transform, opacity, filter;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='home-greeting'] .home-greeting-title {",
        "  background: linear-gradient(180deg, #ffffff 0%, color-mix(in srgb, var(--agy-wp-accent) 34%, #e2e8f0) 100%) !important;",
        "  -webkit-background-clip: text !important;",
        "  background-clip: text !important;",
        "  color: transparent !important;",
        "  filter: drop-shadow(0 4px 22px color-mix(in srgb, var(--agy-wp-accent) 46%, rgba(0, 0, 0, 0.45))) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='home-greeting'] .home-greeting-title {",
        "  background: linear-gradient(180deg, #0f172a 0%, color-mix(in srgb, var(--agy-wp-accent) 44%, #1e293b) 100%) !important;",
        "  -webkit-background-clip: text !important;",
        "  background-clip: text !important;",
        "  color: transparent !important;",
        "  filter: drop-shadow(0 2px 12px rgba(255, 255, 255, 0.65)) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-main-content-body] div.absolute.bottom-0.pointer-events-none {",
        "  background-image: none !important;",
        "  background-color: transparent !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-side-panel-body] {",
        "  background: linear-gradient(180deg, color-mix(in srgb, var(--agy-wp-accent) 16%, rgba(12, 20, 34, 0.32)) 0%, color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(8, 14, 26, 0.42)) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.14) !important;",
        "  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.16) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-side-panel-body] {",
        "  background: linear-gradient(180deg, color-mix(in srgb, var(--agy-wp-accent) 8%, rgba(255, 255, 255, 0.56)) 0%, rgba(248, 250, 252, 0.66) 100%) !important;",
        "}",

        /* 输入框与用户气泡：微光柔边半透卡片 + 聚焦主题流光描边（零 backdrop-filter，满帧 120fps！） */
        "@property --agy-g-angle {",
        "  syntax: '<angle>';",
        "  initial-value: 0deg;",
        "  inherits: false;",
        "}",
        "@keyframes agyGoogleRingSpin {",
        "  from { --agy-g-angle: 0deg; }",
        "  to { --agy-g-angle: 360deg; }",
        "}",
        "html[data-agy-wallpaper-active='true'] .surface-composer {",
        "  position: relative !important;",
        "  border-radius: 24px !important;",
        "  background: linear-gradient(165deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.10) 52%, rgba(255, 255, 255, 0.15) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.32) !important;",
        "  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.62), inset 0 -1px 0 rgba(255, 255, 255, 0.18), 0 18px 42px rgba(6, 6, 24, 0.26) !important;",
        "  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.22s ease, background 0.22s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] .surface-composer:focus-within {",
        "  transform: translate3d(0, -1px, 0) !important;",
        "  background: linear-gradient(165deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0.13) 52%, rgba(255, 255, 255, 0.18) 100%) !important;",
        "  border-color: color-mix(in srgb, var(--agy-wp-accent) 45%, rgba(255, 255, 255, 0.65)) !important;",
        "  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.78), inset 0 -1px 0 rgba(255, 255, 255, 0.22), 0 22px 50px rgba(6, 6, 24, 0.34), 0 0 28px -4px var(--agy-wp-accent-glow) !important;",
        "}",
        /* 谷歌四色 / Gemini 极光流光外圈（纯 CSS Houdini 角度旋转 + mask 镂空，零裁切、零交互遮挡） */
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='google'] .surface-composer {",
        "  border-color: transparent !important;",
        "  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.30), -10px 0 22px -10px rgba(66, 133, 244, 0.44), 10px 0 22px -10px rgba(234, 67, 53, 0.38), 0 8px 22px -10px rgba(52, 168, 83, 0.36), 0 -4px 18px -10px rgba(251, 188, 5, 0.30) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='google'] .surface-composer:focus-within {",
        "  border-color: transparent !important;",
        "  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.36), -14px 0 28px -8px rgba(66, 133, 244, 0.62), 14px 0 28px -8px rgba(234, 67, 53, 0.56), 0 10px 28px -8px rgba(52, 168, 83, 0.50), 0 -6px 24px -8px rgba(251, 188, 5, 0.46) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='google'] .surface-composer::before,",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='gemini'] .surface-composer::before {",
        "  content: '' !important;",
        "  position: absolute !important;",
        "  inset: 0 !important;",
        "  border-radius: inherit !important;",
        "  padding: 2px !important;",
        "  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0) !important;",
        "  -webkit-mask-composite: xor !important;",
        "  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0) !important;",
        "  mask-composite: exclude !important;",
        "  pointer-events: none !important;",
        "  z-index: 2 !important;",
        "  opacity: 0.90 !important;",
        "  animation: agyGoogleRingSpin 5.5s linear infinite !important;",
        "  transition: opacity 0.2s ease, padding 0.2s ease !important;",
        "}",
        /* 保留 v2.38+ 官方冬季飘雪与积雪彩蛋在流光外圈之上，并柔和淡出左右 6px 边缘以消除高 DPI 缩放下 Canvas 右侧细白线毛刺 */
        "html[data-agy-wallpaper-active='true'] [data-testid='holiday-snow-overlay'] {",
        "  z-index: 4 !important;",
        "}",
        "[data-testid='holiday-snow-overlay'] canvas {",
        "  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 6px, #000 calc(100% - 6px), transparent 100%) !important;",
        "  mask-image: linear-gradient(90deg, transparent 0%, #000 6px, #000 calc(100% - 6px), transparent 100%) !important;",
        "}",
        /* 输入框四季物语自定义特效层（春/夏/秋自动接管，冬完全保留官方原版雪景） */
        "html[data-agy-season-fx='spring'] [data-testid='holiday-snow-overlay'],",
        "html[data-agy-season-fx='spring'] [data-testid='holiday-frost-overlay'],",
        "html[data-agy-season-fx='summer'] [data-testid='holiday-snow-overlay'],",
        "html[data-agy-season-fx='summer'] [data-testid='holiday-frost-overlay'],",
        "html[data-agy-season-fx='autumn'] [data-testid='holiday-snow-overlay'],",
        "html[data-agy-season-fx='autumn'] [data-testid='holiday-frost-overlay'] {",
        "  display: none !important;",
        "}",
        "#agy-season-fx-canvas {",
        "  position: absolute !important;",
        "  left: -14px !important;",
        "  top: -66px !important;",
        "  width: calc(100% + 28px) !important;",
        "  height: 74px !important;",
        "  pointer-events: none !important;",
        "  z-index: 4 !important;",
        "  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 10px, #000 calc(100% - 10px), transparent 100%) !important;",
        "  mask-image: linear-gradient(90deg, transparent 0%, #000 10px, #000 calc(100% - 10px), transparent 100%) !important;",
        "}",
        /* 四季输入框专属边框 + 底色 + 边角光晕（高优先级覆盖默认壁纸蓝，严格还原样品图；冬仍完全保持原样） */
        "html[data-agy-season-fx='spring'] .surface-composer,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='spring'] .surface-composer,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='spring'] .surface-composer:focus-within {",
        "  background: linear-gradient(180deg, rgba(74, 98, 32, 0.50) 0%, rgba(24, 34, 14, 0.72) 100%) !important;",
        "  border: 1px solid rgba(217, 249, 157, 0.58) !important;",
        "  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.30), 0 0 22px rgba(190, 242, 100, 0.28), inset 0 1px 0 rgba(254, 249, 195, 0.44) !important;",
        "}",
        "html[data-agy-season-fx='spring'] .surface-composer-card,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='spring'] .surface-composer-card {",
        "  border-color: rgba(217, 249, 157, 0.36) !important;",
        "  background: radial-gradient(ellipse 210px 76px at 96% 8%, rgba(254, 249, 195, 0.22), transparent 72%), radial-gradient(ellipse 180px 70px at 4% 94%, rgba(217, 249, 157, 0.18), transparent 72%), linear-gradient(180deg, rgba(64, 88, 28, 0.44) 0%, rgba(20, 30, 12, 0.66) 100%) !important;",
        "}",
        "html[data-agy-season-fx='summer'] .surface-composer,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='summer'] .surface-composer,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='summer'] .surface-composer:focus-within {",
        "  background: linear-gradient(180deg, rgba(18, 76, 120, 0.54) 0%, rgba(10, 32, 56, 0.74) 100%) !important;",
        "  border: 1px solid rgba(125, 211, 252, 0.62) !important;",
        "  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.30), 0 0 24px rgba(56, 189, 248, 0.32), inset 0 1px 0 rgba(224, 242, 254, 0.48) !important;",
        "}",
        "html[data-agy-season-fx='summer'] .surface-composer-card,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='summer'] .surface-composer-card {",
        "  border-color: rgba(125, 211, 252, 0.38) !important;",
        "  background: radial-gradient(ellipse 210px 76px at 96% 8%, rgba(186, 230, 253, 0.24), transparent 72%), radial-gradient(ellipse 180px 70px at 4% 94%, rgba(253, 230, 138, 0.16), transparent 72%), linear-gradient(180deg, rgba(16, 72, 114, 0.46) 0%, rgba(8, 28, 50, 0.66) 100%) !important;",
        "}",
        "html[data-agy-season-fx='autumn'] .surface-composer,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='autumn'] .surface-composer,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='autumn'] .surface-composer:focus-within {",
        "  background: linear-gradient(180deg, rgba(104, 68, 12, 0.56) 0%, rgba(38, 24, 8, 0.76) 100%) !important;",
        "  border: 1px solid rgba(251, 191, 36, 0.72) !important;",
        "  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.30), 0 0 26px rgba(250, 204, 21, 0.34), inset 0 1px 0 rgba(254, 240, 138, 0.52) !important;",
        "}",
        "html[data-agy-season-fx='autumn'] .surface-composer-card,",
        "html[data-agy-wallpaper-active='true'][data-agy-season-fx='autumn'] .surface-composer-card {",
        "  border-color: rgba(251, 191, 36, 0.42) !important;",
        "  background: radial-gradient(ellipse 210px 76px at 96% 8%, rgba(253, 224, 71, 0.30), transparent 72%), radial-gradient(ellipse 180px 70px at 4% 94%, rgba(245, 158, 11, 0.24), transparent 72%), linear-gradient(180deg, rgba(100, 64, 12, 0.48) 0%, rgba(34, 22, 8, 0.68) 100%) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='google'] .surface-composer::before {",
        "  background: conic-gradient(from var(--agy-g-angle), #4285f4 0deg, #34a853 90deg, #fbbc05 180deg, #ea4335 270deg, #4285f4 360deg) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='gemini'] .surface-composer {",
        "  border-color: transparent !important;",
        "  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.30), -10px 0 24px -10px rgba(66, 133, 244, 0.46), 10px 0 24px -10px rgba(217, 101, 112, 0.40), 0 8px 24px -10px rgba(155, 114, 203, 0.44), 0 -4px 18px -10px rgba(56, 189, 248, 0.34) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='gemini'] .surface-composer:focus-within {",
        "  border-color: transparent !important;",
        "  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.36), -14px 0 30px -8px rgba(66, 133, 244, 0.64), 14px 0 30px -8px rgba(217, 101, 112, 0.56), 0 10px 30px -8px rgba(155, 114, 203, 0.62), 0 -6px 24px -8px rgba(56, 189, 248, 0.48) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='gemini'] .surface-composer::before {",
        "  background: conic-gradient(from var(--agy-g-angle), #4285f4 0deg, #38bdf8 85deg, #9b72cb 185deg, #d96570 275deg, #4285f4 360deg) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='google'] .surface-composer:focus-within::before,",
        "html[data-agy-wallpaper-active='true'][data-agy-composer-glow='gemini'] .surface-composer:focus-within::before {",
        "  padding: 2.5px !important;",
        "  opacity: 1 !important;",
        "  animation-duration: 3.6s !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] .surface-composer-card {",
        "  border-radius: 23px !important;",
        "  background: transparent !important;",
        "  border-color: transparent !important;",
        "  box-shadow: none !important;",
        "}",
        /* 去掉输入框内部那层发灰的内套矩形框，让整块输入区融为一体化的 Apple 液态玻璃胶囊 */
        "html[data-agy-wallpaper-active='true'] .surface-composer-card .cursor-text {",
        "  background: transparent !important;",
        "  border-color: transparent !important;",
        "  box-shadow: none !important;",
        "}",
        /* 用户消息气泡：iOS 26 壁纸主色微染液态玻璃气泡 + 180ms 轻柔弹簧入场 */
        "@keyframes agyBubbleSpringIn {",
        "  0% { opacity: 0; transform: translate3d(0, 6px, 0) scale(0.985); }",
        "  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }",
        "}",
        "@keyframes agyComposerStreamPulse {",
        "  0%, 100% { opacity: 0.18; }",
        "  50% { opacity: 0.95; }",
        "}",
        "@keyframes agyComposerStreamSweep {",
        "  0% { background-position: 180% 0; }",
        "  100% { background-position: -80% 0; }",
        "}",
        "html[data-agy-streaming='true'] .surface-composer-card {",
        "  position: relative;",
        "}",
        "html[data-agy-streaming='true'] .surface-composer-card::before {",
        "  content: '';",
        "  position: absolute;",
        "  inset: -2px;",
        "  border-radius: inherit;",
        "  border: 1.5px solid var(--agy-wp-accent, #818cf8);",
        "  box-shadow: 0 0 26px var(--agy-wp-accent-glow, rgba(129, 140, 248, 0.65)), inset 0 0 14px var(--agy-wp-accent-soft, rgba(129, 140, 248, 0.30));",
        "  pointer-events: none;",
        "  z-index: 3;",
        "  will-change: opacity;",
        "  animation: agyComposerStreamPulse 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite;",
        "}",
        "html[data-agy-wallpaper-active='true'] .agy-user-bubble,",
        "html[data-agy-wallpaper-active='true'] [data-testid='user-message-bubble'] {",
        "  background: linear-gradient(155deg, color-mix(in srgb, var(--agy-wp-accent) 26%, rgba(16, 26, 44, 0.54)) 0%, color-mix(in srgb, var(--agy-wp-accent) 16%, rgba(10, 18, 32, 0.64)) 100%) !important;",
        "  border: 1px solid color-mix(in srgb, var(--agy-wp-accent) 48%, rgba(255, 255, 255, 0.26)) !important;",
        "  border-color: color-mix(in srgb, var(--agy-wp-accent) 48%, rgba(255, 255, 255, 0.26)) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.44), inset 0 -1px 0 rgba(255, 255, 255, 0.06), 0 8px 24px rgba(0, 0, 0, 0.24), 0 0 16px color-mix(in srgb, var(--agy-wp-accent) 18%, transparent) !important;",
        "  animation: agyBubbleSpringIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-user-bubble,",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='user-message-bubble'] {",
        "  background: linear-gradient(155deg, color-mix(in srgb, var(--agy-wp-accent) 18%, rgba(255, 255, 255, 0.56)) 0%, color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(255, 255, 255, 0.68)) 100%) !important;",
        "  border: 1px solid color-mix(in srgb, var(--agy-wp-accent) 36%, rgba(255, 255, 255, 0.92)) !important;",
        "  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.98), 0 8px 22px rgba(15, 23, 42, 0.09), 0 0 14px color-mix(in srgb, var(--agy-wp-accent) 14%, transparent) !important;",
        "}",
        /* Raycast / macOS 级代码块（纯 CSS 顶栏三色交通灯 + 磨砂玻璃，零 DOM 侵入） */
        "html[data-agy-wallpaper-active='true'] [data-markdown-root] pre {",
        "  position: relative !important;",
        "  padding-top: 34px !important;",
        "  background: linear-gradient(180deg, color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(10, 16, 28, 0.62)) 0%, color-mix(in srgb, var(--agy-wp-accent) 6%, rgba(6, 10, 20, 0.72)) 100%) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.14) !important;",
        "  border-radius: 14px !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 24px rgba(0, 0, 0, 0.24) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-markdown-root] pre::before {",
        "  content: '' !important;",
        "  position: absolute !important;",
        "  top: 0 !important; left: 0 !important; right: 0 !important;",
        "  height: 28px !important;",
        "  border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;",
        "  border-radius: 14px 14px 0 0 !important;",
        "  background-color: rgba(255, 255, 255, 0.035) !important;",
        "  background-image:",
        "    radial-gradient(circle at 18px 14px, #ff5f57 0, #ff5f57 4.2px, transparent 4.8px),",
        "    radial-gradient(circle at 34px 14px, #febc2e 0, #febc2e 4.2px, transparent 4.8px),",
        "    radial-gradient(circle at 50px 14px, #28c840 0, #28c840 4.2px, transparent 4.8px) !important;",
        "  pointer-events: none !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-markdown-root] pre::before {",
        "  background-color: rgba(15, 23, 42, 0.03) !important;",
        "  border-bottom-color: rgba(15, 23, 42, 0.07) !important;",
        "}",
        /* 专注模式（Zen Mode · Alt+Z）：一键收起侧栏、极简沉浸对话 */
        "html[data-agy-zen-mode='true'] .agy-zen-hidden-sidebar {",
        "  display: none !important;",
        "}",
        "html[data-agy-zen-mode='true'] [data-testid='pane-titlebar-toolbar'] {",
        "  opacity: 0.22;",
        "  transition: opacity 0.22s ease;",
        "}",
        "html[data-agy-zen-mode='true'] [data-testid='pane-titlebar-toolbar']:hover {",
        "  opacity: 1;",
        "}",
        "#agy-zen-exit-pill {",
        "  position: fixed;",
        "  top: 10px;",
        "  left: 50%;",
        "  transform: translate3d(-50%, 0, 0);",
        "  z-index: 99980;",
        "  display: none;",
        "  align-items: center;",
        "  gap: 6px;",
        "  padding: 5px 14px;",
        "  border-radius: 999px;",
        "  font-size: 11.5px;",
        "  font-weight: 600;",
        "  color: var(--agy-wp-panel-fg, #f5f5f7);",
        "  background: var(--agy-wp-panel-bg, rgba(22, 24, 32, 0.92));",
        "  border: 1px solid var(--agy-wp-panel-border, rgba(255,255,255,0.16));",
        "  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);",
        "  cursor: pointer;",
        "  opacity: 0.42;",
        "  transition: opacity 0.2s ease, transform 0.2s ease;",
        "  -webkit-app-region: no-drag !important;",
        "  app-region: no-drag !important;",
        "}",
        "html[data-agy-zen-mode='true'] #agy-zen-exit-pill { display: inline-flex; }",
        "#agy-zen-exit-pill:hover { opacity: 1; transform: translate3d(-50%, 1px, 0); }",
        /* 面板全域拖放壁纸蒙层 + Apple HUD 微提示 */
        "#agy-wallpaper-panel.is-panel-dragover::after {",
        "  content: '🖼️ 松手即设为壁纸（自动提炼主色）';",
        "  position: absolute;",
        "  inset: 8px;",
        "  z-index: 40;",
        "  display: flex;",
        "  align-items: center;",
        "  justify-content: center;",
        "  border-radius: 16px;",
        "  font-size: 13.5px;",
        "  font-weight: 650;",
        "  color: #ffffff;",
        "  background: color-mix(in srgb, var(--agy-wp-accent, #60a5fa) 32%, rgba(12, 16, 28, 0.88));",
        "  border: 2px dashed rgba(255, 255, 255, 0.72);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);",
        "  pointer-events: none;",
        "}",
        "#agy-wp-toast {",
        "  position: fixed;",
        "  top: 52px;",
        "  left: 50%;",
        "  transform: translate3d(-50%, -8px, 0) scale(0.96);",
        "  z-index: 99990;",
        "  padding: 7px 16px;",
        "  border-radius: 999px;",
        "  font-size: 12px;",
        "  font-weight: 600;",
        "  color: var(--agy-wp-panel-fg, #f5f5f7);",
        "  background: var(--agy-wp-panel-bg, rgba(22, 24, 32, 0.96));",
        "  border: 1px solid var(--agy-wp-panel-border, rgba(255, 255, 255, 0.16));",
        "  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.34);",
        "  opacity: 0;",
        "  pointer-events: none;",
        "  transition: opacity 0.22s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);",
        "}",
        "#agy-wp-toast.is-show {",
        "  opacity: 1;",
        "  transform: translate3d(-50%, 0, 0) scale(1);",
        "}",
        "#agy-wp-lucky-btn {",
        "  width: 26px; height: 26px;",
        "  padding: 0;",
        "  border-radius: 999px;",
        "  display: inline-flex; align-items: center; justify-content: center;",
        "  font-size: 13px;",
        "  background: var(--agy-wp-subtle-bg);",
        "  border: 1px solid var(--agy-wp-panel-border);",
        "  cursor: pointer;",
        "  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease;",
        "}",
        "#agy-wp-lucky-btn:hover { background: var(--agy-wp-subtle-hover); transform: rotate(24deg) scale(1.08); }",
        "#agy-wp-lucky-btn:active { transform: rotate(180deg) scale(0.94); }",
        /* ── Apple iOS 26 电池 Bento 双列仪表盘「上下文与额度」浮窗（0ms 零闪烁 · 丝滑弹簧入场 · 深浅双色全适配） ── */
        "@keyframes agyMenuAppleSpringIn {",
        "  0% { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.94); }",
        "  55% { opacity: 1; transform: translate3d(0, -1.5px, 0) scale(1.01); }",
        "  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }",
        "}",
        "[data-base-ui-portal] .agy-overlay.animate-slideIn {",
        "  animation: agyMenuAppleSpringIn 280ms cubic-bezier(0.22, 1, 0.36, 1) both !important;",
        "  will-change: transform, opacity !important;",
        "}",
        "@keyframes agyUsageAppleSpringIn {",
        "  0% { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.92); }",
        "  58% { opacity: 1; transform: translate3d(0, -2px, 0) scale(1.012); }",
        "  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }",
        "}",
        "@keyframes agyUsageSubmenuSpringIn {",
        "  0% { opacity: 0; transform: translate3d(-8px, 4px, 0) scale(0.94); }",
        "  60% { opacity: 1; transform: translate3d(1px, 0, 0) scale(1.008); }",
        "  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }",
        "}",
        /* 额度弹窗专属「适配壁纸·偏黑星空玻璃」：由 --agy-pop-* 实时驱动，每张壁纸 1:1 专属黑曜星夜配色 */
        "html[data-agy-wallpaper-active='true'] [data-base-ui-portal] [data-agy-usage-popover='1'],",
        "html[data-agy-wallpaper-active='true'] [data-base-ui-portal] [data-agy-usage-submenu='1'] {",
        "  background-color: var(--agy-pop-bg, rgba(7, 9, 17, 0.96)) !important;",
        "  background-image: radial-gradient(1.4px 1.4px at 12% 14%, rgba(255, 255, 255, 0.56) 50%, transparent 100%), radial-gradient(1px 1px at 86% 10%, var(--agy-pop-star1, rgba(196, 181, 253, 0.58)) 50%, transparent 100%), radial-gradient(1.2px 1.2px at 72% 28%, var(--agy-pop-star2, rgba(125, 211, 252, 0.48)) 50%, transparent 100%), radial-gradient(1px 1px at 22% 46%, rgba(255, 255, 255, 0.36) 50%, transparent 100%), radial-gradient(1.3px 1.3px at 91% 54%, rgba(255, 255, 255, 0.46) 50%, transparent 100%), radial-gradient(1px 1px at 36% 74%, var(--agy-pop-star1, rgba(165, 180, 252, 0.44)) 50%, transparent 100%), radial-gradient(1.2px 1.2px at 78% 88%, var(--agy-pop-star2, rgba(94, 234, 212, 0.44)) 50%, transparent 100%), radial-gradient(1px 1px at 16% 90%, rgba(255, 255, 255, 0.36) 50%, transparent 100%), radial-gradient(110% 52% at 86% 0%, var(--agy-pop-nebula1, rgba(99, 102, 241, 0.18)) 0%, transparent 62%), radial-gradient(100% 50% at 12% 100%, var(--agy-pop-nebula2, rgba(45, 212, 191, 0.13)) 0%, transparent 60%), linear-gradient(160deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0.01) 52%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border: 1px solid var(--agy-pop-border, rgba(255, 255, 255, 0.17)) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 0 0 1px rgba(255, 255, 255, 0.025), 0 26px 64px rgba(0, 0, 0, 0.74), 0 0 26px var(--agy-pop-glow, rgba(99, 102, 241, 0.14)) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-base-ui-portal] [data-agy-usage-popover='1'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-base-ui-portal] [data-agy-usage-submenu='1'] {",
        "  background-color: rgba(255, 255, 255, 0.95) !important;",
        "  background-image: radial-gradient(130% 62% at 0% 0%, color-mix(in srgb, var(--agy-wp-accent) 20%, transparent) 0%, transparent 64%), linear-gradient(160deg, rgba(255, 255, 255, 0.98), rgba(244, 247, 252, 0.90)) !important;",
        "  border-color: rgba(255, 255, 255, 0.92) !important;",
        "  box-shadow: inset 0 1px 0 #ffffff, 0 20px 50px rgba(15, 23, 42, 0.18) !important;",
        "}",
        "[data-agy-usage-popover='1'] {",
        "  position: relative !important;",
        "  left: var(--agy-usage-shift-x, 0px) !important;",
        "  top: var(--agy-usage-shift-y, 0px) !important;",
        "  width: 372px !important;",
        "  border-radius: 24px !important;",
        "  padding: 0 !important;",
        "  transform-origin: 68% 100% !important;",
        "  animation: agyUsageAppleSpringIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both !important;",
        "  will-change: transform, opacity !important;",
        "}",
        "[data-agy-usage-submenu='1'] {",
        "  width: 356px !important;",
        "  border-radius: 22px !important;",
        "  padding: 13px !important;",
        "  transform-origin: 0% 75% !important;",
        "  animation: agyUsageSubmenuSpringIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both !important;",
        "  will-change: transform, opacity !important;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-usage-sec-title {",
        "  font-size: 11px !important; font-weight: 600 !important; letter-spacing: 0.06em !important;",
        "  color: rgba(255, 255, 255, 0.54) !important; padding: 0 4px 4px !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-submenu='1'] .agy-usage-sec-title {",
        "  color: rgba(15, 23, 42, 0.52) !important;",
        "}",
        "[data-agy-usage-submenu='1'] .custom-scrollbar { gap: 10px !important; overflow: visible !important; }",
        "[data-agy-usage-submenu='1'] .agy-usage-group-card {",
        "  display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 8px !important;",
        "  padding: 0 !important; margin: 0 !important; background: transparent !important; border: none !important; box-shadow: none !important;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-usage-group-head {",
        "  grid-column: 1 / -1 !important; display: flex !important; align-items: center !important; gap: 7px !important;",
        "  font-size: 12px !important; font-weight: 650 !important; padding: 2px 4px 0 !important; border-bottom: none !important;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-usage-group-head::before {",
        "  content: ''; width: 14px; height: 14px; border-radius: 0; flex-shrink: 0;",
        "  background: url('https://www.gstatic.com/antigravity/logos/gemini-model-icon.png') center / contain no-repeat;",
        "  box-shadow: none;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-usage-group-card:nth-of-type(2) .agy-usage-group-head::before {",
        "  background: url('https://www.gstatic.com/vertexaisearch/icons/svg/claude.svg') center / contain no-repeat;",
        "  box-shadow: none;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row {",
        "  border-radius: 16px !important; background: rgba(255, 255, 255, 0.05) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.068) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 4px 14px rgba(0, 0, 0, 0.08) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-submenu='1'] .agy-usage-quota-row {",
        "  background: rgba(255, 255, 255, 0.80) !important; border-color: rgba(15, 23, 42, 0.06) !important;",
        "  box-shadow: inset 0 1px 0 #ffffff, 0 3px 12px rgba(15, 23, 42, 0.045) !important;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row.agy-quota-tile-full {",
        "  display: flex !important; flex-direction: column !important; align-items: center !important; text-align: center !important;",
        "  padding: 11px 8px 10px !important; gap: 6px !important;",
        "}",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-row-title { font-size: 11.5px !important; font-weight: 600 !important; color: rgba(255,255,255,0.86) !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-row-title { color: rgba(15,23,42,0.84) !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-metric-wrap { position: relative !important; width: 60px !important; height: 60px !important; display: flex !important; align-items: center !important; justify-content: center !important; gap: 0 !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-metric-wrap > div { width: 60px !important; height: 60px !important; background: transparent !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-pct-val { position: absolute !important; inset: 0 !important; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; font-size: 15px !important; font-weight: 700 !important; line-height: 1.05 !important; pointer-events: none !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-pct-val::after { content: '剩余'; font-size: 9px; font-weight: 500; margin-top: 1px; color: rgba(255,255,255,0.50); }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-submenu='1'] .agy-quota-tile-full .agy-quota-pct-val::after { color: rgba(15,23,42,0.50); }",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row.agy-quota-tile-slim { display: grid !important; grid-template-columns: minmax(0,1fr) auto !important; grid-template-rows: auto auto !important; align-items: center !important; padding: 9px 11px !important; border-radius: 14px !important; row-gap: 2px !important; column-gap: 8px !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-slim .agy-quota-row-title { grid-column: 1 !important; grid-row: 1 !important; font-size: 11px !important; font-weight: 550 !important; color: rgba(255,255,255,0.64) !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-submenu='1'] .agy-quota-tile-slim .agy-quota-row-title { color: rgba(15,23,42,0.60) !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-slim .agy-quota-metric-wrap { display: contents !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-slim .agy-quota-pct-val { grid-column: 1 !important; grid-row: 2 !important; font-size: 15px !important; font-weight: 700 !important; line-height: 1.1 !important; }",
        "[data-agy-usage-submenu='1'] .agy-quota-tile-slim .agy-quota-metric-wrap > div { grid-column: 2 !important; grid-row: 1 / span 2 !important; width: 26px !important; height: 26px !important; background: transparent !important; }",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row svg circle:first-child { stroke: rgba(255,255,255,0.13) !important; stroke-opacity: 1 !important; stroke-width: 2.8 !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-submenu='1'] .agy-usage-quota-row svg circle:first-child { stroke: rgba(15,23,42,0.10) !important; }",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row svg circle[data-testid='quota-progress-circle'] { stroke-linecap: round !important; stroke-width: 2.9 !important; }",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row[data-agy-quota-tier='high'] svg circle[data-testid='quota-progress-circle'] { stroke: #34d399 !important; filter: drop-shadow(0 0 2.2px rgba(52,211,153,0.55)); }",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row[data-agy-quota-tier='mid'] svg circle[data-testid='quota-progress-circle'] { stroke: #fbbf24 !important; filter: drop-shadow(0 0 2.2px rgba(251,191,36,0.55)); }",
        "[data-agy-usage-submenu='1'] .agy-usage-quota-row[data-agy-quota-tier='low'] svg circle[data-testid='quota-progress-circle'] { stroke: #fb7185 !important; filter: drop-shadow(0 0 2.2px rgba(251,113,133,0.6)); }",
        /* 模型菜单：给 Orchestrator 缺失的空白图标位补上精致星轨徽标 */
        "[data-base-ui-portal] [role='menuitem'] span[data-icon='']:empty {",
        "  display: inline-flex !important; align-items: center; justify-content: center;",
        "  border-radius: 999px;",
        "  background: radial-gradient(circle at 35% 35%, #c084fc, #38bdf8 70%, #6366f1);",
        "  box-shadow: 0 0 6px rgba(139, 92, 246, 0.65);",
        "}",
        "[data-agy-usage-popover='1'] > .overflow-y-auto {",
        "  max-height: 580px !important;",
        "  padding: 14px !important;",
        "  gap: 11px !important;",
        "}",
        /* 上半区：macOS 存储空间 + 3 格紧凑统计磁贴 */
        "[data-agy-usage-popover='1'] .agy-token-total-card {",
        "  display: flex !important; flex-direction: column; gap: 9px; padding: 13px 15px 12px; border-radius: 17px;",
        "  background: linear-gradient(150deg, rgba(129, 140, 248, 0.16) 0%, rgba(45, 212, 191, 0.07) 100%), rgba(255, 255, 255, 0.045);",
        "  border: 1px solid rgba(255, 255, 255, 0.10);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 4px 16px rgba(0, 0, 0, 0.10);",
        "  flex-shrink: 0;",
        "}",
        "[data-agy-usage-popover='1'] .agy-tok-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }",
        "[data-agy-usage-popover='1'] .agy-tok-title { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; color: rgba(255, 255, 255, 0.56); }",
        "[data-agy-usage-popover='1'] .agy-tok-refresh { font-size: 10.5px; font-weight: 600; padding: 2px 9px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.14); background: rgba(255, 255, 255, 0.07); color: rgba(255, 255, 255, 0.78); cursor: pointer; transition: background 0.16s ease, transform 0.14s ease; }",
        "[data-agy-usage-popover='1'] .agy-tok-refresh:hover { background: rgba(255, 255, 255, 0.14); }",
        "[data-agy-usage-popover='1'] .agy-tok-refresh:active { transform: scale(0.95); }",
        "[data-agy-usage-popover='1'] .agy-tok-hero { display: flex; align-items: baseline; gap: 7px; }",
        "[data-agy-usage-popover='1'] .agy-tok-num { font-size: 29px; font-weight: 750; line-height: 1.05; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; background: linear-gradient(100deg, #c4b5fd 0%, #818cf8 45%, #5eead4 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }",
        "[data-agy-usage-popover='1'] .agy-tok-unit { font-size: 11.5px; font-weight: 500; color: rgba(255, 255, 255, 0.52); }",
        "[data-agy-usage-popover='1'] .agy-tok-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }",
        "[data-agy-usage-popover='1'] .agy-tok-tile { display: flex; flex-direction: column; gap: 3px; padding: 8px 10px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.06); min-width: 0; }",
        "[data-agy-usage-popover='1'] .agy-tok-tile-k { font-size: 10.5px; font-weight: 500; color: rgba(255, 255, 255, 0.58); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
        "[data-agy-usage-popover='1'] .agy-tok-tile-v { font-size: 12.8px; font-weight: 700; color: rgba(255, 255, 255, 0.94); font-variant-numeric: tabular-nums; white-space: nowrap; }",
        "[data-agy-usage-popover='1'] .agy-tok-foot { font-size: 10.5px; color: rgba(255, 255, 255, 0.44); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
        "[data-agy-usage-popover='1'] .agy-tok-empty { font-size: 12px; color: rgba(255, 255, 255, 0.56); padding: 6px 0; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-token-total-card { background: linear-gradient(150deg, rgba(99, 102, 241, 0.10), rgba(45, 212, 191, 0.06)), rgba(255, 255, 255, 0.80); border-color: rgba(15, 23, 42, 0.06); box-shadow: inset 0 1px 0 #ffffff, 0 3px 12px rgba(15, 23, 42, 0.045); }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-title, body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-unit, body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-tile-k, body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-foot, body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-empty { color: rgba(15, 23, 42, 0.56); }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-tile-v { color: rgba(15, 23, 42, 0.90); }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-tile { background: rgba(15, 23, 42, 0.04); border-color: rgba(15, 23, 42, 0.05); }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-tok-refresh { color: rgba(15, 23, 42, 0.72); background: rgba(15, 23, 42, 0.05); border-color: rgba(15, 23, 42, 0.10); }",
        "[data-agy-usage-popover='1'] .agy-usage-ctx-card {",
        "  padding: 14px 15px 13px !important;",
        "  border-radius: 17px !important;",
        "  background: rgba(255, 255, 255, 0.052) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.068) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 4px 16px rgba(0, 0, 0, 0.10) !important;",
        "  gap: 10px !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-ctx-card {",
        "  background: rgba(255, 255, 255, 0.80) !important;",
        "  border-color: rgba(15, 23, 42, 0.06) !important;",
        "  box-shadow: inset 0 1px 0 #ffffff, 0 3px 12px rgba(15, 23, 42, 0.045) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-sec-title {",
        "  font-size: 11px !important;",
        "  font-weight: 600 !important;",
        "  letter-spacing: 0.06em !important;",
        "  color: rgba(255, 255, 255, 0.54) !important;",
        "  opacity: 1 !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-sec-title {",
        "  color: rgba(15, 23, 42, 0.52) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-quotas-wrap .agy-usage-sec-title {",
        "  padding: 0 4px 2px !important;",
        "}",
        /* Apple 存储空间大数字重心：31px 等宽粗数字 + 12px 精致「已用」副标签 */
        "[data-agy-usage-popover='1'] .agy-usage-pct-hero {",
        "  display: inline-flex !important;",
        "  align-items: baseline !important;",
        "  font-size: 31px !important;",
        "  font-weight: 700 !important;",
        "  font-variant-numeric: tabular-nums !important;",
        "  line-height: 1.02 !important;",
        "  letter-spacing: -0.04em !important;",
        "  white-space: nowrap !important;",
        "  flex-shrink: 0 !important;",
        "  color: rgba(255, 255, 255, 0.96) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-pct-hero {",
        "  color: #0f172a !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-pct-hero::after {",
        "  content: '已用';",
        "  font-size: 12px;",
        "  font-weight: 550;",
        "  letter-spacing: 0.02em;",
        "  margin-left: 5px;",
        "  opacity: 0.54;",
        "  color: rgba(255, 255, 255, 0.92);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-pct-hero::after {",
        "  color: rgba(15, 23, 42, 0.86);",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-pct-hero[data-agy-ctx-warn='high'] { color: #fbbf24 !important; }",
        "[data-agy-usage-popover='1'] .agy-usage-pct-hero[data-agy-ctx-warn='crit'] { color: #fb7185 !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-pct-hero[data-agy-ctx-warn='high'] { color: #d97706 !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-pct-hero[data-agy-ctx-warn='crit'] { color: #e11d48 !important; }",
        "[data-agy-usage-popover='1'] .agy-usage-tok-sub {",
        "  font-size: 11px !important;",
        "  font-weight: 550 !important;",
        "  font-variant-numeric: tabular-nums !important;",
        "  white-space: nowrap !important;",
        "  padding: 4px 10px !important;",
        "  border-radius: 999px !important;",
        "  background: rgba(255, 255, 255, 0.08) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10) !important;",
        "  color: rgba(255, 255, 255, 0.80) !important;",
        "  opacity: 1 !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-tok-sub {",
        "  background: rgba(15, 23, 42, 0.055) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7) !important;",
        "  color: rgba(15, 23, 42, 0.72) !important;",
        "}",
        /* 10px Apple 存储空间微光泽分段进度条 */
        "[data-agy-usage-popover='1'] .agy-usage-segbar {",
        "  height: 10px !important;",
        "  padding: 1.5px !important;",
        "  border-radius: 999px !important;",
        "  background: rgba(255, 255, 255, 0.085) !important;",
        "  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.28) !important;",
        "  gap: 2.5px !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-segbar {",
        "  background: rgba(15, 23, 42, 0.08) !important;",
        "  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-segbar > div:nth-child(1) {",
        "  border-radius: 999px 3px 3px 999px !important;",
        "  background: linear-gradient(90deg, #818cf8, #c084fc) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-segbar > div:nth-child(2) {",
        "  border-radius: 3px 999px 999px 3px !important;",
        "  background: var(--agy-wp-scroll-grad-h, linear-gradient(90deg, #38bdf8, #818cf8)) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45) !important;",
        "}",
        /* 3 格紧凑 Bento 统计微卡片（纯 CSS Grid 重排，零 React 节点增删） */
        "[data-agy-usage-popover='1'] dl {",
        "  display: grid !important;",
        "  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;",
        "  column-gap: 6px !important;",
        "  row-gap: 0 !important;",
        "  padding-top: 2px !important;",
        "}",
        "[data-agy-usage-popover='1'] dl > span { display: none !important; }",
        "[data-agy-usage-popover='1'] dl > dt {",
        "  display: flex !important;",
        "  align-items: center !important;",
        "  gap: 5px !important;",
        "  font-size: 10.5px !important;",
        "  font-weight: 500 !important;",
        "  color: rgba(255, 255, 255, 0.60) !important;",
        "  background: rgba(255, 255, 255, 0.04) !important;",
        "  padding: 6.5px 8px 2px !important;",
        "  border-radius: 10px 10px 0 0 !important;",
        "  white-space: nowrap !important;",
        "  overflow: hidden !important;",
        "}",
        "[data-agy-usage-popover='1'] dl > dt::before {",
        "  content: '';",
        "  width: 6px; height: 6px; border-radius: 999px; flex-shrink: 0;",
        "}",
        "[data-agy-usage-popover='1'] dl > dt:nth-of-type(1) { grid-column: 1; grid-row: 1; }",
        "[data-agy-usage-popover='1'] dl > dd:nth-of-type(1) { grid-column: 1; grid-row: 2; }",
        "[data-agy-usage-popover='1'] dl > dt:nth-of-type(2) { grid-column: 2; grid-row: 1; }",
        "[data-agy-usage-popover='1'] dl > dd:nth-of-type(2) { grid-column: 2; grid-row: 2; }",
        "[data-agy-usage-popover='1'] dl > dt:nth-of-type(3) { grid-column: 3; grid-row: 1; }",
        "[data-agy-usage-popover='1'] dl > dd:nth-of-type(3) { grid-column: 3; grid-row: 2; }",
        "[data-agy-usage-popover='1'] dl > dt:nth-of-type(1)::before { background: #a78bfa; box-shadow: 0 0 6px rgba(167, 139, 250, 0.85); }",
        "[data-agy-usage-popover='1'] dl > dt:nth-of-type(2)::before { background: var(--agy-wp-accent, #38bdf8); box-shadow: 0 0 6px var(--agy-wp-accent-glow, rgba(56, 189, 248, 0.8)); }",
        "[data-agy-usage-popover='1'] dl > dt:nth-of-type(3)::before { background: rgba(255, 255, 255, 0.20); border: 1px solid rgba(255, 255, 255, 0.42); }",
        "[data-agy-usage-popover='1'] dl > dd {",
        "  text-align: left !important;",
        "  font-size: 13px !important;",
        "  font-weight: 650 !important;",
        "  font-variant-numeric: tabular-nums !important;",
        "  color: rgba(255, 255, 255, 0.94) !important;",
        "  background: rgba(255, 255, 255, 0.04) !important;",
        "  padding: 1px 8px 6.5px 19px !important;",
        "  border-radius: 0 0 10px 10px !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] dl > dt {",
        "  color: rgba(15, 23, 42, 0.58) !important;",
        "  background: rgba(15, 23, 42, 0.04) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] dl > dt:nth-of-type(3)::before {",
        "  background: rgba(15, 23, 42, 0.14); border-color: rgba(15, 23, 42, 0.30);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] dl > dd {",
        "  color: rgba(15, 23, 42, 0.92) !important;",
        "  background: rgba(15, 23, 42, 0.04) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-compact-note {",
        "  display: flex !important;",
        "  align-items: center !important;",
        "  gap: 6px !important;",
        "  margin-top: 2px !important;",
        "  padding: 5.5px 10px !important;",
        "  border-radius: 9px !important;",
        "  font-size: 11px !important;",
        "  line-height: 1.35 !important;",
        "  color: rgba(255, 255, 255, 0.66) !important;",
        "  background: rgba(255, 255, 255, 0.05) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-compact-note::before {",
        "  content: 'i';",
        "  display: inline-flex; align-items: center; justify-content: center;",
        "  width: 14px; height: 14px; border-radius: 999px; flex-shrink: 0;",
        "  font-size: 9.5px; font-weight: 700; font-style: italic;",
        "  color: rgba(255, 255, 255, 0.85);",
        "  background: rgba(255, 255, 255, 0.14);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-compact-note {",
        "  color: rgba(15, 23, 42, 0.62) !important;",
        "  background: rgba(15, 23, 42, 0.045) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-compact-note::before {",
        "  color: rgba(15, 23, 42, 0.78);",
        "  background: rgba(15, 23, 42, 0.10);",
        "}",
        /* 下半区：iOS 26 电池 Bento 双列网格容器（无外层套框，直接渲染 2 列独立磁贴！） */
        "[data-agy-usage-popover='1'] .agy-usage-quotas-wrap {",
        "  border-top: none !important;",
        "  padding: 0 !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-quotas-wrap .custom-scrollbar {",
        "  gap: 10px !important;",
        "  overflow: visible !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-group-card {",
        "  display: grid !important;",
        "  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;",
        "  gap: 8px !important;",
        "  padding: 0 !important;",
        "  margin: 0 !important;",
        "  border-radius: 0 !important;",
        "  background: transparent !important;",
        "  border: none !important;",
        "  box-shadow: none !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-group-head {",
        "  grid-column: 1 / -1 !important;",
        "  display: flex !important;",
        "  align-items: center !important;",
        "  gap: 7px !important;",
        "  font-size: 12px !important;",
        "  font-weight: 650 !important;",
        "  letter-spacing: 0.01em !important;",
        "  padding: 2px 4px 0 !important;",
        "  color: rgba(255, 255, 255, 0.92) !important;",
        "  opacity: 1 !important;",
        "  border-bottom: none !important;",
        "}",
        "html body:not(.dark):not(.dark-theme):not(.theme-dark) [data-base-ui-portal] [data-agy-usage-popover='1'] .agy-usage-group-head {",
        "  color: rgba(15, 23, 42, 0.88) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-group-head::before {",
        "  content: '';",
        "  width: 14px; height: 14px; border-radius: 0; flex-shrink: 0;",
        "  background: url('https://www.gstatic.com/antigravity/logos/gemini-model-icon.png') center / contain no-repeat;",
        "  box-shadow: none;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-group-card:nth-of-type(2) .agy-usage-group-head::before {",
        "  background: url('https://www.gstatic.com/vertexaisearch/icons/svg/claude.svg') center / contain no-repeat;",
        "  box-shadow: none;",
        "}",
        /* 独立 Bento 玻璃磁贴通用材质 */
        "[data-agy-usage-popover='1'] .agy-usage-quota-row {",
        "  border-radius: 17px !important;",
        "  background: rgba(255, 255, 255, 0.05) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.068) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 4px 14px rgba(0, 0, 0, 0.08) !important;",
        "  transition: transform 0.18s ease, background-color 0.18s ease !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-quota-row {",
        "  background: rgba(255, 255, 255, 0.80) !important;",
        "  border-color: rgba(15, 23, 42, 0.06) !important;",
        "  box-shadow: inset 0 1px 0 #ffffff, 0 3px 12px rgba(15, 23, 42, 0.045) !important;",
        "}",
        /* 形态 1：带重置时间的完整 64px 环形仪表盘磁贴（.agy-quota-tile-full） */
        "[data-agy-usage-popover='1'] .agy-usage-quota-row.agy-quota-tile-full {",
        "  display: flex !important;",
        "  flex-direction: column !important;",
        "  align-items: center !important;",
        "  text-align: center !important;",
        "  padding: 12px 9px 11px !important;",
        "  gap: 7px !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-row-title {",
        "  font-size: 11.5px !important;",
        "  font-weight: 600 !important;",
        "  color: rgba(255, 255, 255, 0.86) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-row-title {",
        "  color: rgba(15, 23, 42, 0.84) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-metric-wrap {",
        "  position: relative !important;",
        "  width: 64px !important;",
        "  height: 64px !important;",
        "  display: flex !important;",
        "  align-items: center !important;",
        "  justify-content: center !important;",
        "  gap: 0 !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-metric-wrap > div {",
        "  width: 64px !important;",
        "  height: 64px !important;",
        "  background: transparent !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-pct-val {",
        "  position: absolute !important;",
        "  inset: 0 !important;",
        "  display: flex !important;",
        "  flex-direction: column !important;",
        "  align-items: center !important;",
        "  justify-content: center !important;",
        "  font-size: 16px !important;",
        "  font-weight: 700 !important;",
        "  line-height: 1.05 !important;",
        "  pointer-events: none !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-pct-val::after {",
        "  content: '剩余';",
        "  font-size: 9px;",
        "  font-weight: 500;",
        "  margin-top: 1px;",
        "  color: rgba(255, 255, 255, 0.50);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-quota-tile-full .agy-quota-pct-val::after {",
        "  color: rgba(15, 23, 42, 0.50);",
        "}",
        /* 当左卡为完整圆环(.agy-quota-tile-full)而右卡无倒计时(.agy-quota-tile-slim)时，右卡居中对称放大 */
        "[data-agy-usage-popover='1'] .agy-quota-tile-full ~ .agy-quota-tile-slim {",
        "  display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; text-align: center !important; gap: 10px !important; padding: 14px 9px !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full ~ .agy-quota-tile-slim .agy-quota-row-title {",
        "  font-size: 11.5px !important; font-weight: 600 !important; color: rgba(255, 255, 255, 0.86) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full ~ .agy-quota-tile-slim .agy-quota-pct-val {",
        "  font-size: 26px !important; font-weight: 750 !important; line-height: 1.05 !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-full ~ .agy-quota-tile-slim .agy-quota-pct-val::after {",
        "  content: '满额可用'; display: block; font-size: 10px; font-weight: 500; margin-top: 5px; color: rgba(255, 255, 255, 0.46);",
        "}",
        /* 形态 2：满额无倒计时的紧凑双列微卡片（.agy-quota-tile-slim） */
        "[data-agy-usage-popover='1'] .agy-usage-quota-row.agy-quota-tile-slim {",
        "  display: grid !important;",
        "  grid-template-columns: minmax(0, 1fr) auto !important;",
        "  grid-template-rows: auto auto !important;",
        "  align-items: center !important;",
        "  padding: 10px 12px !important;",
        "  border-radius: 15px !important;",
        "  row-gap: 2px !important;",
        "  column-gap: 8px !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-slim .agy-quota-row-title {",
        "  grid-column: 1 !important;",
        "  grid-row: 1 !important;",
        "  font-size: 11px !important;",
        "  font-weight: 550 !important;",
        "  color: rgba(255, 255, 255, 0.64) !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-quota-tile-slim .agy-quota-row-title {",
        "  color: rgba(15, 23, 42, 0.60) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-slim .agy-quota-metric-wrap {",
        "  display: contents !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-slim .agy-quota-pct-val {",
        "  grid-column: 1 !important;",
        "  grid-row: 2 !important;",
        "  font-size: 15.5px !important;",
        "  font-weight: 700 !important;",
        "  line-height: 1.1 !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-quota-tile-slim .agy-quota-metric-wrap > div {",
        "  grid-column: 2 !important;",
        "  grid-row: 1 / span 2 !important;",
        "  width: 28px !important;",
        "  height: 28px !important;",
        "  background: transparent !important;",
        "}",
        /* 智能色阶百分比 + Apple Watch 发光圆角圆环 */
        ".agy-quota-pct-val { font-weight: 700 !important; font-variant-numeric: tabular-nums !important; }",
        ".agy-quota-pct-val[data-agy-quota-tier='high'] { color: #34d399 !important; }",
        ".agy-quota-pct-val[data-agy-quota-tier='mid'] { color: #fbbf24 !important; }",
        ".agy-quota-pct-val[data-agy-quota-tier='low'] { color: #fb7185 !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-quota-pct-val[data-agy-quota-tier='high'] { color: #059669 !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-quota-pct-val[data-agy-quota-tier='mid'] { color: #d97706 !important; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-quota-pct-val[data-agy-quota-tier='low'] { color: #e11d48 !important; }",
        "[data-agy-usage-popover='1'] .agy-usage-quota-row svg circle:first-child {",
        "  stroke: rgba(255, 255, 255, 0.13) !important;",
        "  stroke-opacity: 1 !important;",
        "  stroke-width: 2.8 !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-quota-row svg circle:first-child {",
        "  stroke: rgba(15, 23, 42, 0.10) !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-quota-row svg circle[data-testid='quota-progress-circle'] {",
        "  stroke-linecap: round !important;",
        "  stroke-width: 2.9 !important;",
        "  transition: stroke 0.25s ease !important;",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-quota-row[data-agy-quota-tier='high'] svg circle[data-testid='quota-progress-circle'] {",
        "  stroke: #34d399 !important;",
        "  filter: drop-shadow(0 0 2.2px rgba(52, 211, 153, 0.55));",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-quota-row[data-agy-quota-tier='mid'] svg circle[data-testid='quota-progress-circle'] {",
        "  stroke: #fbbf24 !important;",
        "  filter: drop-shadow(0 0 2.2px rgba(251, 191, 36, 0.55));",
        "}",
        "[data-agy-usage-popover='1'] .agy-usage-quota-row[data-agy-quota-tier='low'] svg circle[data-testid='quota-progress-circle'] {",
        "  stroke: #fb7185 !important;",
        "  filter: drop-shadow(0 0 2.2px rgba(251, 113, 133, 0.6));",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-quota-row[data-agy-quota-tier='high'] svg circle[data-testid='quota-progress-circle'] { stroke: #10b981 !important; filter: none; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-quota-row[data-agy-quota-tier='mid'] svg circle[data-testid='quota-progress-circle'] { stroke: #f59e0b !important; filter: none; }",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) [data-agy-usage-popover='1'] .agy-usage-quota-row[data-agy-quota-tier='low'] svg circle[data-testid='quota-progress-circle'] { stroke: #f43f5e !important; filter: none; }",
        /* 磁贴底部：居中倒计时 + 纯净高对比 Apple 磨砂时间胶囊 */
        ".agy-has-reset-exact {",
        "  display: flex !important;",
        "  flex-direction: column !important;",
        "  align-items: center !important;",
        "  justify-content: center !important;",
        "  gap: 5px !important;",
        "  width: 100% !important;",
        "  overflow: visible !important;",
        "  text-overflow: clip !important;",
        "  white-space: nowrap !important;",
        "  font-size: 10.5px !important;",
        "  color: rgba(255, 255, 255, 0.50) !important;",
        "  opacity: 1 !important;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-has-reset-exact {",
        "  color: rgba(15, 23, 42, 0.50) !important;",
        "}",
        ".agy-reset-exact {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  padding: 3px 8.5px;",
        "  border-radius: 999px;",
        "  font-size: 10.5px;",
        "  font-weight: 600;",
        "  font-variant-numeric: tabular-nums;",
        "  letter-spacing: 0.01em;",
        "  color: rgba(255, 255, 255, 0.92);",
        "  background: rgba(255, 255, 255, 0.095);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);",
        "  border: none;",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-reset-exact {",
        "  color: rgba(15, 23, 42, 0.84);",
        "  background: rgba(15, 23, 42, 0.06);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-markdown-root] :not(pre) > code {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 16%, rgba(255, 255, 255, 0.08)) !important;",
        "  border: 1px solid rgba(255, 255, 255, 0.12) !important;",
        "  border-radius: 6px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-main-content-body] .bg-card:not(.surface-composer-card):not(.agy-user-bubble):not([data-testid='user-message-bubble']):not([role='listbox']):not([role='menu']):not(.bg-popover):not(.surface-popover):not(.surface-menu):not([class*='shadow-']):not(.z-50) {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(12, 18, 32, 0.44)) !important;",
        "  border-color: rgba(255, 255, 255, 0.14) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18) !important;",
        "}",
        /* / 指令与 @ 提及自动补全浮层：0.94 高遮蔽 iOS 26 液态玻璃 + 抬高输入区层叠避免被回底 ↓ 按钮盖住 */
        "html[data-agy-wallpaper-active='true'] [data-main-content-body] .isolate > div:last-child {",
        "  z-index: 25 !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-mention-menu],",
        "html[data-agy-wallpaper-active='true'] [data-main-content-body] :is([role='listbox']:not(#typeahead-menu), [role='menu'], .bg-popover, .surface-popover, .surface-menu, .bg-card[class*='shadow-'], .bg-card.z-50) {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 18%, rgba(10, 14, 24, 0.94)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.035) 46%, rgba(255, 255, 255, 0.01) 100%) !important;",
        "  border: 1px solid color-mix(in srgb, var(--agy-wp-accent) 34%, rgba(255, 255, 255, 0.22)) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.46), inset 0 -1px 0 rgba(255, 255, 255, 0.08), 0 18px 48px rgba(0, 0, 0, 0.56), 0 0 22px var(--agy-wp-accent-glow) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-mention-menu],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-main-content-body] :is([role='listbox']:not(#typeahead-menu), [role='menu'], .bg-popover, .surface-popover, .surface-menu, .bg-card[class*='shadow-'], .bg-card.z-50) {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(255, 255, 255, 0.96)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 252, 0.88) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.92) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 1), 0 16px 40px rgba(15, 23, 42, 0.16) !important;",
        "}",
        /* ── 浅色模式全界面 iOS 26 液态玻璃完整适配（侧栏文字 / 输入框 / 代码块 / 概览弹层 / 辅助面板 / 聚焦环） ── */
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='navigation'].bg-sidebar [data-testid='project-header'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid^='conversation-row-'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-sidebar-row {",
        "  color: rgba(15, 23, 42, 0.88) !important;",
        "}",
        "html[data-agy-wallpaper-active='true']:not([data-agy-sidebar-glow='off']) body:not(.dark):not(.dark-theme):not(.theme-dark) [role='navigation'].bg-sidebar [data-testid='project-header']:hover,",
        "html[data-agy-wallpaper-active='true']:not([data-agy-sidebar-glow='off']) body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid^='conversation-row-']:not([data-selected='true']):hover,",
        "html[data-agy-wallpaper-active='true']:not([data-agy-sidebar-glow='off']) body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-sidebar-row:not([data-selected='true']):hover {",
        "  background-color: transparent !important;",
        "  background-image: none !important;",
        "  border-color: transparent !important;",
        "  box-shadow: none !important;",
        "  color: #0f172a !important;",
        "}",
        "html[data-agy-wallpaper-active='true'][data-agy-sidebar-glow='off'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='navigation'].bg-sidebar [data-testid='project-header']:hover,",
        "html[data-agy-wallpaper-active='true'][data-agy-sidebar-glow='off'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid^='conversation-row-']:not([data-selected='true']):hover,",
        "html[data-agy-wallpaper-active='true'][data-agy-sidebar-glow='off'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-sidebar-row:not([data-selected='true']):hover {",
        "  background-color: rgba(255, 255, 255, 0.62) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.86) 0%, rgba(255, 255, 255, 0.50) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.88) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 14px rgba(15, 23, 42, 0.08) !important;",
        "  color: #0f172a !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid^='conversation-row-'][data-selected='true'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-sidebar-row[data-selected='true'] {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 18%, rgba(255, 255, 255, 0.62)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.44) 100%) !important;",
        "  border-color: color-mix(in srgb, var(--agy-wp-accent) 42%, rgba(255, 255, 255, 0.94)) !important;",
        "  box-shadow: inset 3px 0 0 var(--agy-wp-accent), inset 0 1.5px 0 rgba(255, 255, 255, 1), 0 6px 18px rgba(15, 23, 42, 0.10), 0 0 14px color-mix(in srgb, var(--agy-wp-accent) 18%, transparent) !important;",
        "  color: #0f172a !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) :is([data-testid^='conversation-row-'][data-selected='true'], .agy-sidebar-row[data-selected='true'], [data-testid^='conversation-row-']:hover, .agy-sidebar-row:hover) .text-secondary-foreground {",
        "  color: #0f172a !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .surface-composer,",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .surface-composer:focus-within {",
        "  background: linear-gradient(180deg, color-mix(in srgb, var(--agy-wp-accent) 10%, rgba(255, 255, 255, 0.50)) 0%, color-mix(in srgb, var(--agy-wp-accent) 6%, rgba(255, 255, 255, 0.64)) 100%) !important;",
        "  border-color: color-mix(in srgb, var(--agy-wp-accent) 38%, rgba(255, 255, 255, 0.92)) !important;",
        "  box-shadow: 0 12px 34px rgba(15, 23, 42, 0.11), 0 0 18px color-mix(in srgb, var(--agy-wp-accent) 16%, transparent), inset 0 1.5px 0 rgba(255, 255, 255, 0.98) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .surface-composer-card {",
        "  background: linear-gradient(180deg, color-mix(in srgb, var(--agy-wp-accent) 6%, rgba(255, 255, 255, 0.44)) 0%, rgba(255, 255, 255, 0.58) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.72) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-markdown-root] pre {",
        "  background: linear-gradient(180deg, color-mix(in srgb, var(--agy-wp-accent) 6%, rgba(255, 255, 255, 0.76)) 0%, rgba(248, 250, 252, 0.88) 100%) !important;",
        "  border: 1px solid rgba(15, 23, 42, 0.11) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 6px 20px rgba(15, 23, 42, 0.07) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-markdown-root] :not(pre) > code {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 12%, rgba(15, 23, 42, 0.06)) !important;",
        "  border-color: rgba(15, 23, 42, 0.10) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-main-content-body] .bg-card:not(.surface-composer-card):not(.agy-user-bubble):not([data-testid='user-message-bubble']):not([role='listbox']):not([role='menu']):not(.bg-popover):not(.surface-popover):not(.surface-menu):not([class*='shadow-']):not(.z-50) {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 6%, rgba(255, 255, 255, 0.72)) !important;",
        "  border-color: rgba(15, 23, 42, 0.10) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 4px 12px rgba(15, 23, 42, 0.06) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-base-ui-portal] .bg-popover,",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-base-ui-portal] .bg-card,",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='overview-panel-host-header'].bg-card,",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='overview-panel-overview-card'] {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 8%, rgba(255, 255, 255, 0.95)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 252, 0.86) 100%) !important;",
        "  border-color: rgba(15, 23, 42, 0.12) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 1), 0 16px 42px rgba(15, 23, 42, 0.14) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='new-tab-search-input'],",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [role='combobox'] {",
        "  background-color: rgba(255, 255, 255, 0.68) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.90) 0%, rgba(248, 250, 252, 0.62) 100%) !important;",
        "  border-color: rgba(15, 23, 42, 0.14) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 2px 8px rgba(15, 23, 42, 0.06) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) [data-testid='side-panel-new-tab-view'] :is(button, [role='button'], [role='menuitem'], a):hover {",
        "  background-color: rgba(255, 255, 255, 0.72) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.56) 100%) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 1), inset 0 0 0 1px rgba(15, 23, 42, 0.10), 0 4px 12px rgba(15, 23, 42, 0.07) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-splash-text-input {",
        "  border-color: rgba(15, 23, 42, 0.16);",
        "  background: rgba(15, 23, 42, 0.04);",
        "  color: #0f172a;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-splash-text-input::placeholder {",
        "  color: rgba(15, 23, 42, 0.45);",
        "}",
        /* 消除侧边栏/顶栏按钮点击后的生硬系统蓝色聚焦框，统一为当前壁纸主题色 */
        "html[data-agy-wallpaper-active='true'] [role='navigation'].bg-sidebar button:focus:not(:focus-visible) {",
        "  outline: none !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.40), 0 4px 12px rgba(0, 0, 0, 0.14) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [role='navigation'].bg-sidebar button:focus-visible {",
        "  outline: none !important;",
        "  border-color: var(--agy-wp-accent) !important;",
        "  box-shadow: 0 0 0 2px color-mix(in srgb, var(--agy-wp-accent) 42%, transparent) !important;",
        "}",

        /* 主题色发光发送按钮（精确命中发送按钮，绝不误伤语音/听写按钮） */
        "html[data-agy-wallpaper-active='true'] [data-testid='send-button'],",
        "html[data-agy-wallpaper-active='true'] button[data-tooltip-id='input-send-button-send-tooltip']:not([aria-label*='Cancel' i]) {",
        "  border-radius: 9999px !important;",
        "  transition: background-color 0.16s ease, box-shadow 0.16s ease, transform 0.12s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='send-button']:not(:disabled),",
        "html[data-agy-wallpaper-active='true'] button[data-tooltip-id='input-send-button-send-tooltip']:not([aria-label*='Cancel' i]):not(:disabled) {",
        "  background-color: var(--agy-wp-accent) !important;",
        "  color: #ffffff !important;",
        "  box-shadow: 0 4px 14px var(--agy-wp-accent-glow) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='send-button']:not(:disabled):hover,",
        "html[data-agy-wallpaper-active='true'] button[data-tooltip-id='input-send-button-send-tooltip']:not([aria-label*='Cancel' i]):not(:disabled):hover {",
        "  box-shadow: 0 6px 18px var(--agy-wp-accent-glow) !important;",
        "  transform: translateY(-0.5px);",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='send-button']:not(:disabled) svg,",
        "html[data-agy-wallpaper-active='true'] button[data-tooltip-id='input-send-button-send-tooltip']:not([aria-label*='Cancel' i]):not(:disabled) svg {",
        "  color: #ffffff !important;",
        "  fill: #ffffff !important;",
        "}",

        /* 精致三段极光流光滚动条 & 对话回溯圆点 */
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'] [data-testid='overlay-scrollbar-thumb'] {",
        "  background-color: var(--agy-wp-accent-soft) !important;",
        "  border-radius: 999px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='vertical'][data-expanded='true'] [data-testid='overlay-scrollbar-thumb'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='vertical'][data-hovered='true'] [data-testid='overlay-scrollbar-thumb'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='vertical'][data-dragging='true'] [data-testid='overlay-scrollbar-thumb'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='vertical']:hover [data-testid='overlay-scrollbar-thumb'] {",
        "  background-color: transparent !important;",
        "  background-image: var(--agy-wp-scroll-grad-v) !important;",
        "  box-shadow: 0 0 8px var(--agy-wp-accent-glow) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='horizontal'][data-expanded='true'] [data-testid='overlay-scrollbar-thumb'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='horizontal'][data-hovered='true'] [data-testid='overlay-scrollbar-thumb'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='horizontal'][data-dragging='true'] [data-testid='overlay-scrollbar-thumb'],",
        "html[data-agy-wallpaper-active='true'] [data-testid='overlay-scrollbar'][data-orientation='horizontal']:hover [data-testid='overlay-scrollbar-thumb'] {",
        "  background-color: transparent !important;",
        "  background-image: var(--agy-wp-scroll-grad-h) !important;",
        "  box-shadow: 0 0 8px var(--agy-wp-accent-glow) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] .md-table-scroll::-webkit-scrollbar-thumb {",
        "  background: var(--agy-wp-accent-soft) !important;",
        "  border-radius: 999px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] .md-table-scroll::-webkit-scrollbar-thumb:hover {",
        "  background: var(--agy-wp-scroll-grad-h) !important;",
        "}",
        /* ── 左侧对话星轨（模型色点 + 右键金星收藏 + macOS Dock 波浪磁吸放大，120fps 纯 GPU） ── */
        "[data-testid='conversation-navigator'] [data-testid='conversation-navigator-turn'] > span,",
        "[data-testid='conversation-navigator'] [data-testid='conversation-navigator-group'] > span {",
        "  will-change: transform;",
        "  transform: translate3d(var(--agy-wave-x, 0px), 0, 0) scale(var(--agy-wave-s, 1)) !important;",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease, box-shadow 0.2s ease, filter 0.16s ease !important;",
        "}",
        "[data-testid='conversation-navigator'].is-waving [data-testid='conversation-navigator-turn'] > span,",
        "[data-testid='conversation-navigator'].is-waving [data-testid='conversation-navigator-group'] > span {",
        "  transition: transform 0.06s linear, background-color 0.2s ease, box-shadow 0.2s ease !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='conversation-navigator-turn'] > span,",
        "html[data-agy-wallpaper-active='true'] [data-testid='conversation-navigator-group'] > span {",
        "  background-color: var(--agy-nav-color, var(--agy-wp-accent-soft)) !important;",
        "}",
        "[data-testid='conversation-navigator-turn'][data-agy-nav-model='true'] > span {",
        "  background-color: var(--agy-nav-color) !important;",
        "  box-shadow: 0 0 5px var(--agy-nav-glow, rgba(167, 139, 250, 0.55)) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-testid='conversation-navigator-turn'][data-active='true'] > span,",
        "html[data-agy-wallpaper-active='true'] [data-testid='conversation-navigator-turn']:hover > span {",
        "  background-image: var(--agy-wp-scroll-grad-h) !important;",
        "  box-shadow: 0 0 8px var(--agy-nav-glow, var(--agy-wp-accent-glow)) !important;",
        "}",
        /* 右键星标收藏楼层：发光金色菱星钻 ✦ */
        "[data-testid='conversation-navigator-turn'][data-agy-starred='true'] > span,",
        "[data-testid='conversation-navigator-group'][data-agy-starred='true'] > span {",
        "  background: linear-gradient(135deg, #fef08a 0%, #facc15 55%, #f59e0b 100%) !important;",
        "  border-radius: 2px !important;",
        "  box-shadow: 0 0 10px rgba(250, 204, 21, 0.92), 0 0 3px #ffffff !important;",
        "  transform: translate3d(var(--agy-wave-x, 0px), 0, 0) scale(calc(var(--agy-wave-s, 1) * 1.28)) rotate(45deg) !important;",
        "}",

        /* Markdown 引用块与告警框：左侧主题色竖条 + 柔光半透底色 */
        "html[data-agy-wallpaper-active='true'] [data-markdown-root] blockquote:not(.markdown-alert) {",
        "  background: linear-gradient(90deg, var(--agy-wp-quote-bg) 0%, transparent 100%) !important;",
        "  border-left: 3.5px solid var(--agy-wp-accent) !important;",
        "  border-top: 1px solid var(--agy-wp-border) !important;",
        "  border-right: 1px solid var(--agy-wp-border) !important;",
        "  border-bottom: 1px solid var(--agy-wp-border) !important;",
        "  border-radius: 0 10px 10px 0 !important;",
        "  padding: 10px 16px !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] [data-markdown-root] .markdown-alert {",
        "  background-color: var(--agy-wp-bubble-bg) !important;",
        "  border-top: 1px solid var(--agy-wp-border) !important;",
        "  border-right: 1px solid var(--agy-wp-border) !important;",
        "  border-bottom: 1px solid var(--agy-wp-border) !important;",
        "  border-radius: 0 10px 10px 0 !important;",
        "}",

        /* 深色终端高对比 ANSI 16 色板（WCAG ≥ 4.55:1，代码输出更清晰亮眼） */
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-0 { color: #94a3b8 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-1 { color: #f87171 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-2 { color: #4ade80 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-3 { color: #fbbf24 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-4 { color: #60a5fa !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-5 { color: #c084fc !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-6 { color: #2dd4bf !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-7 { color: #e2e8f0 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-8 { color: #94a3b8 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-9 { color: #fca5a5 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-10 { color: #86efac !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-11 { color: #fde047 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-12 { color: #93c5fd !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-13 { color: #d8b4fe !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-14 { color: #5eead4 !important; }",
        "html[data-agy-wallpaper-active='true'] body.dark [data-testid='terminal-active'] .xterm .xterm-fg-15 { color: #f8fafc !important; }",

        /* 看图弹窗精致微光胶囊（不动原生定位与层级） */
        "html[data-agy-wallpaper-active='true'] [data-testid='media-modal-header'] > div,",
        "html[data-agy-wallpaper-active='true'] [data-testid='media-modal-zoom-controls'] {",
        "  border: 1px solid var(--agy-wp-accent-border) !important;",
        "  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36) !important;",
        "}",

        /* ── 顶栏壁纸入口胶囊按钮（显式 no-drag，适配 v2.39+ 标题栏拖拽区避免吞掉点击） ── */
        "#" + BTN_WRAP_ID + " {",
        "  position: relative;",
        "  display: inline-flex;",
        "  align-items: center;",
        "  margin-right: 6px;",
        "  flex: 0 0 auto;",
        "  user-select: none;",
        "  -webkit-app-region: no-drag !important;",
        "  app-region: no-drag !important;",
        "}",
        "#agy-wallpaper-btn {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  gap: 5px;",
        "  height: 28px;",
        "  padding: 0 11px;",
        "  border-radius: 999px;",
        "  font-size: 12.5px;",
        "  font-weight: 500;",
        "  line-height: 1;",
        "  cursor: pointer;",
        "  outline: none;",
        "  white-space: nowrap;",
        "  font-family: inherit;",
        "  -webkit-app-region: no-drag !important;",
        "  app-region: no-drag !important;",
        "  transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s cubic-bezier(0.22, 1, 0.36, 1);",
        "  color: var(--agy-wp-ui-fg, #e5e7eb);",
        "  background: var(--agy-wp-ui-btn-bg, rgba(255,255,255,0.08));",
        "  border: 1px solid var(--agy-wp-ui-border, rgba(255,255,255,0.14));",
        "}",
        "#agy-wallpaper-btn * { -webkit-app-region: no-drag !important; app-region: no-drag !important; }",
        "#agy-wallpaper-btn:hover { background: var(--agy-wp-ui-btn-hover, rgba(255,255,255,0.16)); }",
        "#agy-wallpaper-btn:active { transform: scale(0.96); }",

        /* ── Apple 风格浮窗面板（无高开销重模糊，保证面板内 120fps 跟手） ── */
        "#" + PANEL_ID + " {",
        "  position: fixed;",
        "  width: 348px;",
        "  max-height: min(640px, calc(100vh - 64px));",
        "  display: flex;",
        "  flex-direction: column;",
        "  visibility: hidden;",
        "  opacity: 0;",
        "  pointer-events: none;",
        "  transform: translate3d(0, -10px, 0) scale(0.96);",
        "  transform-origin: top right;",
        "  will-change: transform, opacity;",
        "  transition: opacity 0.16s cubic-bezier(0.2, 0, 0, 1), transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0.22s;",
        "  border-radius: 18px;",
        "  overflow: hidden;",
        "  z-index: 99990;",
        "  -webkit-app-region: no-drag !important;",
        "  app-region: no-drag !important;",
        "  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif;",
        "  color: var(--agy-wp-panel-fg, #f5f5f7);",
        "  background: var(--agy-wp-panel-bg, rgba(22, 24, 32, 0.96));",
        "  border: 1px solid var(--agy-wp-panel-border, rgba(255,255,255,0.14));",
        "  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.56), 0 4px 14px rgba(0, 0, 0, 0.3), inset 0 1px 0 var(--agy-wp-specular, rgba(255,255,255,0.08));",
        "  user-select: none;",
        "  contain: layout style paint;",
        "}",
        "html[data-agy-wallpaper-active='true'] #" + PANEL_ID + " {",
        "  background-color: var(--agy-pop-bg, rgba(7, 9, 17, 0.96)) !important;",
        "  background-image: radial-gradient(1.3px 1.3px at 16% 14%, rgba(255, 255, 255, 0.48) 50%, transparent 100%), radial-gradient(1px 1px at 86% 18%, var(--agy-pop-star1, rgba(196, 181, 253, 0.52)) 50%, transparent 100%), radial-gradient(1.2px 1.2px at 78% 76%, var(--agy-pop-star2, rgba(125, 211, 252, 0.42)) 50%, transparent 100%), radial-gradient(1px 1px at 24% 84%, rgba(255, 255, 255, 0.34) 50%, transparent 100%), radial-gradient(100% 52% at 88% 2%, var(--agy-pop-nebula1, rgba(99, 102, 241, 0.18)) 0%, transparent 62%), radial-gradient(90% 48% at 10% 98%, var(--agy-pop-nebula2, rgba(45, 212, 191, 0.12)) 0%, transparent 60%), linear-gradient(160deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0.01) 50%, rgba(255, 255, 255, 0.02) 100%) !important;",
        "  border: 1px solid var(--agy-pop-border, rgba(255, 255, 255, 0.18)) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 -1px 0 rgba(255, 255, 255, 0.06), 0 26px 64px rgba(0, 0, 0, 0.72), 0 0 26px var(--agy-pop-glow, rgba(99, 102, 241, 0.14)) !important;",
        "}",
        "html[data-agy-wallpaper-active='true'] body:not(.dark):not(.dark-theme):not(.theme-dark) #" + PANEL_ID + " {",
        "  background-color: color-mix(in srgb, var(--agy-wp-accent) 8%, rgba(255, 255, 255, 0.97)) !important;",
        "  background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.98) 0%, rgba(255, 255, 255, 0.84) 55%, rgba(248, 250, 252, 0.80) 100%) !important;",
        "  border-color: rgba(255, 255, 255, 0.94) !important;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 1), 0 20px 52px rgba(15, 23, 42, 0.16) !important;",
        "}",
        "#" + PANEL_ID + " button:focus { outline: none !important; }",
        "#" + PANEL_ID + " button:focus:not(:focus-visible) { box-shadow: none; }",
        /* 控制中心分组玻璃卡片 & 迷你开机实时预览舞台 */
        ".agy-wp-body > * {",
        "  flex-shrink: 0;",
        "}",
        ".agy-cc-card {",
        "  display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;",
        "  padding: 10px 11px; border-radius: 13px;",
        "  background: rgba(255, 255, 255, 0.055);",
        "  border: 1px solid rgba(255, 255, 255, 0.10);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);",
        "}",
        "body:not(.dark):not(.dark-theme):not(.theme-dark) .agy-cc-card {",
        "  background: rgba(15, 23, 42, 0.035);",
        "  border-color: rgba(15, 23, 42, 0.08);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);",
        "}",
        ".agy-wp-subtabs {",
        "  display: grid; grid-template-columns: 1fr 1fr; gap: 3px; padding: 2.5px;",
        "  border-radius: 9px; background: var(--agy-wp-subtle-bg, rgba(255,255,255,0.06));",
        "}",
        ".agy-boot-mini-stage {",
        "  position: relative; width: 100%; height: 124px; border-radius: 14px; overflow: hidden;",
        "  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;",
        "  border: 1px solid rgba(255, 255, 255, 0.24);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42), 0 10px 26px rgba(0, 0, 0, 0.26);",
        "  cursor: pointer; transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);",
        "}",
        ".agy-boot-mini-stage:hover { transform: scale(1.012); }",
        ".agy-boot-mini-stage:active { transform: scale(0.988); }",
        ".agy-boot-mini-hello {",
        "  position: relative; z-index: 2; width: 156px; height: auto;",
        "  filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.24));",
        "}",
        ".agy-boot-mini-custom {",
        "  position: relative; z-index: 2; max-width: 88%; padding: 0 8px;",
        "  font-family: 'Segoe Script', 'Snell Roundhand', 'SF Pro Display', 'PingFang SC', 'Microsoft YaHei', sans-serif;",
        "  font-size: 26px; font-weight: 600; color: #ffffff; text-align: center;",
        "  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
        "  text-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);",
        "}",
        ".agy-boot-mini-badge {",
        "  position: relative; z-index: 2; font-size: 9px; letter-spacing: 0.22em;",
        "  padding: 2px 9px 2px 11px; border-radius: 999px; color: rgba(255, 255, 255, 0.90);",
        "  background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.28);",
        "}",
        ".agy-boot-cta-btn {",
        "  width: 100%; height: 34px; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 48%, rgba(255,255,255,0.28));",
        "  background: linear-gradient(155deg, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 42%, rgba(255,255,255,0.16)) 0%, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 26%, rgba(15,23,42,0.22)) 100%);",
        "  color: #ffffff; font-size: 12.5px; font-weight: 600; cursor: pointer;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.44), 0 6px 18px var(--agy-wp-accent-glow, rgba(56,189,248,0.28));",
        "  transition: transform 0.14s ease, filter 0.14s ease;",
        "}",
        ".agy-boot-cta-btn:hover { filter: brightness(1.08); transform: translateY(-0.5px); }",
        ".agy-boot-cta-btn:active { transform: scale(0.98); }",
        /* ✨ 特效页：顶部实时迷你特效舞台 + 流光渐变色卡瓷砖 */
        ".agy-fx-mini-stage {",
        "  position: relative; width: 100%; padding: 14px 14px 12px; border-radius: 14px; overflow: hidden;",
        "  background: radial-gradient(ellipse 90% 80% at 20% 20%, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 26%, rgba(12, 18, 32, 0.88)) 0%, rgba(8, 12, 22, 0.92) 100%);",
        "  border: 1px solid rgba(255, 255, 255, 0.18);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 8px 22px rgba(0, 0, 0, 0.24);",
        "}",
        ".agy-fx-mini-composer {",
        "  position: relative; border-radius: 12px; padding: 9px 11px 8px;",
        "  background: linear-gradient(180deg, rgba(255, 255, 255, 0.11) 0%, rgba(10, 16, 28, 0.56) 100%);",
        "  border: 1.5px solid var(--agy-fx-border, rgba(255, 255, 255, 0.26));",
        "  box-shadow: var(--agy-fx-shadow, 0 6px 18px rgba(0, 0, 0, 0.28));",
        "  display: flex; flex-direction: column; gap: 7px;",
        "}",
        ".agy-fx-mini-composer[data-glow='google']::before,",
        ".agy-fx-mini-composer[data-glow='gemini']::before {",
        "  content: ''; position: absolute; inset: -1.5px; border-radius: 12px; padding: 2px;",
        "  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);",
        "  -webkit-mask-composite: xor; mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); mask-composite: exclude;",
        "  pointer-events: none; animation: agyGoogleRingSpin 4.2s linear infinite;",
        "}",
        ".agy-fx-mini-composer[data-glow='google']::before { background: conic-gradient(from var(--agy-g-angle), #4285f4, #34a853, #fbbc05, #ea4335, #4285f4); }",
        ".agy-fx-mini-composer[data-glow='gemini']::before { background: conic-gradient(from var(--agy-g-angle), #4285f4, #38bdf8, #9b72cb, #d96570, #4285f4); }",
        ".agy-fx-mini-top { display: flex; align-items: center; justify-content: space-between; font-size: 11px; color: rgba(255,255,255,0.62); }",
        ".agy-fx-mini-season-tag { font-size: 10px; padding: 1px 7px; border-radius: 999px; background: rgba(255,255,255,0.12); color: rgba(255,255,255,0.88); }",
        ".agy-fx-mini-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; }",
        ".agy-fx-mini-pill { font-size: 10px; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.16); color: rgba(255,255,255,0.85); }",
        ".agy-fx-mini-bar {",
        "  position: relative; width: 92px; height: 16px; border-radius: 999px; overflow: hidden;",
        "  background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.22);",
        "}",
        ".agy-fx-mini-bar-fill {",
        "  position: absolute; left: 0; top: 0; bottom: 0; width: 72%; border-radius: 999px;",
        "  background: var(--agy-fx-bar-grad, linear-gradient(90deg, #3b82f6, #bae6fd));",
        "  box-shadow: 0 0 10px var(--agy-fx-bar-glow, rgba(96, 165, 250, 0.55));",
        "}",
        ".agy-fx-mini-bar-knob {",
        "  position: absolute; top: 50%; left: 72%; width: 13px; height: 13px; border-radius: 50%;",
        "  background: #ffffff; transform: translate(-50%, -50%);",
        "  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);",
        "}",
        ".agy-fx-tile-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }",
        ".agy-fx-tile {",
        "  position: relative; height: 32px; border-radius: 9px; border: 1px solid rgba(255, 255, 255, 0.14);",
        "  cursor: pointer; font-size: 11.5px; font-weight: 500; color: rgba(255, 255, 255, 0.92);",
        "  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.42); display: inline-flex; align-items: center; justify-content: center; gap: 4px;",
        "  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s ease, box-shadow 0.15s ease, filter 0.15s ease;",
        "}",
        ".agy-fx-tile:hover { transform: translateY(-1px); filter: brightness(1.10); border-color: rgba(255, 255, 255, 0.36); }",
        ".agy-fx-tile:active { transform: scale(0.96); }",
        ".agy-fx-tile.is-active {",
        "  border-color: #ffffff !important; color: #ffffff !important; font-weight: 600;",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 0 0 1.5px rgba(255, 255, 255, 0.38), 0 4px 14px rgba(0, 0, 0, 0.30);",
        "}",
        "html[data-agy-wallpaper-active='true'] #" + PANEL_ID + " .agy-wp-pill-btn {",
        "  border-radius: 999px;",
        "  background: linear-gradient(155deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.04) 100%);",
        "  border-color: rgba(255, 255, 255, 0.20);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34);",
        "}",
        "html[data-agy-wallpaper-active='true'] #" + PANEL_ID + " .agy-wp-pill-btn:hover {",
        "  background: var(--agy-wp-row-active);",
        "  border-color: rgba(255, 255, 255, 0.36);",
        "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.52), 0 0 12px var(--agy-wp-accent-glow);",
        "}",
        "#" + PANEL_ID + ".is-open { visibility: visible; opacity: 1; pointer-events: auto; transform: translate3d(0, 0, 0) scale(1); transition: opacity 0.18s cubic-bezier(0.2, 0, 0, 1), transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0s; }",
        "@keyframes agyWpPopIn {",
        "  from { opacity: 0; transform: translate3d(0, -6px, 0) scale(0.98); }",
        "  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }",
        "}",
        ".agy-wp-header {",
        "  display: flex;",
        "  align-items: center;",
        "  justify-content: space-between;",
        "  padding: 13px 14px 10px;",
        "  border-bottom: 1px solid var(--agy-wp-panel-border, rgba(255,255,255,0.1));",
        "}",
        ".agy-wp-title {",
        "  display: flex;",
        "  align-items: center;",
        "  gap: 7px;",
        "  font-size: 13px;",
        "  font-weight: 600;",
        "  letter-spacing: -0.01em;",
        "}",
        ".agy-wp-header-actions { display: flex; align-items: center; gap: 6px; }",
        ".agy-wp-pill-btn {",
        "  height: 25px;",
        "  padding: 0 9px;",
        "  border-radius: 7px;",
        "  font-size: 11.5px;",
        "  font-weight: 500;",
        "  cursor: pointer;",
        "  outline: none;",
        "  border: 1px solid var(--agy-wp-panel-border, rgba(255,255,255,0.13));",
        "  background: var(--agy-wp-subtle-bg, rgba(255,255,255,0.06));",
        "  color: inherit;",
        "  transition: background 0.14s ease, transform 0.12s ease;",
        "}",
        ".agy-wp-pill-btn:hover { background: var(--agy-wp-subtle-hover, rgba(255,255,255,0.14)); }",
        ".agy-wp-pill-btn:active { transform: scale(0.96); }",
        ".agy-wp-close {",
        "  width: 24px; height: 24px; border-radius: 7px; border: none; outline: none;",
        "  background: transparent; color: inherit; opacity: 0.68; cursor: pointer;",
        "  font-size: 16px; line-height: 1; display: inline-flex; align-items: center; justify-content: center;",
        "  transition: opacity 0.12s ease, background 0.12s ease;",
        "}",
        ".agy-wp-close:hover { opacity: 1; background: var(--agy-wp-subtle-hover, rgba(255,255,255,0.12)); }",

        /* Apple Segmented Control Tabs（4 分区控制中心） */
        ".agy-wp-tabs {",
        "  display: grid;",
        "  grid-template-columns: repeat(4, 1fr);",
        "  gap: 3px;",
        "  margin: 10px 12px 4px;",
        "  padding: 3px;",
        "  border-radius: 10px;",
        "  background: var(--agy-wp-subtle-bg, rgba(255,255,255,0.06));",
        "}",
        ".agy-wp-tab {",
        "  height: 26px;",
        "  border-radius: 7px;",
        "  border: none;",
        "  outline: none;",
        "  background: transparent;",
        "  color: inherit;",
        "  opacity: 0.72;",
        "  font-size: 12px;",
        "  font-weight: 500;",
        "  cursor: pointer;",
        "  transition: background 0.16s ease, opacity 0.16s ease, box-shadow 0.16s ease;",
        "}",
        ".agy-wp-tab.is-active {",
        "  opacity: 1;",
        "  font-weight: 600;",
        "  background: var(--agy-wp-seg-active, rgba(255,255,255,0.14));",
        "  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);",
        "}",

        ".agy-wp-body {",
        "  padding: 8px 13px 13px;",
        "  overflow-y: auto;",
        "  display: flex;",
        "  flex-direction: column;",
        "  gap: 11px;",
        "  scrollbar-width: thin;",
        "}",

        ".agy-wp-dropzone {",
        "  border: 1.5px dashed rgba(10, 132, 255, 0.5);",
        "  border-radius: 11px;",
        "  padding: 12px 10px;",
        "  text-align: center;",
        "  cursor: pointer;",
        "  background: rgba(10, 132, 255, 0.07);",
        "  transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;",
        "}",
        ".agy-wp-dropzone:hover, .agy-wp-dropzone.is-dragover {",
        "  background: rgba(10, 132, 255, 0.15);",
        "  border-color: #0a84ff;",
        "}",
        ".agy-wp-dropzone:active { transform: scale(0.99); }",
        ".agy-wp-drop-title { font-size: 12.5px; font-weight: 600; color: #3898ff; }",
        ".agy-wp-drop-sub { font-size: 11px; opacity: 0.66; margin-top: 3px; }",
        ".agy-wp-toolbar-row { display: flex; align-items: center; gap: 6px; }",
        ".agy-wp-toolbar-row .agy-wp-pill-btn { flex: 1; height: 27px; font-size: 11.5px; }",

        ".agy-wp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }",
        ".agy-wp-card {",
        "  position: relative;",
        "  aspect-ratio: 16 / 10;",
        "  border-radius: 10px;",
        "  overflow: hidden;",
        "  cursor: pointer;",
        "  border: 1.5px solid var(--agy-wp-panel-border, rgba(255,255,255,0.12));",
        "  background: rgba(128, 128, 128, 0.14);",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s ease, box-shadow 0.15s ease;",
        "}",
        ".agy-wp-card:hover { transform: translateY(-1px) scale(1.015); border-color: rgba(10,132,255,0.7); }",
        ".agy-wp-card:active { transform: scale(0.97); }",
        ".agy-wp-card.is-selected {",
        "  border-color: var(--agy-wp-accent, #0a84ff);",
        "  box-shadow: 0 0 0 2px color-mix(in srgb, var(--agy-wp-accent, #0a84ff) 40%, transparent);",
        "}",
        ".agy-wp-card-bg { position: absolute; inset: 0; background-size: cover; background-position: center; }",
        ".agy-wp-card-label {",
        "  position: absolute; left: 0; right: 0; bottom: 0; padding: 12px 6px 4px;",
        "  font-size: 10.5px; font-weight: 500; color: #fff;",
        "  text-shadow: 0 1px 2px rgba(0,0,0,0.85);",
        "  background: linear-gradient(to top, rgba(0,0,0,0.74), transparent);",
        "  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
        "}",
        ".agy-wp-card-del {",
        "  position: absolute; top: 4px; right: 4px; width: 18px; height: 18px; border-radius: 999px;",
        "  border: none; background: rgba(0,0,0,0.68); color: #fff; font-size: 12px; line-height: 1;",
        "  cursor: pointer; opacity: 0; display: flex; align-items: center; justify-content: center;",
        "  transition: opacity 0.14s ease, background 0.14s ease;",
        "}",
        ".agy-wp-card:hover .agy-wp-card-del { opacity: 1; }",
        ".agy-wp-card-del:hover { background: #ff453a; }",
        ".agy-wp-empty { font-size: 11.5px; opacity: 0.65; text-align: center; padding: 10px 4px; }",

        /* ── Apple macOS Sequoia / iOS 风格超丝滑物理滑块 ── */
        ".agy-wp-controls {",
        "  display: flex; flex-direction: column; gap: 11px;",
        "  padding-top: 10px;",
        "  border-top: 1px solid var(--agy-wp-panel-border, rgba(255,255,255,0.1));",
        "}",
        ".agy-aslider-wrap { display: flex; flex-direction: column; gap: 4px; }",
        ".agy-aslider-head {",
        "  display: flex; justify-content: space-between; align-items: center;",
        "  font-size: 12px; letter-spacing: -0.01em;",
        "}",
        ".agy-aslider-label { opacity: 0.9; font-weight: 500; }",
        ".agy-aslider-val {",
        "  font-size: 11.5px;",
        "  font-variant-numeric: tabular-nums;",
        "  opacity: 0.66;",
        "  transition: opacity 0.15s ease, color 0.15s ease, transform 0.15s ease;",
        "}",
        ".agy-aslider-wrap.is-dragging .agy-aslider-val {",
        "  opacity: 1;",
        "  color: #3898ff;",
        "  font-weight: 600;",
        "}",
        ".agy-aslider {",
        "  position: relative;",
        "  height: 22px;",
        "  display: flex;",
        "  align-items: center;",
        "  cursor: pointer;",
        "  touch-action: none;",
        "  outline: none;",
        "}",
        ".agy-aslider-track {",
        "  position: relative;",
        "  width: 100%;",
        "  height: 6px;",
        "  border-radius: 999px;",
        "  overflow: hidden;",
        "  background: var(--agy-wp-track-bg, rgba(255, 255, 255, 0.14));",
        "  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.24);",
        "  transition: height 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease;",
        "}",
        ".agy-aslider:hover .agy-aslider-track,",
        ".agy-aslider-wrap.is-dragging .agy-aslider-track {",
        "  height: 7px;",
        "  background: var(--agy-wp-track-hover, rgba(255, 255, 255, 0.20));",
        "}",
        ".agy-aslider-fill {",
        "  position: absolute;",
        "  inset: 0;",
        "  border-radius: 999px;",
        "  background: linear-gradient(90deg, #0a84ff 0%, #5ac8fa 100%);",
        "  transform-origin: left center;",
        "  transform: scaleX(0);",
        "  will-change: transform;",
        "}",
        ".agy-aslider.is-gliding .agy-aslider-fill {",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);",
        "}",
        ".agy-aslider-thumb {",
        "  position: absolute;",
        "  top: 50%;",
        "  left: 0;",
        "  width: 18px;",
        "  height: 18px;",
        "  border-radius: 999px;",
        "  background: #ffffff;",
        "  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.38), 0 0.5px 1.5px rgba(0, 0, 0, 0.25), 0 0 0 0.5px rgba(0, 0, 0, 0.08);",
        "  transform: translate3d(0px, -50%, 0) scale(1);",
        "  will-change: transform;",
        "  pointer-events: none;",
        "  transition: box-shadow 0.18s ease;",
        "}",
        ".agy-aslider.is-gliding .agy-aslider-thumb {",
        "  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease;",
        "}",
        ".agy-aslider:hover .agy-aslider-thumb {",
        "  box-shadow: 0 3px 9px rgba(0, 0, 0, 0.42), 0 0 0 3px rgba(10, 132, 255, 0.18);",
        "}",
        ".agy-aslider-wrap.is-dragging .agy-aslider-thumb {",
        "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.48), 0 0 0 5px rgba(10, 132, 255, 0.26);",
        "}",

        /* Apple Segmented Fit Row */
        ".agy-wp-fit-row {",
        "  display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px;",
        "  padding: 3px; border-radius: 9px;",
        "  background: var(--agy-wp-subtle-bg, rgba(255,255,255,0.06));",
        "}",
        ".agy-wp-glow-row {",
        "  display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px;",
        "  padding: 3px; border-radius: 9px;",
        "  background: var(--agy-wp-subtle-bg, rgba(255,255,255,0.06));",
        "}",
        ".agy-wp-glow-dot {",
        "  display: inline-block; width: 8px; height: 8px; border-radius: 999px;",
        "  margin-right: 4px; vertical-align: -0.5px;",
        "}",
        ".agy-wp-fit-btn {",
        "  height: 24px; border-radius: 6px; font-size: 11px; cursor: pointer;",
        "  border: none; outline: none; background: transparent; color: inherit; opacity: 0.72;",
        "  transition: background 0.14s ease, opacity 0.14s ease;",
        "}",
        ".agy-wp-fit-btn:hover { opacity: 0.95; }",
        ".agy-wp-fit-btn.is-active {",
        "  opacity: 1;",
        "  background: var(--agy-wp-seg-active, rgba(255,255,255,0.15));",
        "  box-shadow: 0 1px 3px rgba(0,0,0,0.2);",
        "  font-weight: 600;",
        "}",
        ".agy-wp-status {",
        "  font-size: 11px; opacity: 0.66; display: flex;",
        "  justify-content: space-between; align-items: center; padding-top: 2px;",
        "}"
      ].join("\n");
    }

    function ensureStyleAndBackdrop() {
      var styleEl = document.getElementById(STYLE_ID);
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = STYLE_ID;
        styleEl.textContent = buildStaticCss();
        (document.head || document.documentElement).appendChild(styleEl);
      }

      var backdrop = document.getElementById(BACKDROP_ID);
      if (!backdrop && document.body) {
        backdrop = document.createElement("div");
        backdrop.id = BACKDROP_ID;
        backdrop.setAttribute("data-ag-localization-skip", "true");
        backdrop.setAttribute("aria-hidden", "true");

        var canvas = document.createElement("canvas");
        canvas.id = "agy-wallpaper-canvas";
        canvas.setAttribute("data-ag-localization-skip", "true");

        var gifLayer = document.createElement("div");
        gifLayer.id = "agy-wallpaper-gif";
        gifLayer.setAttribute("data-ag-localization-skip", "true");

        var scrimLayer = document.createElement("div");
        scrimLayer.id = "agy-wallpaper-scrim";
        scrimLayer.setAttribute("data-ag-localization-skip", "true");

        var plateBar = document.createElement("div");
        plateBar.id = "agy-wp-plate-bar";
        plateBar.className = "agy-wp-plate";
        plateBar.setAttribute("data-ag-localization-skip", "true");

        var plateSidebar = document.createElement("div");
        plateSidebar.id = "agy-wp-plate-sidebar";
        plateSidebar.className = "agy-wp-plate";
        plateSidebar.setAttribute("data-ag-localization-skip", "true");

        var plateMain = document.createElement("div");
        plateMain.id = "agy-wp-plate-main";
        plateMain.className = "agy-wp-plate";
        plateMain.setAttribute("data-ag-localization-skip", "true");

        backdrop.appendChild(canvas);
        backdrop.appendChild(gifLayer);
        backdrop.appendChild(scrimLayer);
        backdrop.appendChild(plateBar);
        backdrop.appendChild(plateSidebar);
        backdrop.appendChild(plateMain);
        document.body.insertBefore(backdrop, document.body.firstChild);
      }
      return backdrop;
    }

    // ── 预烘焙 Canvas 壁纸渲染器（零实时 GPU blur，保障全站 120fps） ──────────────
    function getDecodedImage(dataUrl) {
      if (!dataUrl) return Promise.resolve(null);
      var cached = decodedImgCache.get(dataUrl);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        return Promise.resolve(cached);
      }
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          decodedImgCache.set(dataUrl, img);
          resolve(img);
        };
        img.onerror = function () { resolve(null); };
        img.src = dataUrl;
      });
    }

    function drawGradientPreset(ctx, w, h, preset, dark) {
      var spec = dark ? preset.darkStops : preset.lightStops;
      if (!spec) return;
      var lg = ctx.createLinearGradient(0, 0, w, h);
      lg.addColorStop(0, spec.base[0]);
      lg.addColorStop(0.5, spec.base[1]);
      lg.addColorStop(1, spec.base[2]);
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, h);

      var maxR = Math.max(w, h);
      for (var i = 0; i < spec.blobs.length; i += 1) {
        var b = spec.blobs[i];
        var cx = b[0] * w;
        var cy = b[1] * h;
        var rad = b[2] * maxR;
        var rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        rg.addColorStop(0, b[3]);
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }
      if (preset.pattern === "artwork") {
        drawBoldArtworkOverlay(ctx, w, h, dark, preset);
      }
    }

    function drawBoldArtworkOverlay(ctx, w, h, dark, preset) {
      ctx.save();
      var variant = (preset && preset.artVariant) || "eclipse";
      var u = Math.min(w, h) / 1000;
      var dim = dark ? 1.0 : 0.42;

      function makeRng(seed) {
        var s = seed >>> 0;
        return function () {
          s = (s + 0x6D2B79F5) >>> 0;
          var t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      function drawStars(seed, count, maxYFrac, tintRgb) {
        var rnd = makeRng(seed);
        ctx.save();
        for (var i = 0; i < count; i += 1) {
          var sx = rnd() * w;
          var sy = rnd() * h * (maxYFrac || 1.0);
          var sr = (0.45 + Math.pow(rnd(), 2.8) * 1.9) * Math.max(0.75, u);
          var sa = (0.14 + Math.pow(rnd(), 1.9) * 0.72) * dim;
          var pick = rnd();
          ctx.fillStyle = pick > 0.78
            ? "rgba(" + (tintRgb || "186,230,253") + "," + sa.toFixed(3) + ")"
            : "rgba(255,255,255," + sa.toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
          if (sr > 1.75 * Math.max(0.75, u)) {
            ctx.strokeStyle = "rgba(255,255,255," + (sa * 0.42).toFixed(3) + ")";
            ctx.lineWidth = 0.7 * Math.max(0.75, u);
            ctx.beginPath();
            ctx.moveTo(sx - sr * 3.8, sy);
            ctx.lineTo(sx + sr * 3.8, sy);
            ctx.moveTo(sx, sy - sr * 3.8);
            ctx.lineTo(sx, sy + sr * 3.8);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      function addFlare(x, y, rad, cCore, cMid, cEdge) {
        var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, cCore);
        g.addColorStop(0.28, cMid);
        g.addColorStop(1, cEdge || "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      if (variant === "eclipse") {
        /* 1. 日冕黑洞 — Gargantua 相对论吸积盘与钻石环 */
        drawStars(1017, 260, 1.0, "255,220,170");
        var cx = w * 0.71;
        var cy = h * 0.45;
        var R = 175 * u;
        var tilt = -0.24;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        /* 远景温暖日冕光晕 */
        addFlare(cx, cy, R * 3.4, "rgba(255,190,100," + (0.28 * dim) + ")", "rgba(234,88,12," + (0.14 * dim) + ")");
        addFlare(cx - R * 0.7, cy - R * 0.35, R * 2.1, "rgba(255,232,175," + (0.22 * dim) + ")", "rgba(255,120,30," + (0.08 * dim) + ")");
        /* 冰蓝引力透镜外弧 */
        ctx.strokeStyle = "rgba(56,189,248," + (0.16 * dim) + ")";
        ctx.lineWidth = 2.2 * u;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.42, Math.PI * 0.9, Math.PI * 1.85);
        ctx.stroke();

        /* 吸积盘后半拱（上方被弯曲的光环） */
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        for (var k = 0; k < 22; k += 1) {
          var t = k / 21;
          var rx = R * (1.28 + t * 0.62);
          var ry = R * (1.06 + t * 0.42);
          var a = Math.sin(t * Math.PI) * 0.14 * dim;
          ctx.strokeStyle = t < 0.4
            ? "rgba(255,244,210," + a.toFixed(3) + ")"
            : "rgba(255,132,34," + (a * 0.9).toFixed(3) + ")";
          ctx.lineWidth = (5.5 - t * 3.2) * u;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.02, Math.PI * 1.98);
          ctx.stroke();
        }
        /* 下方弯曲微弱光弧 */
        for (var m = 0; m < 14; m += 1) {
          var tm = m / 13;
          ctx.strokeStyle = "rgba(255,120,28," + (Math.sin(tm * Math.PI) * 0.09 * dim).toFixed(3) + ")";
          ctx.lineWidth = (4.2 - tm * 2.2) * u;
          ctx.beginPath();
          ctx.ellipse(0, 0, R * (1.14 + tm * 0.36), R * (1.02 + tm * 0.28), 0, Math.PI * 0.05, Math.PI * 0.95);
          ctx.stroke();
        }
        /* 后半赤道吸积盘 */
        for (var b = 0; b < 32; b += 1) {
          var tb = b / 31;
          var brx = R * (1.35 + tb * 2.65);
          var bry = R * (0.20 + tb * 0.28);
          var ba = (1 - tb) * 0.16 * dim;
          ctx.strokeStyle = tb < 0.28
            ? "rgba(255,248,225," + ba.toFixed(3) + ")"
            : tb < 0.65
              ? "rgba(255,160,48," + ba.toFixed(3) + ")"
              : "rgba(194,54,22," + (ba * 0.85).toFixed(3) + ")";
          ctx.lineWidth = (7.5 - tb * 5.0) * u;
          ctx.beginPath();
          ctx.ellipse(0, 0, brx, bry, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        ctx.restore();

        /* 绝对漆黑事件视界 */
        ctx.fillStyle = "#010104";
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        /* 锐利光子环 + 钻石环闪耀 + 前景吸积盘 */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (var p = 0; p < 5; p += 1) {
          ctx.strokeStyle = p === 0
            ? "rgba(255,252,240," + (0.95 * dim) + ")"
            : "rgba(255,176,64," + ((0.42 - p * 0.08) * dim).toFixed(3) + ")";
          ctx.lineWidth = (1.8 + p * 3.8) * u;
          ctx.beginPath();
          ctx.arc(cx, cy, R + p * 1.2 * u, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        for (var f = 0; f < 38; f += 1) {
          var tf = f / 37;
          var frx = R * (1.28 + tf * 2.85);
          var fry = R * (0.19 + tf * 0.29);
          var fa = Math.pow(1 - tf, 1.15) * 0.22 * dim;
          ctx.strokeStyle = tf < 0.24
            ? "rgba(255,252,238," + fa.toFixed(3) + ")"
            : tf < 0.62
              ? "rgba(255,168,52," + fa.toFixed(3) + ")"
              : "rgba(220,62,24," + (fa * 0.9).toFixed(3) + ")";
          ctx.lineWidth = (6.8 - tf * 4.4) * u;
          ctx.beginPath();
          ctx.ellipse(0, 0, frx, fry, 0, 0, Math.PI);
          ctx.stroke();
        }
        /* 横向宽银幕变形镜头光斑 */
        var anam = ctx.createLinearGradient(-R * 4.8, 0, R * 3.8, 0);
        anam.addColorStop(0, "rgba(255,180,80,0)");
        anam.addColorStop(0.38, "rgba(255,220,145," + (0.26 * dim) + ")");
        anam.addColorStop(0.5, "rgba(255,255,245," + (0.58 * dim) + ")");
        anam.addColorStop(0.66, "rgba(255,160,60," + (0.24 * dim) + ")");
        anam.addColorStop(1, "rgba(255,120,40,0)");
        ctx.fillStyle = anam;
        ctx.fillRect(-R * 4.8, -3.5 * u, R * 8.6, 7 * u);
        ctx.restore();

        /* 左上角钻石环爆闪 */
        var dx = cx - R * 0.80;
        var dy = cy - R * 0.60;
        addFlare(dx, dy, R * 0.95, "rgba(255,255,255," + (0.95 * dim) + ")", "rgba(255,224,140," + (0.45 * dim) + ")");
        var fxG = ctx.createLinearGradient(dx - R * 1.15, dy, dx + R * 1.15, dy);
        fxG.addColorStop(0, "rgba(255,248,225,0)");
        fxG.addColorStop(0.5, "rgba(255,252,240," + (0.92 * dim) + ")");
        fxG.addColorStop(1, "rgba(255,248,225,0)");
        ctx.strokeStyle = fxG;
        ctx.lineWidth = 2.0 * u;
        ctx.beginPath();
        ctx.moveTo(dx - R * 1.15, dy);
        ctx.lineTo(dx + R * 1.15, dy);
        ctx.stroke();
        var fyG = ctx.createLinearGradient(dx, dy - R * 0.78, dx, dy + R * 0.78);
        fyG.addColorStop(0, "rgba(255,248,225,0)");
        fyG.addColorStop(0.5, "rgba(255,252,240," + (0.88 * dim) + ")");
        fyG.addColorStop(1, "rgba(255,248,225,0)");
        ctx.strokeStyle = fyG;
        ctx.lineWidth = 1.8 * u;
        ctx.beginPath();
        ctx.moveTo(dx, dy - R * 0.78);
        ctx.lineTo(dx, dy + R * 0.78);
        ctx.stroke();

        /* 飘散余烬光尘 */
        var rndE = makeRng(2049);
        for (var e = 0; e < 70; e += 1) {
          var ex = cx + (rndE() - 0.52) * R * 7.2;
          var ey = cy + (rndE() - 0.5) * R * 2.2;
          var er = (0.8 + rndE() * 2.2) * u;
          ctx.fillStyle = "rgba(255," + Math.round(140 + rndE() * 100) + ",70," + ((0.18 + rndE() * 0.45) * dim).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (variant === "prism") {
        /* 2. 棱镜碎光 — 极致 OLED 色散水晶三棱镜 */
        drawStars(3031, 140, 1.0, "196,181,253");
        var px = w * 0.58;
        var py = h * 0.49;
        var ps = 230 * u;
        var topV = [px - 10 * u, py - ps * 0.92];
        var leftV = [px - ps * 0.96, py + ps * 0.68];
        var rightV = [px + ps * 0.92, py + ps * 0.68];
        var hitL = [px - ps * 0.44, py - ps * 0.04];

        /* 左侧射入纯白激光束 */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (var bw = 5; bw >= 0; bw -= 1) {
          ctx.strokeStyle = bw === 0
            ? "rgba(255,255,255," + (0.96 * dim) + ")"
            : "rgba(186,230,253," + ((0.06 + (5 - bw) * 0.04) * dim).toFixed(3) + ")";
          ctx.lineWidth = (bw === 0 ? 3.2 : 6 + bw * 10) * u;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.57);
          ctx.lineTo(hitL[0], hitL[1]);
          ctx.stroke();
        }

        /* 右侧大胆展开的体积彩虹光谱扇 */
        var spec = [
          ["255,25,112", -0.58, -0.34],
          ["255,102,0", -0.38, -0.18],
          ["255,230,0", -0.22, -0.02],
          ["0,255,157", -0.06, 0.14],
          ["0,240,255", 0.08, 0.30],
          ["59,130,246", 0.24, 0.48],
          ["168,85,247", 0.40, 0.68]
        ];
        for (var si = 0; si < spec.length; si += 1) {
          var sc = spec[si];
          var startY1 = py - ps * 0.18 + si * 11 * u;
          var startY2 = startY1 + 26 * u;
          var startX = px + ps * (0.28 + si * 0.032);
          var endY1 = h * (0.44 + sc[1]);
          var endY2 = h * (0.44 + sc[2]);
          var sg = ctx.createLinearGradient(startX, (startY1 + startY2) * 0.5, w * 1.04, (endY1 + endY2) * 0.5);
          sg.addColorStop(0, "rgba(" + sc[0] + "," + (0.62 * dim) + ")");
          sg.addColorStop(0.55, "rgba(" + sc[0] + "," + (0.34 * dim) + ")");
          sg.addColorStop(1, "rgba(" + sc[0] + "," + (0.06 * dim) + ")");
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(startX, startY1);
          ctx.lineTo(w * 1.05, endY1);
          ctx.lineTo(w * 1.05, endY2);
          ctx.lineTo(startX + 12 * u, startY2);
          ctx.closePath();
          ctx.fill();

          /* 内部细丝光束 */
          ctx.strokeStyle = "rgba(" + sc[0] + "," + (0.72 * dim) + ")";
          ctx.lineWidth = 1.6 * u;
          ctx.beginPath();
          ctx.moveTo(hitL[0], hitL[1]);
          ctx.lineTo(startX + 6 * u, (startY1 + startY2) * 0.5);
          ctx.lineTo(w * 1.05, (endY1 + endY2) * 0.5);
          ctx.stroke();
        }
        ctx.restore();

        /* 3D 玻璃三棱镜主体 */
        var pg = ctx.createLinearGradient(leftV[0], topV[1], rightV[0], rightV[1]);
        pg.addColorStop(0, "rgba(255,255,255," + (0.16 * dim) + ")");
        pg.addColorStop(0.45, "rgba(20,24,48," + (0.48 * dim) + ")");
        pg.addColorStop(1, "rgba(139,92,246," + (0.20 * dim) + ")");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(topV[0], topV[1]);
        ctx.lineTo(leftV[0], leftV[1]);
        ctx.lineTo(rightV[0], rightV[1]);
        ctx.closePath();
        ctx.fill();

        /* 内部折射面与高光切面 */
        var inner = [px + ps * 0.08, py + ps * 0.24];
        ctx.fillStyle = "rgba(255,255,255," + (0.07 * dim) + ")";
        ctx.beginPath();
        ctx.moveTo(topV[0], topV[1]);
        ctx.lineTo(leftV[0], leftV[1]);
        ctx.lineTo(inner[0], inner[1]);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "rgba(224,242,254," + (0.92 * dim) + ")";
        ctx.lineWidth = 2.6 * u;
        ctx.beginPath();
        ctx.moveTo(topV[0], topV[1]);
        ctx.lineTo(leftV[0], leftV[1]);
        ctx.lineTo(rightV[0], rightV[1]);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = "rgba(0,245,255," + (0.55 * dim) + ")";
        ctx.lineWidth = 1.4 * u;
        ctx.beginPath();
        ctx.moveTo(topV[0], topV[1]);
        ctx.lineTo(inner[0], inner[1]);
        ctx.lineTo(rightV[0], rightV[1]);
        ctx.moveTo(leftV[0], leftV[1]);
        ctx.lineTo(inner[0], inner[1]);
        ctx.stroke();

        addFlare(hitL[0], hitL[1], 72 * u, "rgba(255,255,255," + (0.96 * dim) + ")", "rgba(0,245,255," + (0.42 * dim) + ")");
        addFlare(topV[0], topV[1], 44 * u, "rgba(255,255,255," + (0.85 * dim) + ")", "rgba(255,31,142," + (0.28 * dim) + ")");
        ctx.restore();
      } else if (variant === "crimson") {
        /* 3. 赤金流焰 — 炽烈绯红与 24K 流金 3D 丝绸波浪 */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var layers = [
          { count: 46, yBase: 0.72, amp1: 0.22, amp2: 0.14, c1: "#881337", c2: "#ff1e56", c3: "#ff6b35", spread: 210 * u, alpha: 0.18, lw: 3.8 },
          { count: 38, yBase: 0.56, amp1: 0.28, amp2: 0.18, c1: "#ff1e56", c2: "#ff5722", c3: "#ffd166", spread: 165 * u, alpha: 0.22, lw: 2.9 },
          { count: 24, yBase: 0.44, amp1: 0.20, amp2: 0.12, c1: "#ff9e2c", c2: "#ffd166", c3: "#fff3c4", spread: 92 * u, alpha: 0.28, lw: 1.8 }
        ];
        for (var li = 0; li < layers.length; li += 1) {
          var L = layers[li];
          var rg = ctx.createLinearGradient(0, h * 0.9, w, h * 0.08);
          rg.addColorStop(0, L.c1);
          rg.addColorStop(0.52, L.c2);
          rg.addColorStop(1, L.c3);
          ctx.strokeStyle = rg;
          for (var i = 0; i < L.count; i += 1) {
            var frac = i / (L.count - 1);
            var env = Math.sin(frac * Math.PI);
            ctx.globalAlpha = (0.25 + env * 0.75) * L.alpha * dim;
            ctx.lineWidth = (L.lw * (0.55 + env * 0.9)) * u;
            var off = (frac - 0.5) * L.spread;
            var phase = frac * 1.45 + li * 0.8;
            ctx.beginPath();
            var steps = 60;
            for (var s = 0; s <= steps; s += 1) {
              var sx = s / steps;
              var x = -w * 0.06 + sx * w * 1.12;
              var slope = (0.5 - sx) * h * 0.44;
              var wave1 = Math.sin(sx * Math.PI * 2.1 + phase) * h * L.amp1 * (0.65 + 0.5 * sx);
              var wave2 = Math.cos(sx * Math.PI * 3.6 - phase * 0.7) * h * L.amp2 * env;
              var y = h * L.yBase + slope + wave1 + wave2 + off;
              if (s === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        /* 右上流金高光爆发与火星粒子 */
        addFlare(w * 0.86, h * 0.16, 280 * u, "rgba(255,235,170," + (0.36 * dim) + ")", "rgba(255,120,30," + (0.14 * dim) + ")");
        var rndC = makeRng(5501);
        for (var c = 0; c < 95; c += 1) {
          var fx = rndC() * w;
          var fy = rndC() * h;
          var fr = (0.9 + rndC() * 2.8) * u;
          ctx.fillStyle = c % 3 === 0
            ? "rgba(255,238,173," + ((0.25 + rndC() * 0.65) * dim).toFixed(3) + ")"
            : "rgba(255,80,100," + ((0.20 + rndC() * 0.5) * dim).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(fx, fy, fr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (variant === "synthwave") {
        /* 4. 霓虹山海 — 赛博蒸汽波落日与 3D 透视激光网格 */
        var horizon = h * 0.64;
        drawStars(7717, 210, 0.62, "103,232,249");

        /* 天空地平线品红霞光 */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var skyGlow = ctx.createLinearGradient(0, horizon - 260 * u, 0, horizon);
        skyGlow.addColorStop(0, "rgba(255,42,133,0)");
        skyGlow.addColorStop(1, "rgba(255,42,133," + (0.36 * dim) + ")");
        ctx.fillStyle = skyGlow;
        ctx.fillRect(0, horizon - 260 * u, w, 260 * u);

        var sunX = w * 0.70;
        var sunY = horizon - 148 * u;
        var sunR = 195 * u;
        addFlare(sunX, sunY, sunR * 2.3, "rgba(255,140,80," + (0.42 * dim) + ")", "rgba(255,42,133," + (0.20 * dim) + ")");
        ctx.restore();

        /* 切片落日 */
        ctx.save();
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
        ctx.clip();
        var sunG = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
        sunG.addColorStop(0, "#fff3a1");
        sunG.addColorStop(0.32, "#ffaa2b");
        sunG.addColorStop(0.66, "#ff2e7e");
        sunG.addColorStop(1, "#a2006d");
        ctx.fillStyle = sunG;
        ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
        ctx.fillStyle = dark ? "#120526" : "#fdf2f8";
        var slices = [0.06, 0.20, 0.34, 0.48, 0.62, 0.75, 0.87];
        for (var sl = 0; sl < slices.length; sl += 1) {
          var sy = sunY + sunR * slices[sl];
          var sh = (3.5 + sl * 2.9) * u;
          ctx.fillRect(sunX - sunR - 4, sy, sunR * 2 + 8, sh);
        }
        ctx.restore();

        /* 远山与近山剪影 + 霓虹青/品红轮廓描边 */
        function drawRidge(pts, fillCol, strokeCol, lw) {
          ctx.beginPath();
          ctx.moveTo(0, horizon);
          for (var i = 0; i < pts.length; i += 1) {
            ctx.lineTo(pts[i][0] * w, horizon - pts[i][1] * h);
          }
          ctx.lineTo(w, horizon);
          ctx.closePath();
          ctx.fillStyle = fillCol;
          ctx.fill();
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = lw * u;
          ctx.stroke();
        }
        drawRidge(
          [[0.08, 0.14], [0.22, 0.24], [0.36, 0.11], [0.50, 0.19], [0.60, 0.08], [0.80, 0.10], [0.91, 0.26], [1.0, 0.16]],
          "rgba(18, 6, 42, " + (0.92 * dim) + ")",
          "rgba(255, 42, 133, " + (0.52 * dim) + ")",
          1.4
        );
        drawRidge(
          [[0.0, 0.09], [0.14, 0.18], [0.29, 0.06], [0.43, 0.13], [0.55, 0.03], [0.84, 0.05], [0.95, 0.19], [1.0, 0.10]],
          "rgba(7, 2, 20, " + (0.98 * dim) + ")",
          "rgba(0, 240, 255, " + (0.78 * dim) + ")",
          1.8
        );

        /* 地平线以下：深空反光海面 + 3D 透视激光网格 */
        var gBg = ctx.createLinearGradient(0, horizon, 0, h);
        gBg.addColorStop(0, "rgba(22, 5, 46, " + (0.95 * dim) + ")");
        gBg.addColorStop(1, "rgba(4, 2, 14, " + (0.98 * dim) + ")");
        ctx.fillStyle = gBg;
        ctx.fillRect(0, horizon, w, h - horizon);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var reflR = ctx.createRadialGradient(sunX, horizon, 10 * u, sunX, horizon + (h - horizon) * 0.25, sunR * 1.65);
        reflR.addColorStop(0, "rgba(255,159,64," + (0.42 * dim) + ")");
        reflR.addColorStop(0.45, "rgba(255,42,133," + (0.28 * dim) + ")");
        reflR.addColorStop(1, "rgba(255,42,133,0)");
        ctx.fillStyle = reflR;
        ctx.fillRect(0, horizon, w, h - horizon);

        /* 纵向透射线 */
        ctx.strokeStyle = "rgba(0,240,255," + (0.46 * dim) + ")";
        ctx.lineWidth = 1.2 * u;
        for (var gx = -14; gx <= 14; gx += 1) {
          ctx.beginPath();
          ctx.moveTo(sunX + gx * 28 * u, horizon);
          ctx.lineTo(sunX + gx * 260 * u, h + 10);
          ctx.stroke();
        }
        /* 横向指数透视线 */
        for (var gy = 1; gy <= 16; gy += 1) {
          var gt = Math.pow(gy / 16, 2.25);
          var yy = horizon + gt * (h - horizon);
          ctx.strokeStyle = "rgba(255,42,133," + ((0.18 + gt * 0.56) * dim).toFixed(3) + ")";
          ctx.lineWidth = (0.9 + gt * 1.6) * u;
          ctx.beginPath();
          ctx.moveTo(0, yy);
          ctx.lineTo(w, yy);
          ctx.stroke();
        }
        /* 耀眼地平线 */
        ctx.strokeStyle = "rgba(255,190,220," + (0.92 * dim) + ")";
        ctx.lineWidth = 2.6 * u;
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        ctx.lineTo(w, horizon);
        ctx.stroke();
        ctx.restore();
      } else if (variant === "aurora") {
        /* 5. 极光裂隙 — 震撼北欧翡翠紫罗兰极光帘幕 + 镜面冰湖 */
        var lakeY = h * 0.72;
        drawStars(8842, 320, 0.70, "167,243,208");

        /* 一道流星 */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var mg = ctx.createLinearGradient(w * 0.84, h * 0.08, w * 0.94, h * 0.16);
        mg.addColorStop(0, "rgba(255,255,255," + (0.92 * dim) + ")");
        mg.addColorStop(1, "rgba(0,255,170,0)");
        ctx.strokeStyle = mg;
        ctx.lineWidth = 2.0 * u;
        ctx.beginPath();
        ctx.moveTo(w * 0.84, h * 0.08);
        ctx.lineTo(w * 0.94, h * 0.16);
        ctx.stroke();

        function drawCurtain(yBase, amp, freq, phase, heightPx, alphaScale, colBot, colMid, colTop) {
          var cols = 128;
          for (var i = 0; i <= cols; i += 1) {
            var t = i / cols;
            var x = -w * 0.04 + t * w * 1.08;
            var ridgeY = h * yBase
              + Math.sin(t * Math.PI * freq + phase) * h * amp
              + Math.cos(t * Math.PI * (freq * 1.9) - phase * 0.8) * h * (amp * 0.35);
            var shimmer = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 48 + phase * 3.1), 1.8);
            var edgeFade = Math.sin(t * Math.PI);
            var curH = heightPx * (0.65 + 0.55 * Math.sin(t * Math.PI * 2.4 + phase));
            var a = shimmer * edgeFade * alphaScale * dim;
            if (a < 0.01) continue;
            var cg = ctx.createLinearGradient(x, ridgeY, x + 28 * u, ridgeY - curH);
            cg.addColorStop(0, "rgba(" + colBot + "," + (a * 1.1).toFixed(3) + ")");
            cg.addColorStop(0.38, "rgba(" + colMid + "," + (a * 0.72).toFixed(3) + ")");
            cg.addColorStop(0.78, "rgba(" + colTop + "," + (a * 0.30).toFixed(3) + ")");
            cg.addColorStop(1, "rgba(" + colTop + ",0)");
            ctx.strokeStyle = cg;
            ctx.lineWidth = (w / cols) * 2.8;
            ctx.beginPath();
            ctx.moveTo(x, ridgeY + 14 * u);
            ctx.lineTo(x + 28 * u, ridgeY - curH);
            ctx.stroke();
          }
        }
        drawCurtain(0.46, 0.14, 1.8, 0.4, 340 * u, 0.24, "0,255,170", "0,212,255", "192,38,211");
        drawCurtain(0.34, 0.11, 2.2, 2.1, 280 * u, 0.20, "52,211,153", "56,189,248", "168,85,247");
        drawCurtain(0.52, 0.08, 1.4, -0.7, 220 * u, 0.18, "110,231,183", "0,255,170", "37,99,235");
        ctx.restore();

        /* 极简冷峻雪峰剪影 */
        ctx.fillStyle = dark ? "#020710" : "#0f172a";
        ctx.beginPath();
        ctx.moveTo(0, lakeY);
        var peaks = [[0.09, 0.11], [0.21, 0.19], [0.34, 0.08], [0.47, 0.15], [0.60, 0.06], [0.73, 0.22], [0.85, 0.12], [0.94, 0.18], [1.0, 0.09]];
        for (var pk = 0; pk < peaks.length; pk += 1) {
          ctx.lineTo(peaks[pk][0] * w, lakeY - peaks[pk][1] * h);
        }
        ctx.lineTo(w, lakeY);
        ctx.closePath();
        ctx.fill();

        /* 镜面湖水与极光倒影 */
        var lg = ctx.createLinearGradient(0, lakeY, 0, h);
        lg.addColorStop(0, "rgba(1, 10, 22, " + (0.96 * dim) + ")");
        lg.addColorStop(1, "rgba(2, 6, 14, " + (0.99 * dim) + ")");
        ctx.fillStyle = lg;
        ctx.fillRect(0, lakeY, w, h - lakeY);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (var ri = 0; ri < 28; ri += 1) {
          var rt = ri / 27;
          var ry = lakeY + Math.pow(rt, 1.55) * (h - lakeY);
          var rw = w * (0.28 + 0.45 * Math.sin(rt * Math.PI));
          var rx = w * (0.62 - rt * 0.12) - rw * 0.5;
          ctx.strokeStyle = ri % 3 === 0
            ? "rgba(0,255,170," + ((0.30 * (1 - rt)) * dim).toFixed(3) + ")"
            : "rgba(0,212,255," + ((0.20 * (1 - rt)) * dim).toFixed(3) + ")";
          ctx.lineWidth = (1.2 + rt * 2.2) * u;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + rw, ry);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(167,243,208," + (0.52 * dim) + ")";
        ctx.lineWidth = 1.4 * u;
        ctx.beginPath();
        ctx.moveTo(0, lakeY);
        ctx.lineTo(w, lakeY);
        ctx.stroke();
        ctx.restore();
      } else if (variant === "chrome") {
        /* 6. 液态霓虹 — 3D 虹彩液态铬金属球体与悬浮光环 */
        drawStars(9923, 120, 1.0, "196,181,253");

        function drawIridescentOrb(ox, oy, r, ringAngle) {
          /* 背景环境辉光 */
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          addFlare(ox, oy, r * 2.1, "rgba(124,58,237," + (0.28 * dim) + ")", "rgba(52,245,197," + (0.10 * dim) + ")");
          if (ringAngle !== null) {
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(ringAngle);
            ctx.strokeStyle = "rgba(52,245,197," + (0.52 * dim) + ")";
            ctx.lineWidth = 3.2 * u;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.72, r * 0.42, 0, Math.PI, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = "rgba(255,77,141," + (0.34 * dim) + ")";
            ctx.lineWidth = 1.6 * u;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 2.02, r * 0.54, 0.22, Math.PI, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          /* 球体裁剪内绘制多层 3D 液态铬反射 */
          ctx.save();
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.clip();

          var base = ctx.createRadialGradient(ox - r * 0.34, oy - r * 0.34, r * 0.06, ox, oy, r * 1.08);
          base.addColorStop(0, "#ffffff");
          base.addColorStop(0.18, "#7ef9df");
          base.addColorStop(0.46, "#4c1d95");
          base.addColorStop(0.76, "#1e1b4b");
          base.addColorStop(1, "#09061a");
          ctx.fillStyle = base;
          ctx.fillRect(ox - r, oy - r, r * 2, r * 2);

          ctx.globalCompositeOperation = "screen";
          /* 粉红底反射 */
          addFlare(ox + r * 0.48, oy + r * 0.46, r * 0.92, "rgba(255,77,141," + (0.85 * dim) + ")", "rgba(236,72,153," + (0.28 * dim) + ")");
          /* 青绿侧反射 */
          addFlare(ox - r * 0.52, oy + r * 0.18, r * 0.78, "rgba(52,245,197," + (0.78 * dim) + ")", "rgba(6,182,212," + (0.22 * dim) + ")");
          /* 冰白柔和弧形灯箱高光 */
          ctx.save();
          ctx.translate(ox - r * 0.30, oy - r * 0.32);
          ctx.rotate(-0.62);
          var sp = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.48);
          sp.addColorStop(0, "rgba(255,255,255,0.98)");
          sp.addColorStop(0.45, "rgba(224,242,254,0.52)");
          sp.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = sp;
          ctx.scale(1.35, 0.62);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.restore();

          /* 菲涅尔彩色边缘光环 */
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          var rim = ctx.createLinearGradient(ox - r, oy - r, ox + r, oy + r);
          rim.addColorStop(0, "rgba(255,255,255," + (0.88 * dim) + ")");
          rim.addColorStop(0.35, "rgba(52,245,197," + (0.78 * dim) + ")");
          rim.addColorStop(0.7, "rgba(139,92,246," + (0.72 * dim) + ")");
          rim.addColorStop(1, "rgba(255,77,141," + (0.86 * dim) + ")");
          ctx.strokeStyle = rim;
          ctx.lineWidth = 2.6 * u;
          ctx.beginPath();
          ctx.arc(ox, oy, r - 0.8 * u, 0, Math.PI * 2);
          ctx.stroke();

          /* 前景轨道光环 */
          if (ringAngle !== null) {
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(ringAngle);
            ctx.strokeStyle = "rgba(167,243,208," + (0.88 * dim) + ")";
            ctx.lineWidth = 3.2 * u;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.72, r * 0.42, 0, 0, Math.PI);
            ctx.stroke();
            ctx.strokeStyle = "rgba(255,112,166," + (0.62 * dim) + ")";
            ctx.lineWidth = 1.6 * u;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 2.02, r * 0.54, 0.22, 0, Math.PI);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }

        drawIridescentOrb(w * 0.54, h * 0.22, 58 * u, null);
        drawIridescentOrb(w * 0.24, h * 0.72, 92 * u, 0.36);
        drawIridescentOrb(w * 0.74, h * 0.48, 205 * u, -0.38);
      }

      ctx.restore();
    }

    function computeImageDrawBox(imgW, imgH, cw, ch, fit) {
      if (fit === "contain") {
        var scaleIn = Math.min(cw / imgW, ch / imgH);
        var dwIn = imgW * scaleIn;
        var dhIn = imgH * scaleIn;
        return { x: (cw - dwIn) / 2, y: (ch - dhIn) / 2, w: dwIn, h: dhIn };
      }
      var scale = Math.max(cw / imgW, ch / imgH);
      var dw = imgW * scale;
      var dh = imgH * scale;
      var dx = (cw - dw) / 2;
      var dy = (ch - dh) / 2;
      if (fit === "cover-top") dy = 0;
      else if (fit === "cover-bottom") dy = ch - dh;
      return { x: dx, y: dy, w: dw, h: dh };
    }

    var presetCanvasCache = new Map();
    var lastBakeSig = "";

    function getCachedPresetCanvas(preset, pw, ph, dark) {
      var key = preset.id + "|" + pw + "|" + ph + "|" + (dark ? 1 : 0);
      var hit = presetCanvasCache.get(key);
      if (hit) return hit;
      var off = document.createElement("canvas");
      off.width = pw;
      off.height = ph;
      var octx = off.getContext("2d");
      if (octx) {
        octx.filter = "none";
        drawGradientPreset(octx, pw, ph, preset, dark);
      }
      if (presetCanvasCache.size >= 24) {
        var firstKey = presetCanvasCache.keys().next().value;
        presetCanvasCache.delete(firstKey);
      }
      presetCanvasCache.set(key, off);
      return off;
    }

    var cachedVw = Math.max(320, window.innerWidth || 1440);
    var cachedVh = Math.max(240, window.innerHeight || 900);
    window.addEventListener("resize", function () {
      cachedVw = Math.max(320, window.innerWidth || 1440);
      cachedVh = Math.max(240, window.innerHeight || 900);
    }, { passive: true });

    function blitWithBrightness(ctx, src, pw, ph, brightness) {
      ctx.filter = "none";
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      if (brightness === 100) {
        ctx.drawImage(src, 0, 0);
      } else if (brightness > 100) {
        ctx.drawImage(src, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(1, (brightness - 100) / 100);
        ctx.drawImage(src, 0, 0);
      } else {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, pw, ph);
        ctx.globalAlpha = Math.max(0, brightness / 100);
        ctx.drawImage(src, 0, 0);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    function bakeWallpaperCanvasNow(fastPreview) {
      var canvas = document.getElementById("agy-wallpaper-canvas");
      var gifLayer = document.getElementById("agy-wallpaper-gif");
      if (!canvas || !gifLayer) return;
      if (!isActiveWallpaper()) {
        canvas.style.display = "none";
        gifLayer.style.display = "none";
        lastBakeSig = "";
        return;
      }

      var cfg = state.config;
      var dark = isDarkMode();
      var vw = cachedVw;
      var vh = cachedVh;

      // 动态 GIF 保留原生动画
      if (cfg.mode === "image" && isAnimatedGif(state.activeDataUrl)) {
        canvas.style.display = "none";
        gifLayer.style.display = "block";
        var targetUrl = 'url("' + state.activeDataUrl.replace(/"/g, '\\"') + '")';
        if (gifLayer.style.backgroundImage !== targetUrl) {
          gifLayer.style.backgroundImage = targetUrl;
        }
        gifLayer.style.backgroundSize = cfg.fit === "contain" ? "contain" : "cover";
        gifLayer.style.backgroundPosition =
          cfg.fit === "cover-top" ? "center top" : cfg.fit === "cover-bottom" ? "center bottom" : "center center";
        var gifFilter = [];
        if (cfg.blur > 0) gifFilter.push("blur(" + cfg.blur + "px)");
        if (cfg.brightness !== 100) gifFilter.push("brightness(" + (cfg.brightness / 100).toFixed(2) + ")");
        gifLayer.style.filter = gifFilter.length ? gifFilter.join(" ") : "none";
        return;
      }

      gifLayer.style.display = "none";
      canvas.style.display = "block";

      // 渐变预设：离屏无滤镜缓存 + 单次 blit（杜绝 brightness/blur 触发数百次 Skia 逐笔滤镜！）
      if (cfg.mode === "preset") {
        var preset = getPreset(cfg.presetId);
        var pScale = fastPreview ? 0.24 : (preset.pattern === "artwork" ? 0.56 : 0.42);
        var maxW = preset.pattern === "artwork" ? 960 : 720;
        var maxH = preset.pattern === "artwork" ? 600 : 450;
        var pw = Math.max(240, Math.min(maxW, Math.round(vw * pScale)));
        var ph = Math.max(150, Math.min(maxH, Math.round(vh * pScale)));
        var bakeSig = preset.id + "|" + pw + "|" + ph + "|" + (dark ? 1 : 0) + "|" + cfg.blur + "|" + cfg.brightness;
        if (bakeSig === lastBakeSig && canvas.width === pw && canvas.height === ph) return;
        lastBakeSig = bakeSig;
        if (canvas.width !== pw) canvas.width = pw;
        if (canvas.height !== ph) canvas.height = ph;
        var pctx = canvas.getContext("2d");
        if (!pctx) return;
        var cachedOff = getCachedPresetCanvas(preset, pw, ph, dark);
        pctx.save();
        if (cfg.blur > 0) {
          pctx.clearRect(0, 0, pw, ph);
          var pBlur = Math.max(0.5, cfg.blur * (pw / vw)).toFixed(2);
          pctx.filter = "blur(" + pBlur + "px)" + (cfg.brightness !== 100 ? " brightness(" + (cfg.brightness / 100).toFixed(2) + ")" : "");
          pctx.drawImage(cachedOff, 0, 0);
        } else {
          // 零 pctx.filter（避免 Blink 因 <html> CSS 变量脏标记触发全页同步 UpdateStyleAndLayoutTree！）
          blitWithBrightness(pctx, cachedOff, pw, ph, cfg.brightness);
        }
        pctx.restore();
        return;
      }
      lastBakeSig = "";

      // 静态图片：根据模糊度智能降采样烘焙（与 macOS CABackdropLayer 同源思路）
      if (cfg.mode === "image" && state.activeDataUrl) {
        var curUrl = state.activeDataUrl;
        void getDecodedImage(curUrl).then(function (img) {
          if (destroyed || !img || state.activeDataUrl !== curUrl) return;
          var scale;
          if (fastPreview) {
            scale = cfg.blur >= 3 ? 0.30 : 0.48;
          } else if (cfg.blur >= 8) {
            scale = 0.45;
          } else if (cfg.blur >= 2) {
            scale = 0.65;
          } else {
            scale = Math.min(1, 1920 / Math.max(vw, vh));
          }
          var cw = Math.max(280, Math.round(vw * scale));
          var ch = Math.max(180, Math.round(vh * scale));
          if (canvas.width !== cw) canvas.width = cw;
          if (canvas.height !== ch) canvas.height = ch;
          var ctx = canvas.getContext("2d");
          if (!ctx) return;

          ctx.save();
          ctx.fillStyle = dark ? "#070708" : "#f4f6fb";
          ctx.fillRect(0, 0, cw, ch);

          var scaledBlur = cfg.blur > 0 ? cfg.blur * (cw / vw) : 0;
          var filterParts = [];
          if (scaledBlur > 0.1) filterParts.push("blur(" + scaledBlur.toFixed(2) + "px)");
          if (cfg.brightness !== 100) filterParts.push("brightness(" + (cfg.brightness / 100).toFixed(2) + ")");
          ctx.filter = filterParts.length ? filterParts.join(" ") : "none";

          // 有模糊时略微外扩边缘，避免高斯模糊把画布四边染黑
          var bleed = scaledBlur > 0 ? Math.ceil(scaledBlur * 2.2) : 0;
          var box = computeImageDrawBox(
            img.naturalWidth || img.width,
            img.naturalHeight || img.height,
            cw + bleed * 2,
            ch + bleed * 2,
            cfg.fit
          );
          ctx.drawImage(img, box.x - bleed, box.y - bleed, box.w, box.h);
          ctx.restore();
        });
      }
    }

    function scheduleCanvasBake(fastPreview) {
      if (fastPreview) canvasBakeFast = true;
      if (canvasBakeRaf === null) {
        canvasBakeRaf = window.requestAnimationFrame(function () {
          canvasBakeRaf = null;
          var isFast = canvasBakeFast;
          canvasBakeFast = false;
          bakeWallpaperCanvasNow(isFast);
        });
      }
      if (fastPreview) {
        if (canvasFinalTimer) clearTimeout(canvasFinalTimer);
        canvasFinalTimer = setTimeout(function () {
          canvasFinalTimer = null;
          bakeWallpaperCanvasNow(false);
        }, 120);
      }
    }

    // ── 极速靶向更新函数（拖动单个滑块时零全页重绘、纯 GPU opacity） ────────────────
    var plateResizeObserver = null;
    var observedPlateTargets = new WeakSet();

    function applyPlateBox(plate, el, copyRadius) {
      if (!plate) return;
      if (!el || !el.isConnected) {
        plate.style.display = "none";
        return;
      }
      var r = el.getBoundingClientRect();
      if (!(r.width > 1 && r.height > 1)) {
        plate.style.display = "none";
        return;
      }
      plate.style.display = "block";
      plate.style.transform = "translate3d(" + Math.round(r.left) + "px, " + Math.round(r.top) + "px, 0)";
      plate.style.width = Math.ceil(r.width) + "px";
      plate.style.height = Math.ceil(r.height) + "px";
      if (copyRadius) {
        try {
          var br = getComputedStyle(el).borderRadius;
          if (br) plate.style.borderRadius = br;
        } catch (_) {}
      }
    }

    function syncPanelPlatesGeometry() {
      var barEl = document.querySelector('[data-testid="title-menu-bar"]');
      var sideEl = document.querySelector('[role="navigation"].bg-sidebar');
      var mainEl = document.querySelector('[data-main-content-body]');
      applyPlateBox(document.getElementById("agy-wp-plate-bar"), barEl, false);
      applyPlateBox(document.getElementById("agy-wp-plate-sidebar"), sideEl, false);
      applyPlateBox(document.getElementById("agy-wp-plate-main"), mainEl, true);

      if (typeof ResizeObserver === "function") {
        if (!plateResizeObserver) {
          plateResizeObserver = new ResizeObserver(function () {
            if (!destroyed && isActiveWallpaper()) {
              applyPlateBox(document.getElementById("agy-wp-plate-bar"), document.querySelector('[data-testid="title-menu-bar"]'), false);
              applyPlateBox(document.getElementById("agy-wp-plate-sidebar"), document.querySelector('[role="navigation"].bg-sidebar'), false);
              applyPlateBox(document.getElementById("agy-wp-plate-main"), document.querySelector('[data-main-content-body]'), true);
            }
          });
        }
        [barEl, sideEl, mainEl].forEach(function (t) {
          if (t && !observedPlateTargets.has(t)) {
            observedPlateTargets.add(t);
            try { plateResizeObserver.observe(t); } catch (_) {}
          }
        });
      }
    }

    function updatePanelPlatesOpacityFast(panelAlphaVal) {
      var dark = isDarkMode();
      var p = clampNum(panelAlphaVal, 0, 85, 34) / 100;
      var mainAlpha = p.toFixed(3);
      var sidebarAlpha = Math.min(0.88, p + 0.16).toFixed(3);
      var barAlpha = Math.min(0.92, p + 0.22).toFixed(3);
      var mainColor = dark ? "#090b12" : "#f8faff";
      var barColor = dark ? "#0c0e16" : "#f5f8ff";

      var pBar = document.getElementById("agy-wp-plate-bar");
      var pSide = document.getElementById("agy-wp-plate-sidebar");
      var pMain = document.getElementById("agy-wp-plate-main");
      if (pBar) {
        if (pBar.style.backgroundColor !== barColor) pBar.style.backgroundColor = barColor;
        pBar.style.opacity = "0";
      }
      if (pSide) {
        if (pSide.style.backgroundColor !== barColor) pSide.style.backgroundColor = barColor;
        pSide.style.opacity = "0";
      }
      if (pMain) {
        if (pMain.style.backgroundColor !== mainColor) pMain.style.backgroundColor = mainColor;
        pMain.style.opacity = mainAlpha;
      }
    }

    function updateScrimFast(scrimVal) {
      var scrimEl = document.getElementById("agy-wallpaper-scrim");
      if (!scrimEl) return;
      var dark = isDarkMode();
      var baseColor = dark ? "#090b12" : "#f8faff";
      if (scrimEl.style.backgroundColor !== baseColor) {
        scrimEl.style.backgroundColor = baseColor;
      }
      scrimEl.style.opacity = (clampNum(scrimVal, 0, 88, 38) / 100).toFixed(3);
    }

    function updatePanelAlphaVarsNow(panelAlphaVal) {
      updatePanelPlatesOpacityFast(panelAlphaVal);
      var rootEl = document.documentElement;
      var dark = isDarkMode();
      var p = clampNum(panelAlphaVal, 0, 85, 34) / 100;
      var sidebarAlpha = Math.min(0.88, p + 0.16);
      var sidePaneAlpha = Math.min(0.92, Math.max(0.74, p + 0.42)).toFixed(3);
      var composerAlpha = Math.min(0.92, Math.max(0.68, p + 0.34)).toFixed(3);
      var bubbleAlpha = Math.min(0.88, Math.max(0.56, p + 0.24)).toFixed(3);

      var barRgb = dark ? "12, 14, 22" : "245, 248, 255";
      var compRgb = dark ? "19, 22, 31" : "255, 255, 255";
      var bubRgb = dark ? "25, 30, 42" : "255, 255, 255";

      rootEl.style.setProperty("--agy-wp-sticky-bg", "rgba(" + barRgb + ", " + Math.min(0.88, sidebarAlpha + 0.1).toFixed(3) + ")");
      rootEl.style.setProperty("--agy-wp-side-bg", "rgba(" + barRgb + ", " + sidePaneAlpha + ")");
      rootEl.style.setProperty("--agy-wp-composer-bg", "rgba(" + compRgb + ", " + composerAlpha + ")");
      rootEl.style.setProperty("--agy-wp-bubble-bg", "rgba(" + bubRgb + ", " + bubbleAlpha + ")");
    }

    function schedulePanelAlphaUpdate(val) {
      // 拖动中只改 3 个 GPU 承托板的 opacity（零 <html> 变量重写，零全页重排！）
      updatePanelPlatesOpacityFast(val);
    }

    function readRootCssHex(varName, fallback) {
      try {
        var raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
        if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
        if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
          return "#" + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3];
        }
      } catch (_) {}
      return fallback;
    }

    function syncTitleBarColor() {
      try {
        var native = window.electronNative;
        if (!native || typeof native.setTitleBarOverlay !== "function") return;
        var dark = isDarkMode();
        if (!isActiveWallpaper()) {
          native.setTitleBarOverlay({
            color: readRootCssHex("--sidebar", dark ? "#111114" : "#FAFAFA"),
            symbolColor: readRootCssHex("--foreground", dark ? "#CCCCCC" : "#101010"),
            height: 30
          });
          return;
        }
        var cfg = state.config;
        var barColor = dark ? "#10131a" : "#f2f5fb";
        if (cfg.mode === "preset") {
          var p = getPreset(cfg.presetId);
          if (dark && p.barDark) barColor = p.barDark;
          else if (!dark && p.barLight) barColor = p.barLight;
        }
        native.setTitleBarOverlay({
          color: barColor,
          symbolColor: dark ? "#E5E7EB" : "#1F2937",
          height: 30
        });
      } catch (_) {}
    }

    var extractedAccentCache = new Map(); // dataUrl -> { rgb:[r,g,b], stops:[c1,c2,c3] }

    function hslToRgb(h, s, l) {
      var c = (1 - Math.abs(2 * l - 1)) * s;
      var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      var m = l - c / 2;
      var r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
    }

    function rgbToHsl(r, g, b) {
      r /= 255; g /= 255; b /= 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b);
      var h = 0, s = 0, l = (max + min) / 2;
      if (max !== min) {
        var d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        else if (max === g) h = ((b - r) / d + 2) * 60;
        else h = ((r - g) / d + 4) * 60;
      }
      return [h, s, l];
    }

    function extractAccentFromImage(img, dataUrl) {
      if (extractedAccentCache.has(dataUrl)) return extractedAccentCache.get(dataUrl);
      try {
        var c = document.createElement("canvas");
        c.width = 20;
        c.height = 20;
        var ctx = c.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0, 20, 20);
        var data = ctx.getImageData(0, 0, 20, 20).data;
        var bestScore = -1;
        var bestH = 217, bestS = 0.85;
        for (var i = 0; i < data.length; i += 4) {
          var hsl = rgbToHsl(data[i], data[i + 1], data[i + 2]);
          // 优先挑饱和度高、明度适中的生动主题色
          var score = hsl[1] * (1 - Math.abs(hsl[2] - 0.52) * 1.6);
          if (score > bestScore && hsl[1] > 0.18 && hsl[2] > 0.14 && hsl[2] < 0.88) {
            bestScore = score;
            bestH = hsl[0];
            bestS = Math.min(0.92, Math.max(0.62, hsl[1]));
          }
        }
        var c1 = hslToRgb(bestH, bestS, 0.64);
        var c2 = hslToRgb((bestH + 34) % 360, bestS, 0.68);
        var c3 = hslToRgb((bestH + 72) % 360, Math.min(0.88, bestS), 0.66);
        var toRgb = function (a) { return "rgb(" + a[0] + "," + a[1] + "," + a[2] + ")"; };
        var res = {
          rgbDark: c1,
          rgbLight: hslToRgb(bestH, Math.min(0.88, bestS), 0.48),
          stops: [toRgb(c1), toRgb(c2), toRgb(c3)]
        };
        extractedAccentCache.set(dataUrl, res);
        return res;
      } catch (_) {
        return null;
      }
    }

    var POPOVER_THEMES = {
      amber: {
        name: "琥珀流金",
        bg: "rgba(13, 9, 6, 0.96)",
        nebula1: "rgba(245, 158, 11, 0.22)",
        nebula2: "rgba(234, 88, 12, 0.16)",
        star1: "rgba(253, 224, 71, 0.56)",
        star2: "rgba(253, 186, 116, 0.48)",
        border: "rgba(253, 186, 116, 0.22)",
        glow: "rgba(245, 158, 11, 0.16)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(245,158,11,0.52) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(234,88,12,0.36) 0%, transparent 60%), #0d0906"
      },
      glacier: {
        name: "冰川星蓝",
        bg: "rgba(6, 10, 19, 0.96)",
        nebula1: "rgba(56, 189, 248, 0.22)",
        nebula2: "rgba(99, 102, 241, 0.16)",
        star1: "rgba(186, 230, 253, 0.58)",
        star2: "rgba(125, 211, 252, 0.48)",
        border: "rgba(125, 211, 252, 0.22)",
        glow: "rgba(56, 189, 248, 0.16)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(56,189,248,0.52) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(99,102,241,0.38) 0%, transparent 60%), #060a13"
      },
      emerald: {
        name: "极光翡翠",
        bg: "rgba(5, 13, 11, 0.96)",
        nebula1: "rgba(45, 212, 191, 0.22)",
        nebula2: "rgba(16, 185, 129, 0.16)",
        star1: "rgba(153, 246, 228, 0.56)",
        star2: "rgba(110, 231, 183, 0.48)",
        border: "rgba(94, 234, 212, 0.22)",
        glow: "rgba(45, 212, 191, 0.16)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(45,212,191,0.50) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(16,185,129,0.38) 0%, transparent 60%), #050d0b"
      },
      sakura: {
        name: "夜樱酒红",
        bg: "rgba(14, 7, 12, 0.96)",
        nebula1: "rgba(244, 114, 182, 0.22)",
        nebula2: "rgba(190, 24, 93, 0.17)",
        star1: "rgba(251, 207, 232, 0.56)",
        star2: "rgba(244, 114, 182, 0.48)",
        border: "rgba(244, 114, 182, 0.22)",
        glow: "rgba(244, 114, 182, 0.16)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(244,114,182,0.50) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(190,24,93,0.40) 0%, transparent 60%), #0e070c"
      },
      moonstone: {
        name: "月光紫晶",
        bg: "rgba(9, 8, 20, 0.96)",
        nebula1: "rgba(196, 181, 253, 0.22)",
        nebula2: "rgba(129, 140, 248, 0.18)",
        star1: "rgba(233, 213, 255, 0.58)",
        star2: "rgba(165, 180, 252, 0.48)",
        border: "rgba(196, 181, 253, 0.22)",
        glow: "rgba(167, 139, 250, 0.16)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(196,181,253,0.52) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(129,140,248,0.42) 0%, transparent 60%), #090814"
      },
      bigsur: {
        name: "大苏尔暮星",
        bg: "rgba(11, 8, 17, 0.96)",
        nebula1: "rgba(234, 88, 12, 0.20)",
        nebula2: "rgba(139, 92, 246, 0.18)",
        star1: "rgba(253, 186, 116, 0.54)",
        star2: "rgba(196, 181, 253, 0.50)",
        border: "rgba(216, 180, 254, 0.22)",
        glow: "rgba(192, 132, 252, 0.16)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(234,88,12,0.50) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(139,92,246,0.44) 0%, transparent 60%), #0b0811"
      },
      nebula: {
        name: "深空极光",
        bg: "rgba(7, 9, 18, 0.96)",
        nebula1: "rgba(99, 102, 241, 0.20)",
        nebula2: "rgba(45, 212, 191, 0.15)",
        star1: "rgba(196, 181, 253, 0.56)",
        star2: "rgba(125, 211, 252, 0.48)",
        border: "rgba(165, 180, 252, 0.20)",
        glow: "rgba(99, 102, 241, 0.15)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(99,102,241,0.50) 0%, transparent 62%), radial-gradient(ellipse 70% 65% at 15% 88%, rgba(45,212,191,0.38) 0%, transparent 60%), #070912"
      },
      obsidian: {
        name: "纯粹曜黑",
        bg: "rgba(8, 9, 12, 0.97)",
        nebula1: "rgba(255, 255, 255, 0.07)",
        nebula2: "rgba(148, 163, 184, 0.06)",
        star1: "rgba(255, 255, 255, 0.54)",
        star2: "rgba(226, 232, 240, 0.42)",
        border: "rgba(255, 255, 255, 0.16)",
        glow: "rgba(255, 255, 255, 0.07)",
        swatch: "radial-gradient(ellipse 75% 70% at 85% 15%, rgba(255,255,255,0.22) 0%, transparent 62%), #08090c"
      }
    };
    var PRESET_POPOVER_MAP = {
      "art-eclipse": "amber",
      "art-prism": "nebula",
      "art-crimson": "sakura",
      "art-synthwave": "bigsur",
      "art-aurora": "emerald",
      "art-chrome": "moonstone",
      tahoe: "emerald",
      sakura: "sakura",
      glacier: "glacier",
      burgundy: "sakura",
      moss: "emerald",
      bigsur: "bigsur",
      moonstone: "moonstone",
      amber: "amber",
      aurora: "nebula",
      sky: "glacier",
      cyber: "moonstone",
      emerald: "emerald",
      sunset: "amber",
      rose: "sakura",
      stock: "obsidian"
    };

    function applyPopoverThemeVars(rgb) {
      var rootEl = document.documentElement;
      var sel = state.config.popoverTheme || "auto";
      var th = null;
      if (sel !== "auto" && POPOVER_THEMES[sel]) {
        th = POPOVER_THEMES[sel];
      } else if (state.config.mode === "preset") {
        var mapped = PRESET_POPOVER_MAP[state.config.presetId] || "nebula";
        th = POPOVER_THEMES[mapped] || POPOVER_THEMES.nebula;
      } else if (rgb && rgb.length === 3) {
        var r = rgb[0], g = rgb[1], b = rgb[2];
        var dr = Math.round(r * 0.055 + 5), dg = Math.round(g * 0.055 + 5), db = Math.round(b * 0.055 + 8);
        th = {
          bg: "rgba(" + dr + ", " + dg + ", " + db + ", 0.96)",
          nebula1: "rgba(" + r + ", " + g + ", " + b + ", 0.22)",
          nebula2: "rgba(" + r + ", " + g + ", " + b + ", 0.12)",
          star1: "rgba(" + Math.min(255, r + 55) + ", " + Math.min(255, g + 55) + ", " + Math.min(255, b + 55) + ", 0.54)",
          star2: "rgba(255, 255, 255, 0.44)",
          border: "rgba(" + r + ", " + g + ", " + b + ", 0.24)",
          glow: "rgba(" + r + ", " + g + ", " + b + ", 0.16)"
        };
      } else {
        th = POPOVER_THEMES.nebula;
      }
      rootEl.style.setProperty("--agy-pop-bg", th.bg);
      rootEl.style.setProperty("--agy-pop-nebula1", th.nebula1);
      rootEl.style.setProperty("--agy-pop-nebula2", th.nebula2);
      rootEl.style.setProperty("--agy-pop-star1", th.star1);
      rootEl.style.setProperty("--agy-pop-star2", th.star2);
      rootEl.style.setProperty("--agy-pop-border", th.border);
      rootEl.style.setProperty("--agy-pop-glow", th.glow);
    }

    function applyAccentTokens(rgb, stops, dark) {
      var rootEl = document.documentElement;
      var r = rgb[0], g = rgb[1], b = rgb[2];
      var s0 = stops[0], s1 = stops[1], s2 = stops[2];
      rootEl.style.setProperty("--agy-wp-accent", "rgb(" + r + ", " + g + ", " + b + ")");
      rootEl.style.setProperty("--agy-wp-accent-soft", "rgba(" + r + ", " + g + ", " + b + ", " + (dark ? "0.45" : "0.42") + ")");
      rootEl.style.setProperty("--agy-wp-accent-glow", "rgba(" + r + ", " + g + ", " + b + ", " + (dark ? "0.40" : "0.30") + ")");
      rootEl.style.setProperty("--agy-wp-accent-border", "rgba(" + r + ", " + g + ", " + b + ", " + (dark ? "0.28" : "0.24") + ")");
      rootEl.style.setProperty("--agy-wp-row-active", "rgba(" + r + ", " + g + ", " + b + ", " + (dark ? "0.22" : "0.15") + ")");
      rootEl.style.setProperty("--agy-wp-row-hover", dark ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.06)");
      rootEl.style.setProperty("--agy-wp-quote-bg", "rgba(" + r + ", " + g + ", " + b + ", " + (dark ? "0.14" : "0.10") + ")");
      rootEl.style.setProperty("--agy-wp-scroll-grad-v", "linear-gradient(180deg, " + s0 + " 0%, " + s1 + " 50%, " + s2 + " 100%)");
      rootEl.style.setProperty("--agy-wp-scroll-grad-h", "linear-gradient(90deg, " + s0 + " 0%, " + s1 + " 50%, " + s2 + " 100%)");
      applyPopoverThemeVars(rgb);
    }

    function syncThemeAccent(dark) {
      var cfg = state.config;
      if (cfg.mode === "preset") {
        var p = getPreset(cfg.presetId);
        var rgb = (dark ? p.accentDark : p.accentLight) || [96, 165, 250];
        var stops = p.gradStops || ["#60a5fa", "#c084fc", "#f87171"];
        applyAccentTokens(rgb, stops, dark);
        return;
      }
      if (cfg.mode === "image" && state.activeDataUrl) {
        var cached = extractedAccentCache.get(state.activeDataUrl);
        if (cached) {
          applyAccentTokens(dark ? cached.rgbDark : cached.rgbLight, cached.stops, dark);
          return;
        }
        // 先给一组柔和默认极光色，图片解码完成后自动切换为壁纸专属提取主题色！
        applyAccentTokens(dark ? [96, 165, 250] : [59, 130, 246], ["#60a5fa", "#c084fc", "#38bdf8"], dark);
        var targetUrl = state.activeDataUrl;
        void getDecodedImage(targetUrl).then(function (img) {
          if (destroyed || !img || state.activeDataUrl !== targetUrl) return;
          var ext = extractAccentFromImage(img, targetUrl);
          if (ext) {
            applyAccentTokens(isDarkMode() ? ext.rgbDark : ext.rgbLight, ext.stops, isDarkMode());
          }
        });
        return;
      }
      applyAccentTokens(dark ? [96, 165, 250] : [59, 130, 246], ["#60a5fa", "#c084fc", "#f87171"], dark);
    }

    var wpToastTimer = null;
    function showWpToast(msg) {
      if (destroyed || !document.body) return;
      var el = document.getElementById("agy-wp-toast");
      if (!el) {
        el = document.createElement("div");
        el.id = "agy-wp-toast";
        el.setAttribute("data-ag-localization-skip", "true");
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.classList.add("is-show");
      if (wpToastTimer) clearTimeout(wpToastTimer);
      wpToastTimer = setTimeout(function () {
        el.classList.remove("is-show");
      }, 2200);
    }

    function snapshotCurrentWallpaper() {
      return {
        mode: state.config.mode,
        presetId: state.config.presetId,
        imageFile: state.config.imageFile || "",
        imageName: state.config.imageName || ""
      };
    }

    function rememberCurrentThemeWallpaper() {
      var snap = snapshotCurrentWallpaper();
      if (isDarkMode()) {
        state.config.darkWallpaper = snap;
      } else {
        state.config.lightWallpaper = snap;
      }
    }

    function describeWallpaperSnap(snap, dark) {
      if (!snap) return "未绑定";
      if (snap.mode === "stock") return "官方原版";
      if (snap.mode === "image") return snap.imageName || snap.imageFile || "本地图片";
      var p = getPreset(snap.presetId);
      return dark && p.nameDark ? p.nameDark : p.name;
    }

    async function applyRememberedThemeWallpaper(targetDark) {
      var snap = targetDark ? state.config.darkWallpaper : state.config.lightWallpaper;
      if (!snap) {
        // 首次切换尚未单独记忆时，保留当前壁纸并记下，避免突兀跳变
        rememberCurrentThemeWallpaper();
        return;
      }
      if (snap.mode === "image" && snap.imageFile) {
        var dataUrl = await loadImageByFile(snap.imageFile);
        if (dataUrl) {
          state.activeDataUrl = dataUrl;
          state.config.mode = "image";
          state.config.imageFile = snap.imageFile;
          state.config.imageName = snap.imageName || snap.imageFile.replace(/\.[^.]+$/, "");
        } else {
          state.config.mode = "preset";
          state.config.presetId = snap.presetId || "aurora";
        }
      } else {
        state.config.mode = snap.mode;
        if (snap.presetId) state.config.presetId = snap.presetId;
      }
      applyVisualState();
      persistConfigNow();
      if (state.panelOpen) renderPanelBody();
      showWpToast((targetDark ? "🌙 已自动切至深色壁纸：" : "☀️ 已自动切至浅色壁纸：") + activeDisplayName());
    }

    function findSidebarHostForZen() {
      var sb = document.querySelector('[role="navigation"].bg-sidebar');
      if (!sb) return null;
      var cur = sb;
      for (var i = 0; i < 4 && cur && cur.parentElement; i++) {
        cur = cur.parentElement;
        if (cur.className && typeof cur.className === "string" && /\bflex\b/.test(cur.className) && cur.getBoundingClientRect().width > 160 && cur.getBoundingClientRect().width < 520) {
          return cur;
        }
      }
      return sb;
    }

    function ensureZenExitPill() {
      var pill = document.getElementById("agy-zen-exit-pill");
      if (pill) return pill;
      if (!document.body) return null;
      pill = document.createElement("button");
      pill.id = "agy-zen-exit-pill";
      pill.type = "button";
      pill.setAttribute("data-ag-localization-skip", "true");
      pill.textContent = "🧘 专注模式 · Alt+X 退出";
      pill.addEventListener("click", function () { setZenMode(false); });
      document.body.appendChild(pill);
      return pill;
    }

    function setZenMode(enabled) {
      state.zenMode = Boolean(enabled);
      ensureZenExitPill();
      var host = findSidebarHostForZen();
      if (state.zenMode) {
        document.documentElement.setAttribute("data-agy-zen-mode", "true");
        if (host) host.classList.add("agy-zen-hidden-sidebar");
        if (state.panelOpen) setPanelOpen(false);
        showWpToast("🧘 已进入专注模式（按 Alt+X 随时退出）");
      } else {
        document.documentElement.removeAttribute("data-agy-zen-mode");
        document.querySelectorAll(".agy-zen-hidden-sidebar").forEach(function (el) {
          el.classList.remove("agy-zen-hidden-sidebar");
        });
        showWpToast("✨ 已退出专注模式");
      }
      if (state.panelOpen) renderPanelBody();
    }

    function rollLuckyTheme() {
      var presets = PRESETS.filter(function (p) { return p.id !== "stock"; });
      var pickPreset = presets[Math.floor(Math.random() * presets.length)];
      if (presets.length > 1 && state.config.mode === "preset" && pickPreset.id === state.config.presetId) {
        pickPreset = presets[(presets.indexOf(pickPreset) + 1) % presets.length];
      }
      var seasons = ["spring", "summer", "autumn", "winter", "nebula"];
      var pickSeason = seasons[Math.floor(Math.random() * seasons.length)];
      var splashes = ["monterey", "sonoma", "ventura", "tahoe", "imac_rose", "titanium"];
      var pickSplash = splashes[Math.floor(Math.random() * splashes.length)];

      state.config.mode = "preset";
      state.config.presetId = pickPreset.id;
      state.config.sliderTheme = pickSeason;
      state.config.splashTheme = pickSplash;
      rememberCurrentThemeWallpaper();
      applyVisualState();
      syncSeasonFxState();
      persistConfigNow();
      if (state.panelOpen) renderPanelBody();
      var dark = isDarkMode();
      var pName = dark && pickPreset.nameDark ? pickPreset.nameDark : pickPreset.name;
      showWpToast("🎲 今日手气：" + pName);
    }

    var lastAppliedThemeDark = null;
    var lastWinEffectsKey = "";
    var lastGlowAlphaStr = "";
    function setAttrIfChanged(el, k, v) {
      if (el.getAttribute(k) !== v) el.setAttribute(k, v);
    }

    function applyVisualState() {
      ensureStyleAndBackdrop();
      var rootEl = document.documentElement;
      var dark = isDarkMode();
      var themeChanged = lastAppliedThemeDark !== dark;
      lastIsDark = dark;

      if (themeChanged) {
        lastAppliedThemeDark = dark;
        if (dark) {
          rootEl.style.setProperty("--agy-wp-ui-fg", "#e5e7eb");
          rootEl.style.setProperty("--agy-wp-ui-btn-bg", "rgba(255, 255, 255, 0.08)");
          rootEl.style.setProperty("--agy-wp-ui-btn-hover", "rgba(255, 255, 255, 0.16)");
          rootEl.style.setProperty("--agy-wp-ui-border", "rgba(255, 255, 255, 0.14)");
          rootEl.style.setProperty("--agy-wp-panel-fg", "#f5f5f7");
          rootEl.style.setProperty("--agy-wp-panel-bg", "rgba(22, 24, 32, 0.96)");
          rootEl.style.setProperty("--agy-wp-panel-border", "rgba(255, 255, 255, 0.13)");
          rootEl.style.setProperty("--agy-wp-subtle-bg", "rgba(255, 255, 255, 0.06)");
          rootEl.style.setProperty("--agy-wp-subtle-hover", "rgba(255, 255, 255, 0.13)");
          rootEl.style.setProperty("--agy-wp-seg-active", "rgba(255, 255, 255, 0.15)");
          rootEl.style.setProperty("--agy-wp-track-bg", "rgba(255, 255, 255, 0.15)");
          rootEl.style.setProperty("--agy-wp-track-hover", "rgba(255, 255, 255, 0.22)");
          rootEl.style.setProperty("--agy-wp-specular", "rgba(255, 255, 255, 0.08)");
        } else {
          rootEl.style.setProperty("--agy-wp-ui-fg", "#1f2937");
          rootEl.style.setProperty("--agy-wp-ui-btn-bg", "rgba(255, 255, 255, 0.72)");
          rootEl.style.setProperty("--agy-wp-ui-btn-hover", "rgba(255, 255, 255, 0.95)");
          rootEl.style.setProperty("--agy-wp-ui-border", "rgba(0, 0, 0, 0.12)");
          rootEl.style.setProperty("--agy-wp-panel-fg", "#111827");
          rootEl.style.setProperty("--agy-wp-panel-bg", "rgba(252, 253, 255, 0.97)");
          rootEl.style.setProperty("--agy-wp-panel-border", "rgba(15, 23, 42, 0.12)");
          rootEl.style.setProperty("--agy-wp-subtle-bg", "rgba(15, 23, 42, 0.06)");
          rootEl.style.setProperty("--agy-wp-subtle-hover", "rgba(15, 23, 42, 0.11)");
          rootEl.style.setProperty("--agy-wp-seg-active", "#ffffff");
          rootEl.style.setProperty("--agy-wp-track-bg", "rgba(15, 23, 42, 0.12)");
          rootEl.style.setProperty("--agy-wp-track-hover", "rgba(15, 23, 42, 0.18)");
          rootEl.style.setProperty("--agy-wp-specular", "rgba(255, 255, 255, 0.7)");
        }
      }

      syncSliderThemeAttr();
      setAttrIfChanged(rootEl, "data-agy-badge-style", state.config.badgeStyle || "aurora");
      setAttrIfChanged(rootEl, "data-agy-sidebar-glow", state.config.sidebarGlowStyle || "off");
      var nextGlowAlpha = (clampNum(state.config.sidebarGlowOpacity, 10, 60, 28) / 100).toFixed(3);
      if (nextGlowAlpha !== lastGlowAlphaStr) {
        lastGlowAlphaStr = nextGlowAlpha;
        rootEl.style.setProperty("--agy-glow-alpha", nextGlowAlpha);
      }
      var winBridge = getBridge();
      if (winBridge && typeof winBridge.setWindowEffects === "function") {
        var fxOp = clampNum(state.config.windowOpacity, 50, 100, 100);
        var fxTop = Boolean(state.config.windowAlwaysOnTop);
        var fxBlur = Boolean(state.config.windowBlurDim);
        var fxKey = fxOp + "|" + (fxTop ? 1 : 0) + "|" + (fxBlur ? 1 : 0);
        if (fxKey !== lastWinEffectsKey) {
          lastWinEffectsKey = fxKey;
          try {
            void winBridge.setWindowEffects({ opacity: fxOp, alwaysOnTop: fxTop, blurDim: fxBlur });
          } catch (_) {}
        }
      }
      var wasActive = rootEl.getAttribute("data-agy-wallpaper-active") === "true";
      if (!isActiveWallpaper()) {
        if (wasActive) rootEl.removeAttribute("data-agy-wallpaper-active");
        if (rootEl.hasAttribute("data-agy-composer-glow")) rootEl.removeAttribute("data-agy-composer-glow");
        bakeWallpaperCanvasNow(false);
        syncTitleBarColor();
        updateButtonLabel();
        return;
      }

      // 先烘焙 Canvas（零脏样式读触发全页重排），再批量写 CSS 变量
      bakeWallpaperCanvasNow(false);
      if (themeChanged || !wasActive) {
        rootEl.style.setProperty("--agy-wp-border", dark ? "rgba(255, 255, 255, 0.11)" : "rgba(15, 23, 42, 0.11)");
      }
      syncThemeAccent(dark);

      updateScrimFast(state.config.scrim);
      if (!wasActive) syncPanelPlatesGeometry();
      updatePanelAlphaVarsNow(state.config.panelAlpha);
      setAttrIfChanged(rootEl, "data-agy-wallpaper-active", "true");
      setAttrIfChanged(rootEl, "data-agy-composer-glow", state.config.composerGlow || "google");
      setAttrIfChanged(rootEl, "data-agy-ctx-theme", state.config.ctxBarMode || "slider");
      syncTitleBarColor();
      updateButtonLabel();
    }

    var SLIDER_THEMES = [
      { id: "auto",   label: "自动随季", short: "自动", dot: "conic-gradient(#a3e635, #22d3ee, #f59e0b, #cbd5e1, #a3e635)" },
      { id: "spring", label: "🌿 春·嫩叶", short: "春",   dot: "linear-gradient(135deg, #84cc16, #fef08a)" },
      { id: "summer", label: "🌊 夏·薄荷", short: "夏",   dot: "linear-gradient(135deg, #06b6d4, #7dd3fc)" },
      { id: "autumn", label: "🍁 秋·枫珀", short: "秋",   dot: "linear-gradient(135deg, #ea580c, #fde047)" },
      { id: "winter", label: "❄️ 冬·寒冰", short: "冬",   dot: "linear-gradient(135deg, #4b6584, #f0f7ff)" },
      { id: "nebula", label: "🌌 经典紫",   short: "紫",   dot: "linear-gradient(135deg, #6366f1, #c084fc)" }
    ];

    function resolveEffectiveSliderTheme(pref) {
      var mode = pref || "auto";
      if (mode === "auto") {
        var m = new Date().getMonth();
        if (m >= 2 && m <= 4) return "spring";
        if (m >= 5 && m <= 7) return "summer";
        if (m >= 8 && m <= 10) return "autumn";
        return "winter";
      }
      return mode;
    }

    function syncSliderThemeAttr() {
      var pref = state.config.sliderTheme || "auto";
      var eff = resolveEffectiveSliderTheme(pref);
      if (eff === "nebula") {
        document.documentElement.removeAttribute("data-agy-slider-theme");
        document.documentElement.removeAttribute("data-agy-season-fx");
      } else {
        document.documentElement.setAttribute("data-agy-slider-theme", eff);
      }
      document.querySelectorAll(".agy-slider-dot").forEach(function (dot) {
        var id = dot.getAttribute("data-slider-theme-id");
        if (id === pref) dot.classList.add("is-active");
        else dot.classList.remove("is-active");
      });
    }

    function setSliderTheme(themeId) {
      if (["auto", "spring", "summer", "autumn", "winter", "nebula"].indexOf(themeId) < 0) return;
      state.config.sliderTheme = themeId;
      syncSliderThemeAttr();
      syncSeasonFxState();
      persistConfigNow();
      if (state.panelOpen) renderPanelBody();
    }

    function mountSliderInlineDots() {
      if (destroyed) return;
      var headerRow = document.querySelector(".ces-ag-effort-row");
      if (!headerRow) return;
      var existing = headerRow.querySelector(".agy-slider-dots");
      if (existing) {
        syncSliderThemeAttr();
        return;
      }
      var box = document.createElement("div");
      box.className = "agy-slider-dots";
      box.setAttribute("data-ag-localization-skip", "true");
      box.setAttribute("data-ces-part", "slider-theme-dots");
      box.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      box.addEventListener("mousedown", function (e) { e.stopPropagation(); });
      box.addEventListener("click", function (e) { e.stopPropagation(); });

      SLIDER_THEMES.forEach(function (st) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "agy-slider-dot" + ((state.config.sliderTheme || "auto") === st.id ? " is-active" : "");
        btn.setAttribute("data-slider-theme-id", st.id);
        btn.setAttribute("data-ag-localization-skip", "true");
        btn.title = "滑条配色：" + st.label;
        btn.style.background = st.dot;
        btn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          setSliderTheme(st.id);
        });
        box.appendChild(btn);
      });

      var valEl = headerRow.querySelector(".ces-ag-effort-value");
      if (valEl && valEl.parentElement === headerRow) {
        headerRow.insertBefore(box, valEl);
      } else {
        headerRow.appendChild(box);
      }
    }

    // ── 持久化（本地磁盘壁纸库优先 + 热注入阶段自动降级与无损迁移） ────────────────
    function persistConfigNow() {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      try {
        sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(state.config));
      } catch (_) {}

      var bridge = getBridge();
      if (bridge && typeof bridge.saveConfig === "function") {
        Promise.resolve(bridge.saveConfig(state.config)).catch(function () {});
        return;
      }
      if (window.nativeStorage && typeof window.nativeStorage.updateItems === "function") {
        var payload = {
          config: state.config,
          images: state.fallbackImages.slice(0, 4)
        };
        var obj = {};
        obj[FALLBACK_STORAGE_KEY] = payload;
        Promise.resolve(window.nativeStorage.updateItems(obj)).catch(function () {});
      }
    }

    function scheduleSaveConfig() {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        saveTimer = null;
        persistConfigNow();
      }, 220);
    }

    function optimizeImageForFallback(file, dataUrl) {
      return new Promise(function (resolve) {
        try {
          if (file && file.type === "image/gif" && dataUrl.length < 2400000) {
            resolve(dataUrl);
            return;
          }
          if (dataUrl.length < 420000) {
            resolve(dataUrl);
            return;
          }
          var img = new Image();
          img.onload = function () {
            try {
              var maxDim = 1920;
              var w = img.naturalWidth || img.width || 1920;
              var h = img.naturalHeight || img.height || 1080;
              if (w > maxDim || h > maxDim) {
                var scale = maxDim / Math.max(w, h);
                w = Math.round(w * scale);
                h = Math.round(h * scale);
              }
              var canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              var ctx = canvas.getContext("2d");
              if (!ctx) { resolve(dataUrl); return; }
              ctx.drawImage(img, 0, 0, w, h);
              var webp = canvas.toDataURL("image/webp", 0.86);
              resolve(webp && webp.length < dataUrl.length ? webp : dataUrl);
            } catch (_) { resolve(dataUrl); }
          };
          img.onerror = function () { resolve(dataUrl); };
          img.src = dataUrl;
        } catch (_) { resolve(dataUrl); }
      });
    }

    function makeThumbnail(key, dataUrl) {
      if (thumbCache.has(key)) return Promise.resolve(thumbCache.get(key));
      return new Promise(function (resolve) {
        if (!dataUrl || dataUrl.length < 180000) {
          thumbCache.set(key, dataUrl);
          resolve(dataUrl);
          return;
        }
        var img = new Image();
        img.onload = function () {
          try {
            var tw = 240;
            var th = Math.max(1, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * tw));
            var c = document.createElement("canvas");
            c.width = tw;
            c.height = th;
            var ctx = c.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, tw, th);
              var tUrl = c.toDataURL("image/jpeg", 0.78);
              thumbCache.set(key, tUrl);
              resolve(tUrl);
              return;
            }
          } catch (_) {}
          thumbCache.set(key, dataUrl);
          resolve(dataUrl);
        };
        img.onerror = function () { resolve(dataUrl); };
        img.src = dataUrl;
      });
    }

    async function loadImageByFile(fileName) {
      if (!fileName) return "";
      if (imageDataCache.has(fileName)) return imageDataCache.get(fileName);
      var bridge = getBridge();
      if (bridge && typeof bridge.readImage === "function") {
        var res = await bridge.readImage(fileName);
        if (res && res.ok && res.dataUrl) {
          imageDataCache.set(fileName, res.dataUrl);
          return res.dataUrl;
        }
      }
      var fb = state.fallbackImages.find(function (x) { return x.file === fileName; });
      if (fb && fb.dataUrl) {
        imageDataCache.set(fileName, fb.dataUrl);
        return fb.dataUrl;
      }
      return "";
    }

    async function selectImageFile(fileName, displayName) {
      var dataUrl = await loadImageByFile(fileName);
      if (!dataUrl) return;
      state.activeDataUrl = dataUrl;
      state.config.mode = "image";
      state.config.imageFile = fileName;
      state.config.imageName = displayName || fileName.replace(/\.[^.]+$/, "");
      rememberCurrentThemeWallpaper();
      applyVisualState();
      persistConfigNow();
      renderPanelBody();
    }

    async function importBrowserFiles(fileList) {
      if (!fileList || !fileList.length) return;
      var bridge = getBridge();
      var firstAdded = null;
      for (var i = 0; i < fileList.length; i += 1) {
        var f = fileList[i];
        if (!f || !/^image\//i.test(f.type || "")) continue;
        var rawUrl = await new Promise(function (resolve) {
          var reader = new FileReader();
          reader.onload = function () { resolve(typeof reader.result === "string" ? reader.result : ""); };
          reader.onerror = function () { resolve(""); };
          reader.readAsDataURL(f);
        });
        if (!rawUrl) continue;

        if (bridge && typeof bridge.importData === "function") {
          var res = await bridge.importData({ name: f.name, dataUrl: rawUrl });
          if (res && res.ok && res.file) {
            imageDataCache.set(res.file, res.dataUrl || rawUrl);
            state.images = res.images || state.images;
            if (!firstAdded) firstAdded = { file: res.file, name: f.name.replace(/\.[^.]+$/, ""), dataUrl: res.dataUrl || rawUrl };
          }
        } else {
          var optUrl = await optimizeImageForFallback(f, rawUrl);
          var id = "local_" + Date.now() + "_" + i + ".webp";
          var baseName = (f.name || "我的壁纸").replace(/\.[^.]+$/, "");
          var entry = { file: id, name: baseName, dataUrl: optUrl, mtime: Date.now() };
          state.fallbackImages = [entry].concat(state.fallbackImages.filter(function (x) { return x.name !== baseName; })).slice(0, 4);
          state.images = state.fallbackImages.slice();
          imageDataCache.set(id, optUrl);
          if (!firstAdded) firstAdded = entry;
        }
      }
      if (firstAdded) {
        state.activeDataUrl = firstAdded.dataUrl;
        state.config.mode = "image";
        state.config.imageFile = firstAdded.file;
        state.config.imageName = firstAdded.name;
        rememberCurrentThemeWallpaper();
        applyVisualState();
        persistConfigNow();
        renderPanelBody();
        showWpToast("🖼️ 已应用新壁纸：" + firstAdded.name);
      }
    }

    async function triggerPickImage() {
      var bridge = getBridge();
      if (bridge && typeof bridge.pickImage === "function") {
        var res = await bridge.pickImage();
        if (res && res.ok) {
          state.images = res.images || state.images;
          if (!res.canceled && res.firstFile && res.firstDataUrl) {
            imageDataCache.set(res.firstFile, res.firstDataUrl);
            state.activeDataUrl = res.firstDataUrl;
            state.config.mode = "image";
            state.config.imageFile = res.firstFile;
            state.config.imageName = res.firstFile.replace(/\.[^.]+$/, "");
            rememberCurrentThemeWallpaper();
            applyVisualState();
            persistConfigNow();
          }
          renderPanelBody();
        }
        return;
      }
      var input = document.getElementById("agy-wallpaper-file-input");
      if (!input) {
        input = document.createElement("input");
        input.id = "agy-wallpaper-file-input";
        input.type = "file";
        input.accept = "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif";
        input.multiple = true;
        input.style.display = "none";
        input.setAttribute("data-ag-localization-skip", "true");
        input.addEventListener("change", function () {
          if (input.files && input.files.length) void importBrowserFiles(input.files);
          input.value = "";
        });
        document.body.appendChild(input);
      }
      input.click();
    }

    async function deleteImageFile(fileName) {
      var bridge = getBridge();
      imageDataCache.delete(fileName);
      thumbCache.delete(fileName);
      if (bridge && typeof bridge.deleteImage === "function") {
        var res = await bridge.deleteImage(fileName);
        if (res && res.ok) state.images = res.images || [];
      } else {
        state.fallbackImages = state.fallbackImages.filter(function (x) { return x.file !== fileName; });
        state.images = state.fallbackImages.slice();
      }
      if (state.config.mode === "image" && state.config.imageFile === fileName) {
        state.config.mode = "stock";
        state.config.imageFile = "";
        state.config.imageName = "";
        state.activeDataUrl = "";
        applyVisualState();
      }
      persistConfigNow();
      renderPanelBody();
    }

    async function refreshFromStorage() {
      var prevCfgJson = "";
      try { prevCfgJson = JSON.stringify(state.config); } catch (_) {}
      var prevImgCount = state.images ? state.images.length : 0;
      var prevActiveUrl = state.activeDataUrl;
      var firstSync = !lastStorageSyncAt;
      lastStorageSyncAt = Date.now();
      var bridge = getBridge();
      if (bridge) {
        try {
          var st = await bridge.getState();
          if (st && st.ok) {
            state.wallpaperDir = st.dir || "";
            state.images = Array.isArray(st.images) ? st.images : [];
            if (st.config) state.config = normalizeConfig(st.config);
            if (st.activeDataUrl && state.config.imageFile) {
              state.activeDataUrl = st.activeDataUrl;
              imageDataCache.set(state.config.imageFile, st.activeDataUrl);
            }
          }
          if (window.nativeStorage && typeof window.nativeStorage.getItems === "function") {
            var items = await window.nativeStorage.getItems();
            var fb = items && items[FALLBACK_STORAGE_KEY];
            if (fb && fb.config) {
              var migratedFile = "";
              if (Array.isArray(fb.images) && fb.images.length) {
                for (var i = 0; i < fb.images.length; i += 1) {
                  var imgItem = fb.images[i];
                  if (imgItem && imgItem.dataUrl) {
                    var imp = await bridge.importData({ name: imgItem.name || "wallpaper", dataUrl: imgItem.dataUrl });
                    if (imp && imp.ok && imp.file) {
                      state.images = imp.images || state.images;
                      imageDataCache.set(imp.file, imp.dataUrl || imgItem.dataUrl);
                      if (fb.config.imageFile === imgItem.file) {
                        migratedFile = imp.file;
                        state.activeDataUrl = imp.dataUrl || imgItem.dataUrl;
                      }
                    }
                  }
                }
              }
              if (!st || !st.config) {
                state.config = normalizeConfig(fb.config);
                if (migratedFile) state.config.imageFile = migratedFile;
                await bridge.saveConfig(state.config);
              }
              var clearObj = {};
              clearObj[FALLBACK_STORAGE_KEY] = null;
              if (typeof window.nativeStorage.updateItems === "function") {
                await window.nativeStorage.updateItems(clearObj);
              }
            }
          }
        } catch (_) {}
      } else {
        try {
          if (window.nativeStorage && typeof window.nativeStorage.getItems === "function") {
            var items2 = await window.nativeStorage.getItems();
            var fb2 = items2 && items2[FALLBACK_STORAGE_KEY];
            if (fb2 && typeof fb2 === "object") {
              if (fb2.config) state.config = normalizeConfig(fb2.config);
              if (Array.isArray(fb2.images)) {
                state.fallbackImages = fb2.images.filter(function (x) { return x && x.file && x.dataUrl; });
                state.images = state.fallbackImages.slice();
                state.fallbackImages.forEach(function (x) { imageDataCache.set(x.file, x.dataUrl); });
              }
              if (state.config.mode === "image" && state.config.imageFile) {
                state.activeDataUrl = imageDataCache.get(state.config.imageFile) || "";
              }
            }
          }
        } catch (_) {}
      }
      var nextCfgJson = "";
      try { nextCfgJson = JSON.stringify(state.config); } catch (_) {}
      var changed = firstSync || nextCfgJson !== prevCfgJson || (state.images ? state.images.length : 0) !== prevImgCount || state.activeDataUrl !== prevActiveUrl;
      if (changed) {
        applyVisualState();
        if (state.panelOpen) renderPanelBody();
      }
    }

    // ── Apple 风格定制物理滑块组件（GPU transform 驱动，120fps 零卡顿） ────────────
    function createAppleSlider(label, key, min, max, unit, onLiveChange, onCommit) {
      var THUMB_W = 18;
      var wrap = document.createElement("div");
      wrap.className = "agy-aslider-wrap";

      var head = document.createElement("div");
      head.className = "agy-aslider-head";
      var labelSpan = document.createElement("span");
      labelSpan.className = "agy-aslider-label";
      labelSpan.textContent = label;
      var valSpan = document.createElement("span");
      valSpan.className = "agy-aslider-val";
      valSpan.textContent = Math.round(state.config[key]) + unit;
      head.appendChild(labelSpan);
      head.appendChild(valSpan);

      var slider = document.createElement("div");
      slider.className = "agy-aslider";
      slider.setAttribute("role", "slider");
      slider.setAttribute("aria-label", label);
      slider.setAttribute("aria-valuemin", String(min));
      slider.setAttribute("aria-valuemax", String(max));

      var track = document.createElement("div");
      track.className = "agy-aslider-track";
      var fill = document.createElement("div");
      fill.className = "agy-aslider-fill";
      track.appendChild(fill);

      var thumb = document.createElement("div");
      thumb.className = "agy-aslider-thumb";

      slider.appendChild(track);
      slider.appendChild(thumb);
      wrap.appendChild(head);
      wrap.appendChild(slider);

      var dragging = false;
      var cachedRect = null;
      var glideTimer = null;
      var moveRaf = null;
      var pendingX = null;
      var currentPct = Math.max(0, Math.min(1, (state.config[key] - min) / Math.max(1, max - min)));

      function renderVisual(pct, isDraggingNow) {
        var p = Math.max(0, Math.min(1, pct));
        currentPct = p;
        var trackW = (cachedRect && cachedRect.width > 0) ? cachedRect.width : (slider.offsetWidth || 318);
        var usable = Math.max(1, trackW - THUMB_W);
        var thumbX = p * usable;
        var fillScale = Math.max(0, Math.min(1, (thumbX + THUMB_W * 0.5) / Math.max(1, trackW)));
        fill.style.transform = "scaleX(" + fillScale.toFixed(4) + ")";
        thumb.style.transform =
          "translate3d(" + thumbX.toFixed(2) + "px, -50%, 0) scale(" + (isDraggingNow ? "1.14" : "1") + ")";
      }

      function applyFromClientX(clientX, isClickGlide) {
        var rect = cachedRect || slider.getBoundingClientRect();
        if (!rect || !(rect.width > 0)) return;
        cachedRect = rect;
        var usable = Math.max(1, rect.width - THUMB_W);
        var p = Math.max(0, Math.min(1, (clientX - rect.left - THUMB_W * 0.5) / usable));
        var nextVal = Math.round(min + p * (max - min));

        if (isClickGlide) {
          slider.classList.add("is-gliding");
          if (glideTimer) clearTimeout(glideTimer);
          glideTimer = setTimeout(function () {
            glideTimer = null;
            slider.classList.remove("is-gliding");
          }, 180);
        } else {
          slider.classList.remove("is-gliding");
        }

        renderVisual(p, dragging);
        valSpan.textContent = nextVal + unit;
        slider.setAttribute("aria-valuenow", String(nextVal));

        if (state.config[key] !== nextVal) {
          state.config[key] = nextVal;
          onLiveChange(nextVal, true);
        }
      }

      slider.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        cachedRect = slider.getBoundingClientRect();
        var startPct = currentPct;
        dragging = true;
        wrap.classList.add("is-dragging");
        try { slider.setPointerCapture(ev.pointerId); } catch (_) {}
        var usable = Math.max(1, cachedRect.width - THUMB_W);
        var hitPct = Math.max(0, Math.min(1, (ev.clientX - cachedRect.left - THUMB_W * 0.5) / usable));
        // 若用户点在远离当前圆钮的位置，给一个 Apple 顺滑滑行动画
        var isJump = Math.abs(hitPct - startPct) > 0.08;
        applyFromClientX(ev.clientX, isJump);
      });

      slider.addEventListener("pointermove", function (ev) {
        if (!dragging) return;
        ev.stopPropagation();
        pendingX = ev.clientX;
        if (moveRaf === null) {
          moveRaf = window.requestAnimationFrame(function () {
            moveRaf = null;
            if (!dragging || pendingX === null) return;
            var x = pendingX;
            pendingX = null;
            applyFromClientX(x, false);
          });
        }
      });

      function finishDrag(ev) {
        if (!dragging) return;
        dragging = false;
        if (moveRaf !== null) {
          window.cancelAnimationFrame(moveRaf);
          moveRaf = null;
        }
        if (pendingX !== null) {
          applyFromClientX(pendingX, false);
          pendingX = null;
        }
        wrap.classList.remove("is-dragging");
        try {
          if (ev && ev.pointerId !== undefined) slider.releasePointerCapture(ev.pointerId);
        } catch (_) {}
        // 松手时轻快弹回正常比例
        slider.classList.add("is-gliding");
        renderVisual(currentPct, false);
        setTimeout(function () { slider.classList.remove("is-gliding"); }, 180);
        cachedRect = null;
        onCommit(state.config[key]);
      }

      slider.addEventListener("pointerup", finishDrag);
      slider.addEventListener("pointercancel", finishDrag);
      slider.addEventListener("lostpointercapture", finishDrag);

      // 首次挂载后按真实宽度渲染初始位置
      window.requestAnimationFrame(function () {
        if (!destroyed) renderVisual(currentPct, false);
      });

      return wrap;
    }

    // ── UI 构建：顶栏入口按钮 + 工坊浮窗 ────────────────────────────────────────
    var PALETTE_SVG =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="3" y="3" width="18" height="18" rx="3"/>' +
      '<circle cx="8.5" cy="8.5" r="1.5"/>' +
      '<path d="M21 15l-5-5L5 21"/>' +
      "</svg>";

    function updateButtonLabel() {
      var lbl = document.getElementById("agy-wallpaper-btn-label");
      if (lbl) lbl.textContent = activeDisplayName();
    }

    function positionPanel() {
      var panel = document.getElementById(PANEL_ID);
      var btn = document.getElementById("agy-wallpaper-btn");
      if (!panel) return;
      if (btn) {
        var r = btn.getBoundingClientRect();
        var top = Math.min(window.innerHeight - 100, r.bottom + 8);
        var left = Math.max(12, Math.min(window.innerWidth - 360, r.right - 348));
        panel.style.top = top + "px";
        panel.style.left = left + "px";
      } else {
        panel.style.top = "48px";
        panel.style.right = "16px";
      }
    }

    var panelRenderedOnce = false;
    var panelRenderedDark = null;
    var lastStorageSyncAt = 0;
    var panelRefreshTimer = null;

    function setPanelOpen(open) {
      state.panelOpen = Boolean(open);
      var panel = ensurePanel();
      if (!panel) return;
      if (state.panelOpen) {
        var darkNow = isDarkMode();
        if (!panelRenderedOnce || panelRenderedDark !== darkNow) {
          renderPanelBody();
        }
        positionPanel();
        panel.classList.add("is-open");
        if (getBridge() && Date.now() - lastStorageSyncAt > 60000) {
          if (panelRefreshTimer) clearTimeout(panelRefreshTimer);
          panelRefreshTimer = setTimeout(function () {
            panelRefreshTimer = null;
            if (state.panelOpen) void refreshFromStorage();
          }, 300);
        }
      } else {
        panel.classList.remove("is-open");
      }
    }

    function renderPanelBody() {
      var panel = document.getElementById(PANEL_ID);
      if (!panel) return;
      var body = panel.querySelector(".agy-wp-body");
      var stockToggle = panel.querySelector("#agy-wp-stock-btn");
      if (!body) return;
      panelRenderedOnce = true;
      panelRenderedDark = isDarkMode();

      if (state.tab !== "wallpaper" && state.tab !== "fx" && state.tab !== "popover" && state.tab !== "boot") {
        state.tab = "wallpaper";
      }
      panel.querySelectorAll("[data-wp-tab]").forEach(function (t) {
        t.classList.toggle("is-active", t.getAttribute("data-wp-tab") === state.tab);
      });
      if (stockToggle) {
        stockToggle.textContent = isActiveWallpaper() ? "恢复原版" : "当前原版";
      }

      body.innerHTML = "";

      /* ═══════════════ TAB 1：🖼️ 壁纸（图库 / 渐变预设 + 4 根苹果滑块） ═══════════════ */
      if (state.tab === "wallpaper") {
        var subTabs = document.createElement("div");
        subTabs.className = "agy-wp-subtabs";
        [
          { id: "presets", label: "渐变预设" },
          { id: "custom", label: "我的壁纸" }
        ].forEach(function (st) {
          var sb = document.createElement("button");
          sb.type = "button";
          sb.className = "agy-wp-fit-btn" + (state.wpSubTab === st.id ? " is-active" : "");
          sb.textContent = st.label;
          sb.addEventListener("click", function () {
            state.wpSubTab = st.id;
            renderPanelBody();
          });
          subTabs.appendChild(sb);
        });
        body.appendChild(subTabs);

        if (state.wpSubTab === "custom") {
          var dz = document.createElement("div");
          dz.className = "agy-wp-dropzone";
          dz.innerHTML =
            '<div class="agy-wp-drop-title">+ 选择本地图片 / 拖拽图片到这里</div>' +
            '<div class="agy-wp-drop-sub">支持 JPG / PNG / WebP / GIF / AVIF，免重启即时生效</div>';
          dz.addEventListener("click", function () { void triggerPickImage(); });
          dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("is-dragover"); });
          dz.addEventListener("dragleave", function () { dz.classList.remove("is-dragover"); });
          dz.addEventListener("drop", function (e) {
            e.preventDefault();
            dz.classList.remove("is-dragover");
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
              void importBrowserFiles(e.dataTransfer.files);
            }
          });
          body.appendChild(dz);

          var bridge = getBridge();
          if (bridge) {
            var row = document.createElement("div");
            row.className = "agy-wp-toolbar-row";
            var openBtn = document.createElement("button");
            openBtn.type = "button";
            openBtn.className = "agy-wp-pill-btn";
            openBtn.textContent = "打开壁纸文件夹";
            openBtn.addEventListener("click", function () { void bridge.openFolder(); });
            var refBtn = document.createElement("button");
            refBtn.type = "button";
            refBtn.className = "agy-wp-pill-btn";
            refBtn.textContent = "刷新目录图片";
            refBtn.addEventListener("click", function () { void refreshFromStorage(); });
            row.appendChild(openBtn);
            row.appendChild(refBtn);
            body.appendChild(row);
          }

          if (!state.images.length) {
            var empty = document.createElement("div");
            empty.className = "agy-wp-empty";
            empty.textContent = "还没有导入图片，点上方按钮挑一张你的专属壁纸吧～";
            body.appendChild(empty);
          } else {
            var grid = document.createElement("div");
            grid.className = "agy-wp-grid";
            state.images.forEach(function (imgInfo) {
              var card = document.createElement("div");
              card.className = "agy-wp-card";
              if (state.config.mode === "image" && state.config.imageFile === imgInfo.file) {
                card.classList.add("is-selected");
              }
              var bg = document.createElement("div");
              bg.className = "agy-wp-card-bg";
              card.appendChild(bg);

              var lbl = document.createElement("div");
              lbl.className = "agy-wp-card-label";
              lbl.textContent = imgInfo.name || imgInfo.file;
              card.appendChild(lbl);

              var del = document.createElement("button");
              del.type = "button";
              del.className = "agy-wp-card-del";
              del.title = "删除壁纸";
              del.textContent = "×";
              del.addEventListener("click", function (ev) {
                ev.stopPropagation();
                void deleteImageFile(imgInfo.file);
              });
              card.appendChild(del);

              card.addEventListener("click", function () {
                void selectImageFile(imgInfo.file, imgInfo.name);
              });

              void loadImageByFile(imgInfo.file).then(function (dUrl) {
                if (!dUrl) return;
                return makeThumbnail(imgInfo.file, dUrl).then(function (tUrl) {
                  bg.style.backgroundImage = 'url("' + tUrl.replace(/"/g, '\\"') + '")';
                });
              });
              grid.appendChild(card);
            });
            body.appendChild(grid);
          }
        } else {
          // 壁纸分类筛选胶囊：全部 | ⚡ 视界 | ✨ 丝绸 | 🎨 经典
          var catRow = document.createElement("div");
          catRow.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:8px;";
          var catDefs = [
            { id: "all", label: "全部" },
            { id: "vision", label: "⚡ 视界" },
            { id: "silk", label: "✨ 丝绸" },
            { id: "classic", label: "🎨 经典" }
          ];
          var curCat = state.wpCat === "study" ? "vision" : (state.wpCat || "all");
          catDefs.forEach(function (cd) {
            var cb = document.createElement("button");
            cb.type = "button";
            var act = curCat === cd.id;
            cb.textContent = cd.label;
            cb.style.cssText =
              "height:23px;border-radius:999px;border:1px solid " + (act ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.08)") + ";" +
              "background:" + (act ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.04)") + ";" +
              "color:" + (act ? "#ffffff" : "rgba(255,255,255,0.68)") + ";" +
              "font-size:11px;font-weight:" + (act ? "600" : "500") + ";cursor:pointer;transition:all 0.15s ease;";
            cb.addEventListener("click", function () {
              state.wpCat = cd.id;
              renderPanelBody();
            });
            catRow.appendChild(cb);
          });
          body.appendChild(catRow);

          var SILK_IDS = { tahoe: 1, sakura: 1, glacier: 1, burgundy: 1, moss: 1, bigsur: 1, moonstone: 1, amber: 1 };
          var VISION_IDS = { "art-eclipse": 1, "art-prism": 1, "art-crimson": 1, "art-synthwave": 1, "art-aurora": 1, "art-chrome": 1 };
          var filteredPresets = PRESETS.filter(function (p) {
            if (curCat === "all") return true;
            if (curCat === "vision") return !!VISION_IDS[p.id];
            if (curCat === "silk") return !!SILK_IDS[p.id];
            if (curCat === "classic") return p.id !== "stock" && !VISION_IDS[p.id] && !SILK_IDS[p.id];
            return true;
          });

          var pGrid = document.createElement("div");
          pGrid.className = "agy-wp-grid";
          var darkNow = isDarkMode();
          filteredPresets.forEach(function (p) {
            var card = document.createElement("div");
            card.className = "agy-wp-card";
            var isSel =
              (p.id === "stock" && state.config.mode === "stock") ||
              (p.id !== "stock" && state.config.mode === "preset" && state.config.presetId === p.id);
            if (isSel) card.classList.add("is-selected");

            var bg = document.createElement("div");
            bg.className = "agy-wp-card-bg";
            bg.style.background = (!darkNow && p.swatchLight) ? p.swatchLight : p.swatch;
            card.appendChild(bg);

            var lbl = document.createElement("div");
            lbl.className = "agy-wp-card-label";
            lbl.textContent = darkNow && p.nameDark ? p.nameDark : p.name;
            card.appendChild(lbl);

            card.addEventListener("click", function () {
              if (p.id === "stock") {
                if (state.config.mode === "stock") return;
                state.config.mode = "stock";
              } else {
                if (state.config.mode === "preset" && state.config.presetId === p.id) return;
                state.config.mode = "preset";
                state.config.presetId = p.id;
              }
              rememberCurrentThemeWallpaper();
              var prevSel = pGrid.querySelector(".agy-wp-card.is-selected");
              if (prevSel && prevSel !== card) prevSel.classList.remove("is-selected");
              card.classList.add("is-selected");
              if (stockToggle) stockToggle.textContent = isActiveWallpaper() ? "恢复原版" : "当前原版";
              applyVisualState();
              scheduleSaveConfig();
            });
            pGrid.appendChild(card);
          });
          body.appendChild(pGrid);
        }

        var sliderCard = document.createElement("div");
        sliderCard.className = "agy-cc-card";
        sliderCard.appendChild(
          createAppleSlider("护眼遮罩浓度", "scrim", 0, 88, "%", function (v) { updateScrimFast(v); }, function () { scheduleSaveConfig(); })
        );
        sliderCard.appendChild(
          createAppleSlider("背景模糊（预烘焙）", "blur", 0, 24, "px", function () { scheduleCanvasBake(true); }, function () { scheduleCanvasBake(false); scheduleSaveConfig(); })
        );
        sliderCard.appendChild(
          createAppleSlider("面板底漆浓度", "panelAlpha", 0, 85, "%", function (v) { schedulePanelAlphaUpdate(v); }, function () { updatePanelAlphaVarsNow(state.config.panelAlpha); scheduleSaveConfig(); })
        );
        sliderCard.appendChild(
          createAppleSlider("壁纸亮度", "brightness", 40, 130, "%", function () { scheduleCanvasBake(true); }, function () { scheduleCanvasBake(false); scheduleSaveConfig(); })
        );

        var fitRow = document.createElement("div");
        fitRow.className = "agy-wp-fit-row";
        [
          ["cover-center", "铺满居中"],
          ["cover-top", "顶部对齐"],
          ["cover-bottom", "底部对齐"],
          ["contain", "完整显示"]
        ].forEach(function (pair) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-wp-fit-btn" + (state.config.fit === pair[0] ? " is-active" : "");
          b.textContent = pair[1];
          b.addEventListener("click", function () {
            state.config.fit = pair[0];
            scheduleCanvasBake(false);
            persistConfigNow();
            renderPanelBody();
          });
          fitRow.appendChild(b);
        });
        sliderCard.appendChild(fitRow);
        body.appendChild(sliderCard);

        // 智能双壁纸绑定卡（深/浅模式分别记住并自动切换）
        var dualCard = document.createElement("div");
        dualCard.className = "agy-cc-card";
        var dualHead = document.createElement("div");
        dualHead.className = "agy-aslider-head";
        var dualOn = Boolean(state.config.autoThemeWallpaper);
        dualHead.innerHTML =
          '<span class="agy-aslider-label">🌗 深/浅模式自动切壁纸</span>' +
          '<span class="agy-aslider-val">' + (dualOn ? "已开启" : "已关闭") + "</span>";
        dualCard.appendChild(dualHead);
        var dualRow = document.createElement("div");
        dualRow.className = "agy-wp-subtabs";
        [
          { on: true, label: "✨ 开启自动切换" },
          { on: false, label: "保持统一" }
        ].forEach(function (opt) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-wp-fit-btn" + (dualOn === opt.on ? " is-active" : "");
          b.textContent = opt.label;
          b.addEventListener("click", function () {
            state.config.autoThemeWallpaper = opt.on;
            if (opt.on) rememberCurrentThemeWallpaper();
            persistConfigNow();
            renderPanelBody();
            showWpToast(opt.on ? "🌗 已开启深/浅双壁纸自动切换" : "已关闭双壁纸自动切换");
          });
          dualRow.appendChild(b);
        });
        dualCard.appendChild(dualRow);
        var dualHint = document.createElement("div");
        dualHint.style.cssText = "font-size:10.5px;opacity:0.62;margin-top:6px;line-height:1.45;";
        dualHint.textContent =
          "🌙 深色：" + describeWallpaperSnap(state.config.darkWallpaper, true) +
          "  ·  ☀️ 浅色：" + describeWallpaperSnap(state.config.lightWallpaper, false);
        dualCard.appendChild(dualHint);
        body.appendChild(dualCard);

        var foot = document.createElement("div");
        foot.className = "agy-wp-status";
        var modeHint = document.createElement("span");
        modeHint.textContent = getBridge() ? "本地原图壁纸库 · 120fps" : "即时预览 · 重启接入图库";
        var resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "agy-wp-pill-btn";
        resetBtn.textContent = "重置参数";
        resetBtn.addEventListener("click", function () {
          state.config.scrim = DEFAULT_CONFIG.scrim;
          state.config.blur = DEFAULT_CONFIG.blur;
          state.config.panelAlpha = DEFAULT_CONFIG.panelAlpha;
          state.config.brightness = DEFAULT_CONFIG.brightness;
          state.config.fit = DEFAULT_CONFIG.fit;
          applyVisualState();
          persistConfigNow();
          renderPanelBody();
        });
        foot.appendChild(modeHint);
        foot.appendChild(resetBtn);
        body.appendChild(foot);
        return;
      }

      /* ═══════════════ TAB 2：✨ 特效（实时迷你特效舞台 + 流光渐变色卡瓷砖） ═══════════════ */
      if (state.tab === "fx") {
        var curSeasonEff = resolveEffectiveSliderTheme(state.config.sliderTheme);
        var curFx = state.config.composerSeasonFx || "follow";
        var effFx = curFx === "follow" ? curSeasonEff : curFx;
        var curCtxMode = state.config.ctxBarMode || "slider";
        var curGlow = state.config.composerGlow || "google";

        var barPalettes = {
          spring: { grad: "linear-gradient(90deg, #65a30d, #bef264)", glow: "rgba(163, 230, 53, 0.55)" },
          summer: { grad: "linear-gradient(90deg, #0284c7, #67e8f9)", glow: "rgba(56, 189, 248, 0.55)" },
          autumn: { grad: "linear-gradient(90deg, #c2410c, #fde047)", glow: "rgba(251, 191, 36, 0.55)" },
          winter: { grad: "linear-gradient(90deg, #3b82f6, #e0f2fe)", glow: "rgba(125, 211, 252, 0.55)" },
          nebula: { grad: "linear-gradient(90deg, #6d28d9, #c4b5fd)", glow: "rgba(167, 139, 250, 0.55)" }
        };
        var fxBorders = {
          spring: { b: "rgba(217, 249, 157, 0.72)", s: "0 0 16px rgba(190, 242, 100, 0.34)", tag: "🌿 春·嫩叶" },
          summer: { b: "rgba(125, 211, 252, 0.75)", s: "0 0 16px rgba(56, 189, 248, 0.36)", tag: "🏖️ 夏·海滩" },
          autumn: { b: "rgba(251, 191, 36, 0.78)", s: "0 0 16px rgba(250, 204, 21, 0.38)", tag: "🍁 秋·暖金" },
          winter: { b: "rgba(186, 230, 253, 0.60)", s: "0 0 14px rgba(125, 211, 252, 0.28)", tag: "❄️ 冬·雪景" },
          off: { b: "var(--agy-wp-accent, rgba(255,255,255,0.30))", s: "0 0 14px var(--agy-wp-accent-glow, rgba(56,189,248,0.28))", tag: "✨ 纯净玻璃" }
        };
        var fxVisual = fxBorders[effFx] || fxBorders.off;
        var barVisual = curCtxMode === "wallpaper"
          ? { grad: "var(--agy-wp-scroll-grad-h, linear-gradient(90deg, #38bdf8, #818cf8))", glow: "var(--agy-wp-accent-glow, rgba(56,189,248,0.55))" }
          : (barPalettes[curSeasonEff] || barPalettes.winter);

        // 顶部实时迷你特效舞台
        var fxStage = document.createElement("div");
        fxStage.className = "agy-fx-mini-stage";
        var miniComp = document.createElement("div");
        miniComp.className = "agy-fx-mini-composer";
        miniComp.setAttribute("data-glow", curGlow);
        miniComp.style.setProperty("--agy-fx-border", curGlow === "off" ? fxVisual.b : "transparent");
        miniComp.style.setProperty("--agy-fx-shadow", fxVisual.s);
        miniComp.style.setProperty("--agy-fx-bar-grad", barVisual.grad);
        miniComp.style.setProperty("--agy-fx-bar-glow", barVisual.glow);
        miniComp.innerHTML =
          '<div class="agy-fx-mini-top">' +
            '<span>输入任何问题，实时效果预览…</span>' +
            '<span class="agy-fx-mini-season-tag">' + fxVisual.tag + '</span>' +
          '</div>' +
          '<div class="agy-fx-mini-bottom">' +
            '<span class="agy-fx-mini-pill">✦ Gemini · 推理滑条</span>' +
            '<div class="agy-fx-mini-bar"><div class="agy-fx-mini-bar-fill"></div><div class="agy-fx-mini-bar-knob"></div></div>' +
          '</div>';
        fxStage.appendChild(miniComp);
        body.appendChild(fxStage);

        // 卡片 1：输入框外圈流光
        var cGlow = document.createElement("div");
        cGlow.className = "agy-cc-card";
        var glowHead = document.createElement("div");
        glowHead.className = "agy-aslider-head";
        glowHead.innerHTML = '<span class="agy-aslider-label">输入框外圈流光</span>';
        cGlow.appendChild(glowHead);
        var glowRow = document.createElement("div");
        glowRow.className = "agy-fx-tile-grid";
        [
          { id: "google", label: "谷歌四色", bg: "linear-gradient(135deg, rgba(66,133,244,0.48), rgba(52,168,83,0.40), rgba(251,188,5,0.42), rgba(234,67,53,0.44))" },
          { id: "gemini", label: "Gemini 极光", bg: "linear-gradient(135deg, rgba(56,189,248,0.48), rgba(155,114,203,0.48), rgba(217,101,112,0.44))" },
          { id: "off", label: "主题默认", bg: "linear-gradient(135deg, color-mix(in srgb, var(--agy-wp-accent, #64748b) 36%, rgba(30,41,59,0.55)), rgba(15,23,42,0.55))" }
        ].forEach(function (item) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + (curGlow === item.id ? " is-active" : "");
          b.style.background = item.bg;
          b.textContent = item.label;
          b.addEventListener("click", function () {
            state.config.composerGlow = item.id;
            applyVisualState();
            persistConfigNow();
            renderPanelBody();
          });
          glowRow.appendChild(b);
        });
        cGlow.appendChild(glowRow);
        body.appendChild(cGlow);

        // 卡片 2：推理滑条四季配色（真实流光渐变瓷砖）
        var cSeason = document.createElement("div");
        cSeason.className = "agy-cc-card";
        var seasonHead = document.createElement("div");
        seasonHead.className = "agy-aslider-head";
        var seasonNames = { spring: "春·嫩叶", summer: "夏·薄荷", autumn: "秋·枫珀", winter: "冬·寒冰", nebula: "经典紫" };
        seasonHead.innerHTML =
          '<span class="agy-aslider-label">推理滑条四季配色</span>' +
          '<span class="agy-aslider-val">' + (seasonNames[curSeasonEff] || "") + "</span>";
        cSeason.appendChild(seasonHead);
        var seasonTiles = [
          { id: "auto", label: "✨ 自动随季", bg: "linear-gradient(135deg, rgba(132,204,22,0.42), rgba(6,182,212,0.42), rgba(245,158,11,0.42))" },
          { id: "spring", label: "🌿 春·嫩叶", bg: "linear-gradient(135deg, rgba(101,163,13,0.58), rgba(190,242,100,0.46))" },
          { id: "summer", label: "🌊 夏·薄荷", bg: "linear-gradient(135deg, rgba(2,132,199,0.58), rgba(45,212,191,0.48))" },
          { id: "autumn", label: "🍁 秋·枫珀", bg: "linear-gradient(135deg, rgba(194,65,12,0.60), rgba(251,191,36,0.50))" },
          { id: "winter", label: "❄️ 冬·寒冰", bg: "linear-gradient(135deg, rgba(59,130,246,0.54), rgba(186,230,253,0.46))" },
          { id: "nebula", label: "🌌 经典紫", bg: "linear-gradient(135deg, rgba(109,40,217,0.58), rgba(192,132,252,0.48))" }
        ];
        var seasonGrid = document.createElement("div");
        seasonGrid.className = "agy-fx-tile-grid";
        seasonTiles.forEach(function (st) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + ((state.config.sliderTheme || "auto") === st.id ? " is-active" : "");
          b.style.background = st.bg;
          b.textContent = st.label;
          b.addEventListener("click", function () { setSliderTheme(st.id); });
          seasonGrid.appendChild(b);
        });
        cSeason.appendChild(seasonGrid);
        body.appendChild(cSeason);

        // 卡片 3：上下文进度条配色
        var cCtx = document.createElement("div");
        cCtx.className = "agy-cc-card";
        var ctxHead = document.createElement("div");
        ctxHead.className = "agy-aslider-head";
        ctxHead.innerHTML =
          '<span class="agy-aslider-label">上下文进度条配色</span>' +
          '<span class="agy-aslider-val">' + (curCtxMode === "wallpaper" ? "跟随壁纸主色" : "跟随四季滑条") + "</span>";
        cCtx.appendChild(ctxHead);
        var ctxRow = document.createElement("div");
        ctxRow.className = "agy-wp-subtabs";
        [
          { id: "slider", label: "🍃 跟随四季滑条" },
          { id: "wallpaper", label: "🎨 跟随壁纸主色" }
        ].forEach(function (opt) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-wp-fit-btn" + (curCtxMode === opt.id ? " is-active" : "");
          b.textContent = opt.label;
          b.addEventListener("click", function () {
            state.config.ctxBarMode = opt.id;
            applyVisualState();
            persistConfigNow();
            renderPanelBody();
          });
          ctxRow.appendChild(b);
        });
        cCtx.appendChild(ctxRow);
        body.appendChild(cCtx);

        // 卡片 4：输入框四季特效（季节渐变瓷砖）
        var cFx = document.createElement("div");
        cFx.className = "agy-cc-card";
        var fxHead = document.createElement("div");
        fxHead.className = "agy-aslider-head";
        var fxLabels = { follow: "跟随滑条", spring: "春·黄绿", summer: "夏·海滩", autumn: "秋·果实", winter: "冬·官方", off: "已关闭" };
        fxHead.innerHTML =
          '<span class="agy-aslider-label">输入框四季特效</span>' +
          '<span class="agy-aslider-val">' + (fxLabels[curFx] || "跟随滑条") + "</span>";
        cFx.appendChild(fxHead);
        var fxGrid = document.createElement("div");
        fxGrid.className = "agy-fx-tile-grid";
        [
          { id: "follow", label: "跟随滑条", bg: "linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.06))" },
          { id: "spring", label: "🌿 春", bg: "linear-gradient(135deg, rgba(101,163,13,0.52), rgba(217,249,157,0.40))" },
          { id: "summer", label: "🏖️ 夏", bg: "linear-gradient(135deg, rgba(14,165,233,0.52), rgba(125,211,252,0.40))" },
          { id: "autumn", label: "🍁 秋", bg: "linear-gradient(135deg, rgba(217,119,6,0.56), rgba(253,224,71,0.44))" },
          { id: "winter", label: "❄️ 冬(官方)", bg: "linear-gradient(135deg, rgba(59,130,246,0.48), rgba(224,242,254,0.38))" },
          { id: "off", label: "关闭", bg: "linear-gradient(135deg, rgba(100,116,139,0.36), rgba(51,65,85,0.42))" }
        ].forEach(function (opt) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + (curFx === opt.id ? " is-active" : "");
          b.style.background = opt.bg;
          b.textContent = opt.label;
          b.addEventListener("click", function () {
            state.config.composerSeasonFx = opt.id;
            syncSeasonFxState();
            persistConfigNow();
            renderPanelBody();
          });
          fxGrid.appendChild(b);
        });
        cFx.appendChild(fxGrid);
        body.appendChild(cFx);

        // 卡片 5：模型头像与呼吸光圈风格（4 合 1 控制中心大一统）
        var curBadgeStyle = state.config.badgeStyle || "aurora";
        var cBadge = document.createElement("div");
        cBadge.className = "agy-cc-card";
        var badgeHead = document.createElement("div");
        badgeHead.className = "agy-aslider-head";
        var badgeNames = { aurora: "极光呼吸", wallpaper: "跟随壁纸主色", minimal: "简约静默" };
        badgeHead.innerHTML =
          '<span class="agy-aslider-label">模型头像光圈</span>' +
          '<span class="agy-aslider-val">' + (badgeNames[curBadgeStyle] || "极光呼吸") + "</span>";
        cBadge.appendChild(badgeHead);
        var badgeGrid = document.createElement("div");
        badgeGrid.className = "agy-fx-tile-grid";
        [
          { id: "aurora", label: "🌌 极光呼吸", bg: "linear-gradient(135deg, rgba(139,92,246,0.52), rgba(56,189,248,0.44))" },
          { id: "wallpaper", label: "🎨 跟随壁纸", bg: "linear-gradient(135deg, color-mix(in srgb, var(--agy-wp-accent, #fb7185) 56%, rgba(15,23,42,0.4)), rgba(255,255,255,0.12))" },
          { id: "minimal", label: "🫧 简约静默", bg: "linear-gradient(135deg, rgba(148,163,184,0.34), rgba(51,65,85,0.40))" }
        ].forEach(function (opt) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + (curBadgeStyle === opt.id ? " is-active" : "");
          b.style.background = opt.bg;
          b.textContent = opt.label;
          b.addEventListener("click", function () {
            state.config.badgeStyle = opt.id;
            applyVisualState();
            persistConfigNow();
            renderPanelBody();
          });
          badgeGrid.appendChild(b);
        });
        cBadge.appendChild(badgeGrid);
        body.appendChild(cBadge);

        // 卡片 5.5：侧边栏/工坊/设置 随动柔光光晕（默认关闭，可按需开启）
        var curSidebarGlow = state.config.sidebarGlowStyle || "off";
        var cSideGlow = document.createElement("div");
        cSideGlow.className = "agy-cc-card";
        var sideGlowHead = document.createElement("div");
        sideGlowHead.className = "agy-aslider-head";
        var sideGlowNames = { off: "已关闭", wallpaper: "随壁纸同色", classic: "原版纯白" };
        sideGlowHead.innerHTML =
          '<span class="agy-aslider-label">随动柔光光晕（侧栏/工坊/设置）</span>' +
          '<span class="agy-aslider-val">' + (sideGlowNames[curSidebarGlow] || "已关闭") + "</span>";
        cSideGlow.appendChild(sideGlowHead);
        var sideGlowGrid = document.createElement("div");
        sideGlowGrid.className = "agy-fx-tile-grid";
        [
          { id: "off", label: "🚫 关闭", bg: "linear-gradient(135deg, rgba(100,116,139,0.28), rgba(30,41,59,0.44))" },
          { id: "wallpaper", label: "🎨 随壁纸同色", bg: "linear-gradient(135deg, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 54%, rgba(255,255,255,0.22)), color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 24%, rgba(15,23,42,0.45)))" },
          { id: "classic", label: "✨ 原版纯白", bg: "linear-gradient(135deg, rgba(255,255,255,0.34), rgba(148,163,184,0.22))" }
        ].forEach(function (opt) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + (curSidebarGlow === opt.id ? " is-active" : "");
          b.style.background = opt.bg;
          b.textContent = opt.label;
          b.addEventListener("click", function () {
            state.config.sidebarGlowStyle = opt.id;
            applyVisualState();
            persistConfigNow();
            renderPanelBody();
          });
          sideGlowGrid.appendChild(b);
        });
        cSideGlow.appendChild(sideGlowGrid);
        if (curSidebarGlow !== "off") {
          var glowSliderWrap = document.createElement("div");
          glowSliderWrap.style.marginTop = "8px";
          glowSliderWrap.appendChild(
            createAppleSlider(
              "光晕强度",
              "sidebarGlowOpacity",
              10,
              60,
              "%",
              function (v) {
                document.documentElement.style.setProperty("--agy-glow-alpha", (clampNum(v, 10, 60, 28) / 100).toFixed(3));
              },
              function () {
                scheduleSaveConfig();
              }
            )
          );
          cSideGlow.appendChild(glowSliderWrap);
        }
        body.appendChild(cSideGlow);

        // 卡片 5.6：整窗透明度 / 窗口置顶 / 失焦自动半透（原生硬件合成 120fps）
        var cWinFx = document.createElement("div");
        cWinFx.className = "agy-cc-card";
        cWinFx.appendChild(
          createAppleSlider(
            "🪟 整窗透明度（透视桌面）",
            "windowOpacity",
            50,
            100,
            "%",
            function (v) {
              var bRef = getBridge();
              if (bRef && typeof bRef.setWindowEffects === "function") {
                try {
                  void bRef.setWindowEffects({
                    opacity: clampNum(v, 50, 100, 100),
                    alwaysOnTop: Boolean(state.config.windowAlwaysOnTop),
                    blurDim: Boolean(state.config.windowBlurDim)
                  });
                } catch (_) {}
              }
            },
            function () {
              scheduleSaveConfig();
            }
          )
        );
        var winToggleGrid = document.createElement("div");
        winToggleGrid.className = "agy-fx-tile-grid";
        winToggleGrid.style.marginTop = "8px";
        [
          {
            key: "windowAlwaysOnTop",
            label: "📌 窗口置顶",
            bg: "linear-gradient(135deg, color-mix(in srgb, var(--agy-wp-accent, #38bdf8) 46%, rgba(15,23,42,0.42)), rgba(255,255,255,0.10))"
          },
          {
            key: "windowBlurDim",
            label: "👻 失焦自动半透",
            bg: "linear-gradient(135deg, rgba(139,92,246,0.44), rgba(30,41,59,0.46))"
          }
        ].forEach(function (opt) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + (state.config[opt.key] ? " is-active" : "");
          b.style.background = opt.bg;
          b.textContent = opt.label;
          b.addEventListener("click", function () {
            state.config[opt.key] = !state.config[opt.key];
            applyVisualState();
            persistConfigNow();
            renderPanelBody();
          });
          winToggleGrid.appendChild(b);
        });
        cWinFx.appendChild(winToggleGrid);
        body.appendChild(cWinFx);

        // 卡片 6：沉浸专注模式（Zen Mode · Alt+Z）
        var cZen = document.createElement("div");
        cZen.className = "agy-cc-card";
        var zenHead = document.createElement("div");
        zenHead.className = "agy-aslider-head";
        zenHead.innerHTML =
          '<span class="agy-aslider-label">🧘 沉浸专注模式</span>' +
          '<span class="agy-aslider-val">快捷键 Alt+X</span>';
        cZen.appendChild(zenHead);
        var zenBtn = document.createElement("button");
        zenBtn.type = "button";
        zenBtn.className = "agy-wp-fit-btn" + (state.zenMode ? " is-active" : "");
        zenBtn.style.width = "100%";
        zenBtn.textContent = state.zenMode ? "✨ 退出专注模式" : "🧘 开启纯享专注模式（收起侧栏）";
        zenBtn.addEventListener("click", function () { setZenMode(!state.zenMode); });
        cZen.appendChild(zenBtn);
        body.appendChild(cZen);
        return;
      }

      /* ═══════════════ TAB 3：🌌 浮窗（实时星空预览舞台 + 9 宫格弹层/额度表星空主题） ═══════════════ */
      if (state.tab === "popover") {
        var curPopTh = state.config.popoverTheme || "auto";
        var curAutoMapped = state.config.mode === "preset" ? (PRESET_POPOVER_MAP[state.config.presetId] || "nebula") : "nebula";
        var curPopLabel = curPopTh === "auto"
          ? ("跟随壁纸 · " + ((POPOVER_THEMES[curAutoMapped] && POPOVER_THEMES[curAutoMapped].name) || "自适应"))
          : ((POPOVER_THEMES[curPopTh] && POPOVER_THEMES[curPopTh].name) || "跟随壁纸");

        // 顶部实时迷你浮窗预览舞台
        var popStage = document.createElement("div");
        popStage.className = "agy-cc-card";
        popStage.style.cssText =
          "padding:12px;border-radius:16px;background-color:var(--agy-pop-bg, rgba(7,9,17,0.96));" +
          "background-image:radial-gradient(1.4px 1.4px at 14% 20%, rgba(255,255,255,0.58) 50%, transparent 100%)," +
          "radial-gradient(1.1px 1.1px at 84% 18%, var(--agy-pop-star1, rgba(196,181,253,0.58)) 50%, transparent 100%)," +
          "radial-gradient(1.2px 1.2px at 66% 78%, var(--agy-pop-star2, rgba(125,211,252,0.48)) 50%, transparent 100%)," +
          "radial-gradient(100% 60% at 88% 0%, var(--agy-pop-nebula1, rgba(99,102,241,0.20)) 0%, transparent 64%)," +
          "radial-gradient(90% 55% at 10% 100%, var(--agy-pop-nebula2, rgba(45,212,191,0.14)) 0%, transparent 62%);" +
          "border:1px solid var(--agy-pop-border, rgba(255,255,255,0.18));" +
          "box-shadow:inset 0 1px 0 rgba(255,255,255,0.30), 0 10px 28px rgba(0,0,0,0.42);";
        popStage.innerHTML =
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
            '<span style="font-size:11px;font-weight:600;color:rgba(255,255,255,0.88);">✦ 浮窗与额度表实时预览</span>' +
            '<span style="font-size:10.5px;color:rgba(255,255,255,0.58);">' + curPopLabel + '</span>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            '<div style="padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;gap:8px;">' +
              '<span style="width:22px;height:22px;border-radius:999px;border:2.5px solid #34d399;display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#34d399;flex-shrink:0;">96</span>' +
              '<div style="min-width:0;"><div style="font-size:11px;font-weight:600;color:rgba(255,255,255,0.9);">5 小时额度</div><div style="font-size:9.5px;color:rgba(255,255,255,0.48);">黑曜星空圆环</div></div>' +
            '</div>' +
            '<div style="padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;gap:8px;">' +
              '<span style="width:22px;height:22px;border-radius:999px;border:2.5px solid #fb7185;display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#fb7185;flex-shrink:0;">12</span>' +
              '<div style="min-width:0;"><div style="font-size:11px;font-weight:600;color:rgba(255,255,255,0.9);">模型选择菜单</div><div style="font-size:9.5px;color:rgba(255,255,255,0.48);">高对比无偏色</div></div>' +
            '</div>' +
          '</div>';
        body.appendChild(popStage);

        // 9 宫格星空配色选择卡
        var cPopTheme = document.createElement("div");
        cPopTheme.className = "agy-cc-card";
        var popHead = document.createElement("div");
        popHead.className = "agy-aslider-head";
        popHead.innerHTML =
          '<span class="agy-aslider-label">浮窗星空主题</span>' +
          '<span class="agy-aslider-val">9 款专属配色</span>';
        cPopTheme.appendChild(popHead);
        var popGrid = document.createElement("div");
        popGrid.className = "agy-fx-tile-grid";
        var popItems = [
          { id: "auto", label: "✨ 跟随壁纸", bg: "radial-gradient(ellipse 80% 70% at 85% 15%, var(--agy-wp-accent-soft, rgba(129,140,248,0.45)) 0%, transparent 65%), #090b14" },
          { id: "amber", label: "琥珀流金", bg: POPOVER_THEMES.amber.swatch },
          { id: "glacier", label: "冰川星蓝", bg: POPOVER_THEMES.glacier.swatch },
          { id: "emerald", label: "极光翡翠", bg: POPOVER_THEMES.emerald.swatch },
          { id: "sakura", label: "夜樱酒红", bg: POPOVER_THEMES.sakura.swatch },
          { id: "moonstone", label: "月光紫晶", bg: POPOVER_THEMES.moonstone.swatch },
          { id: "bigsur", label: "大苏尔暮星", bg: POPOVER_THEMES.bigsur.swatch },
          { id: "nebula", label: "深空极光", bg: POPOVER_THEMES.nebula.swatch },
          { id: "obsidian", label: "纯粹曜黑", bg: POPOVER_THEMES.obsidian.swatch }
        ];
        popItems.forEach(function (item) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "agy-fx-tile" + (curPopTh === item.id ? " is-active" : "");
          b.style.background = item.bg;
          b.textContent = item.label;
          b.addEventListener("click", function () {
            state.config.popoverTheme = item.id;
            applyVisualState();
            persistConfigNow();
            renderPanelBody();
          });
          popGrid.appendChild(b);
        });
        cPopTheme.appendChild(popGrid);
        var popNote = document.createElement("div");
        popNote.style.cssText = "font-size:10.5px;color:rgba(255,255,255,0.46);line-height:1.45;padding:2px 2px 0;";
        popNote.textContent = "同时作用于模型菜单、额度表、二级用量与工坊面板；选「跟随壁纸」时每张壁纸自动 1:1 匹配专属黑曜星空。";
        cPopTheme.appendChild(popNote);
        body.appendChild(cPopTheme);
        return;
      }

      /* ═══════════════ TAB 4：🍏 开机（专属 Apple 开屏工坊 + 实时迷你预览卡） ═══════════════ */
      var splashOn = state.config.launchSplash !== false;
      var curSplashTheme = state.config.splashTheme || "monterey";
      var splashThemeMeta = {
        monterey: { name: "蒙特雷紫魅", bg: "radial-gradient(ellipse at 14% 88%, #2b00dc 0%, transparent 62%), radial-gradient(ellipse at 86% 42%, #cc4b94 0%, transparent 58%), radial-gradient(ellipse at 52% 16%, #7c7682 0%, transparent 55%), linear-gradient(135deg, #3b0266 0%, #9d00a8 55%, #c800e8 100%)" },
        sonoma: { name: "索诺玛晴海", bg: "radial-gradient(ellipse at 14% 90%, #0048e8 0%, transparent 62%), radial-gradient(ellipse at 82% 24%, #26d0ce 0%, transparent 58%), linear-gradient(135deg, #062868 0%, #0288d1 100%)" },
        ventura: { name: "文图拉落日", bg: "radial-gradient(ellipse at 12% 88%, #1d36cc 0%, transparent 60%), radial-gradient(ellipse at 84% 22%, #ff7a29 0%, transparent 58%), linear-gradient(135deg, #2b1250 0%, #e03e7c 100%)" },
        tahoe: { name: "太浩极光", bg: "radial-gradient(ellipse at 14% 86%, #0c6ee8 0%, transparent 60%), radial-gradient(ellipse at 84% 24%, #2dd4bf 0%, transparent 58%), linear-gradient(135deg, #051a36 0%, #7c3aed 100%)" },
        imac_rose: { name: "iMac 樱桃玫瑰", bg: "radial-gradient(ellipse at 14% 88%, #d81b60 0%, transparent 60%), radial-gradient(ellipse at 84% 22%, #ff758f 0%, transparent 58%), linear-gradient(135deg, #6b1244 0%, #a83cd4 100%)" },
        titanium: { name: "Pro 午夜钛金", bg: "radial-gradient(ellipse at 14% 88%, #1d3b78 0%, transparent 60%), radial-gradient(ellipse at 84% 22%, #cbd5e1 0%, transparent 55%), linear-gradient(135deg, #0c101a 0%, #33528a 100%)" },
        random: { name: "每次开机随机", bg: "radial-gradient(ellipse at 18% 86%, #2b00dc 0%, transparent 58%), radial-gradient(ellipse at 84% 24%, #26d0ce 0%, transparent 56%), linear-gradient(135deg, #6b1244 0%, #ff7a29 100%)" }
      };
      var meta = splashThemeMeta[curSplashTheme] || splashThemeMeta.monterey;
      var miniHelloD =
        "M 42 152 C 74 114, 116 56, 108 32 C 102 18, 86 24, 78 52 L 56 158 " +
        "C 66 122, 98 98, 120 100 C 136 102, 130 132, 122 150 C 118 160, 132 164, 152 146 " +
        "C 172 128, 204 112, 200 100 C 194 88, 168 96, 160 124 C 152 150, 174 166, 204 150 " +
        "C 234 134, 276 62, 268 32 C 262 16, 246 24, 238 54 L 216 146 C 212 162, 228 166, 250 150 " +
        "C 280 128, 326 62, 318 32 C 312 16, 296 24, 288 54 L 266 146 C 262 162, 280 166, 306 148 " +
        "C 326 134, 344 102, 376 100 C 406 98, 418 124, 404 148 C 390 168, 356 164, 348 142 " +
        "C 340 120, 362 98, 392 104 C 414 108, 434 116, 456 104";

      var miniStage = document.createElement("div");
      miniStage.className = "agy-boot-mini-stage";
      miniStage.style.background = meta.bg;
      miniStage.title = "点击全屏预览开机动画";
      var miniCenterSlot = document.createElement("div");
      miniCenterSlot.style.cssText = "display:flex;align-items:center;justify-content:center;width:100%;";
      function updateMiniStageText(rawText) {
        var trimmed = String(rawText || "").trim();
        if (!trimmed || trimmed.toLowerCase() === "hello") {
          miniCenterSlot.innerHTML =
            '<svg class="agy-boot-mini-hello" viewBox="0 0 500 200">' +
            '<path d="' + miniHelloD + '" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>' +
            "</svg>";
        } else {
          miniCenterSlot.innerHTML = "";
          var txtEl = document.createElement("div");
          txtEl.className = "agy-boot-mini-custom";
          txtEl.textContent = trimmed;
          miniCenterSlot.appendChild(txtEl);
        }
      }
      updateMiniStageText(state.config.splashText);
      miniStage.appendChild(miniCenterSlot);
      var miniBadge = document.createElement("div");
      miniBadge.className = "agy-boot-mini-badge";
      miniBadge.textContent = "ANTIGRAVITY · LIQUID GLASS";
      miniStage.appendChild(miniBadge);
      miniStage.addEventListener("click", function () {
        setPanelOpen(false);
        playLaunchSplash(true);
      });
      body.appendChild(miniStage);

      var cBoot = document.createElement("div");
      cBoot.className = "agy-cc-card";
      var splashHead = document.createElement("div");
      splashHead.className = "agy-aslider-head";
      splashHead.innerHTML =
        '<span class="agy-aslider-label">Apple 开机动画</span>' +
        '<span class="agy-aslider-val">' + (splashOn ? meta.name : "已关闭") + "</span>";
      cBoot.appendChild(splashHead);

      var bootToggleRow = document.createElement("div");
      bootToggleRow.className = "agy-wp-subtabs";
      [
        { id: "on", label: "🍏 开启开机动画", active: splashOn },
        { id: "off", label: "关闭", active: !splashOn }
      ].forEach(function (opt) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "agy-wp-fit-btn" + (opt.active ? " is-active" : "");
        b.textContent = opt.label;
        b.addEventListener("click", function () {
          state.config.launchSplash = opt.id === "on";
          persistConfigNow();
          renderPanelBody();
        });
        bootToggleRow.appendChild(b);
      });
      cBoot.appendChild(bootToggleRow);

      var swatchRow = document.createElement("div");
      swatchRow.className = "agy-splash-swatches";
      swatchRow.style.justifyContent = "space-between";
      [
        { id: "monterey", title: "蒙特雷紫魅", bg: "linear-gradient(135deg, #2b00dc 0%, #c800e8 55%, #cc4b94 100%)" },
        { id: "sonoma", title: "索诺玛晴海", bg: "linear-gradient(135deg, #0048e8 0%, #0288d1 55%, #26d0ce 100%)" },
        { id: "ventura", title: "文图拉落日", bg: "linear-gradient(135deg, #1d36cc 0%, #e03e7c 52%, #ff7a29 100%)" },
        { id: "tahoe", title: "太浩极光", bg: "linear-gradient(135deg, #0c6ee8 0%, #2dd4bf 55%, #7c3aed 100%)" },
        { id: "imac_rose", title: "iMac 樱桃玫瑰", bg: "linear-gradient(135deg, #d81b60 0%, #ff758f 55%, #a83cd4 100%)" },
        { id: "titanium", title: "Pro 午夜钛金", bg: "linear-gradient(135deg, #1d3b78 0%, #475569 55%, #cbd5e1 100%)" },
        { id: "random", title: "每次开机随机换色", bg: "conic-gradient(#c800e8, #0048e8, #2dd4bf, #ff7a29, #ff758f, #c800e8)", icon: "🎲" }
      ].forEach(function (sw) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.className = "agy-splash-swatch" + (curSplashTheme === sw.id ? " is-active" : "");
        dot.title = sw.title;
        dot.style.background = sw.bg;
        if (sw.icon) dot.textContent = sw.icon;
        dot.addEventListener("click", function () {
          state.config.launchSplash = true;
          state.config.splashTheme = sw.id;
          persistConfigNow();
          renderPanelBody();
        });
        swatchRow.appendChild(dot);
      });
      cBoot.appendChild(swatchRow);

      var splashInput = document.createElement("input");
      splashInput.type = "text";
      splashInput.className = "agy-splash-text-input";
      splashInput.maxLength = 32;
      splashInput.placeholder = "自定义开屏文字（留空为苹果手写 hello，回车预览）";
      splashInput.value = state.config.splashText || "";
      splashInput.addEventListener("input", function () {
        state.config.splashText = splashInput.value.slice(0, 32);
        updateMiniStageText(state.config.splashText);
        scheduleSaveConfig();
      });
      splashInput.addEventListener("keydown", function (e) {
        e.stopPropagation();
        if (e.key === "Enter") {
          state.config.splashText = splashInput.value.slice(0, 32);
          persistConfigNow();
          setPanelOpen(false);
          playLaunchSplash(true);
        }
      });
      cBoot.appendChild(splashInput);
      body.appendChild(cBoot);

      var ctaBtn = document.createElement("button");
      ctaBtn.type = "button";
      ctaBtn.className = "agy-boot-cta-btn";
      ctaBtn.textContent = "▶ 全屏预览开机动画";
      ctaBtn.addEventListener("click", function () {
        setPanelOpen(false);
        playLaunchSplash(true);
      });
      body.appendChild(ctaBtn);
    }

    function ensurePanel() {
      var panel = document.getElementById(PANEL_ID);
      if (panel) return panel;
      if (!document.body) return null;

      panel = document.createElement("div");
      panel.id = PANEL_ID;
      panel.setAttribute("data-ag-localization-skip", "true");
      panel.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      panel.addEventListener("click", function (e) { e.stopPropagation(); });

      var header = document.createElement("div");
      header.className = "agy-wp-header";
      header.innerHTML =
        '<div class="agy-wp-title">' + PALETTE_SVG + "<span>壁纸与主题工坊</span></div>" +
        '<div class="agy-wp-header-actions">' +
        '  <button type="button" id="agy-wp-lucky-btn" title="今日手气：一键随机搭配壁纸、滑条与开屏">🎲</button>' +
        '  <button type="button" id="agy-wp-stock-btn" class="agy-wp-pill-btn">恢复原版</button>' +
        '  <button type="button" id="agy-wp-close-btn" class="agy-wp-close" title="关闭">×</button>' +
        "</div>";
      panel.appendChild(header);

      var tabs = document.createElement("div");
      tabs.className = "agy-wp-tabs";
      tabs.innerHTML =
        '<button type="button" class="agy-wp-tab is-active" data-wp-tab="wallpaper">🖼️ 壁纸</button>' +
        '<button type="button" class="agy-wp-tab" data-wp-tab="fx">✨ 特效</button>' +
        '<button type="button" class="agy-wp-tab" data-wp-tab="popover">🌌 浮窗</button>' +
        '<button type="button" class="agy-wp-tab" data-wp-tab="boot">🍏 开机</button>';
      panel.appendChild(tabs);

      var body = document.createElement("div");
      body.className = "agy-wp-body";
      panel.appendChild(body);

      panel.querySelector("#agy-wp-close-btn").addEventListener("click", function () {
        setPanelOpen(false);
      });
      var luckyBtn = panel.querySelector("#agy-wp-lucky-btn");
      if (luckyBtn) {
        luckyBtn.addEventListener("click", function () { rollLuckyTheme(); });
      }
      panel.querySelector("#agy-wp-stock-btn").addEventListener("click", function () {
        state.config.mode = "stock";
        rememberCurrentThemeWallpaper();
        applyVisualState();
        persistConfigNow();
        renderPanelBody();
      });
      // 全面板拖拽图片即换壁纸（任意 Tab 下拖图松手秒换）
      var panelDragDepth = 0;
      panel.addEventListener("dragenter", function (e) {
        if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") >= 0) {
          e.preventDefault();
          panelDragDepth += 1;
          panel.classList.add("is-panel-dragover");
        }
      });
      panel.addEventListener("dragover", function (e) {
        if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") >= 0) {
          e.preventDefault();
          panel.classList.add("is-panel-dragover");
        }
      });
      panel.addEventListener("dragleave", function () {
        panelDragDepth = Math.max(0, panelDragDepth - 1);
        if (panelDragDepth === 0) panel.classList.remove("is-panel-dragover");
      });
      panel.addEventListener("drop", function (e) {
        panelDragDepth = 0;
        panel.classList.remove("is-panel-dragover");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          e.preventDefault();
          e.stopPropagation();
          void importBrowserFiles(e.dataTransfer.files);
        }
      });
      tabs.querySelectorAll(".agy-wp-tab").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-wp-tab") || "wallpaper";
          renderPanelBody();
        });
      });

      document.body.appendChild(panel);
      return panel;
    }

    function mountTopbarButton() {
      var toolbar = document.querySelector('[data-testid="pane-titlebar-toolbar"]');
      if (!toolbar) return;
      var existing = document.getElementById(BTN_WRAP_ID);
      if (existing) {
        if (toolbar.contains(existing)) return;
        existing.remove();
      }

      var wrap = document.createElement("div");
      wrap.id = BTN_WRAP_ID;
      wrap.setAttribute("data-ag-localization-skip", "true");

      var btn = document.createElement("button");
      btn.id = "agy-wallpaper-btn";
      btn.type = "button";
      btn.title = "自定义 UI 壁纸与主题";
      btn.setAttribute("data-ag-localization-skip", "true");
      btn.innerHTML =
        '<span style="display:inline-flex;align-items:center;opacity:0.9;">' + PALETTE_SVG + "</span>" +
        '<span id="agy-wallpaper-btn-label">' + activeDisplayName() + "</span>" +
        '<span style="font-size:9px;opacity:0.6;">▾</span>';

      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        setPanelOpen(!state.panelOpen);
      });

      wrap.appendChild(btn);
      toolbar.insertBefore(wrap, toolbar.firstChild);
    }

    var FOLDER_PICKER_ID = "agy-folder-picker";
    var FOLDER_COLORS = [
      { id: "auto",   name: "Apple 原生多彩", back: null, front1: null, front2: null, sq1: null, sq2: null, velvet1: null, velvet2: null, border: null },
      { id: "blue",   name: "晴空蓝",   back: "#0369a1", front1: "#bae6fd", front2: "#0ea5e9", sq1: "#38bdf8", sq2: "#0284c7", velvet1: "#123458", velvet2: "#08182c", border: "rgba(125, 211, 252, 0.50)" },
      { id: "violet", name: "极光紫",   back: "#6d28d9", front1: "#e9d5ff", front2: "#8b5cf6", sq1: "#a78bfa", sq2: "#6d28d9", velvet1: "#351a66", velvet2: "#180a33", border: "rgba(196, 181, 253, 0.50)" },
      { id: "rose",   name: "樱花粉",   back: "#be123c", front1: "#ffc2d4", front2: "#fb4b82", sq1: "#fb7185", sq2: "#e11d48", velvet1: "#541836", velvet2: "#240818", border: "rgba(253, 164, 175, 0.54)" },
      { id: "mint",   name: "翡翠青",   back: "#0f766e", front1: "#ccfbf1", front2: "#2dd4bf", sq1: "#34d399", sq2: "#059669", velvet1: "#103c38", velvet2: "#071d1b", border: "rgba(110, 231, 183, 0.48)" },
      { id: "amber",  name: "琥珀金",   back: "#b45309", front1: "#fef08a", front2: "#f59e0b", sq1: "#fbbf24", sq2: "#d97706", velvet1: "#4a280b", velvet2: "#221104", border: "rgba(253, 224, 71, 0.48)" },
      { id: "coral",  name: "珊瑚橙",   back: "#c2410c", front1: "#fed7aa", front2: "#f97316", sq1: "#fb923c", sq2: "#ea580c", velvet1: "#4d1d0c", velvet2: "#240c04", border: "rgba(253, 186, 116, 0.50)" },
      { id: "silver", name: "深空钛银", back: "#475569", front1: "#f8fafc", front2: "#94a3b8", sq1: "#94a3b8", sq2: "#475569", velvet1: "#2b3445", velvet2: "#141923", border: "rgba(226, 232, 240, 0.42)" }
    ];

    // 24 枚 Apple macOS Sequoia / iOS 18 原生风格圆角立体图标（每个图标自带 Apple 原生推荐色 + 纯白分层 SF Symbol）
    var FOLDER_ICON_DEFS = [
      { key: "",     label: "macOS 立体文件夹" },
      { key: "💖",   label: "郁金香",     defColor: "rose", render: function () {
        return (
          /* 花茎 + 舒展怀抱叶（柔透磨砂白，与花杯自然一体） */
          '<path d="M12 13.8V20.9" stroke="rgba(255,255,255,0.84)" stroke-width="1.95" stroke-linecap="round"/>' +
          '<path d="M11.8 21.0C7.9 20.3 5.1 17.9 4.8 14.7C4.75 14.15 5.4 13.9 5.85 14.3C7.7 15.9 9.8 17.8 11.9 20.0Z" fill="rgba(255,255,255,0.74)"/>' +
          '<path d="M12.2 21.0C16.1 20.3 18.9 17.9 19.2 14.7C19.25 14.15 18.6 13.9 18.15 14.3C16.3 15.9 14.2 17.8 12.1 20.0Z" fill="rgba(255,255,255,0.66)"/>' +
          /* 中央后层花瓣（半透磨砂层次） */
          '<path d="M12 2.4C14.3 4.0 15.6 6.5 15.2 9.7C14.8 12.0 13.5 13.5 12 13.5C10.5 13.5 9.2 12.0 8.8 9.7C8.4 6.5 9.7 4.0 12 2.4Z" fill="rgba(255,255,255,0.68)"/>' +
          /* 左侧圆润主花瓣（纯白高光） */
          '<path d="M6.6 3.9C6.0 3.8 5.45 4.3 5.25 5.1C4.65 7.6 5.0 10.6 6.7 12.5C8.15 14.0 10.3 14.6 12.5 14.5C12.8 11.8 11.5 8.3 8.4 4.85C7.8 4.2 7.15 3.95 6.6 3.9Z" fill="#ffffff"/>' +
          /* 右侧温柔交叠花瓣（柔亮分层，勾出立体花杯） */
          '<path d="M17.4 3.9C18.0 3.8 18.55 4.3 18.75 5.1C19.35 7.6 19.0 10.6 17.3 12.5C15.85 14.0 13.6 14.6 11.1 14.5C11.2 11.8 12.5 8.3 15.6 4.85C16.2 4.2 16.85 3.95 17.4 3.9Z" fill="rgba(255,255,255,0.92)"/>'
        );
      }},
      { key: "💻",   label: "Mac 终端",   defColor: "blue", render: function () {
        return (
          '<rect x="3.0" y="4.4" width="18.0" height="12.0" rx="2.3" fill="#ffffff"/>' +
          '<rect x="4.5" y="5.9" width="15.0" height="9.0" rx="1.1" fill="rgba(12,20,38,0.42)"/>' +
          '<path d="M9.6 8.7L7.6 10.4L9.6 12.1M14.4 8.7L16.4 10.4L14.4 12.1M12.7 8.2L11.3 12.6" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M1.8 17.8C1.8 17.36 2.16 17.0 2.6 17.0H21.4C21.84 17.0 22.2 17.36 22.2 17.8C22.2 18.75 21.35 19.5 20.3 19.5H3.7C2.65 19.5 1.8 18.75 1.8 17.8Z" fill="rgba(255,255,255,0.82)"/>'
        );
      }},
      { key: "📚",   label: "Apple 书卷", defColor: "coral", render: function () {
        return (
          '<path d="M3.0 6.3C3.0 5.2 3.9 4.4 5.0 4.5C7.6 4.7 10.2 5.5 12 7.0V20.2C10.2 18.9 7.6 18.2 5.0 18.0C3.9 17.9 3.0 17.1 3.0 16.0V6.3Z" fill="#ffffff"/>' +
          '<path d="M21.0 6.3C21.0 5.2 20.1 4.4 19.0 4.5C16.4 4.7 13.8 5.5 12 7.0V20.2C13.8 18.9 16.4 18.2 19.0 18.0C20.1 17.9 21.0 17.1 21.0 16.0V6.3Z" fill="rgba(255,255,255,0.76)"/>'
        );
      }},
      { key: "🔬",   label: "科学原子", defColor: "blue", render: function () {
        return (
          '<ellipse cx="12" cy="12" rx="9.4" ry="3.6" transform="rotate(32 12 12)" stroke="#ffffff" stroke-width="1.75"/>' +
          '<ellipse cx="12" cy="12" rx="9.4" ry="3.6" transform="rotate(-32 12 12)" stroke="rgba(255,255,255,0.82)" stroke-width="1.75"/>' +
          '<ellipse cx="12" cy="12" rx="9.4" ry="3.4" transform="rotate(90 12 12)" stroke="rgba(255,255,255,0.48)" stroke-width="1.45"/>' +
          '<circle cx="12" cy="12" r="2.6" fill="#ffffff"/>'
        );
      }},
      { key: "🌐",   label: "Safari 地球", defColor: "blue", render: function () {
        return (
          '<circle cx="12" cy="12" r="9.0" fill="rgba(255,255,255,0.22)" stroke="#ffffff" stroke-width="1.75"/>' +
          '<path d="M9.2 4.1C10.5 5.4 10.8 7.2 9.5 8.5C8.1 9.8 6.8 9.6 6.2 11.2C5.7 12.6 7.4 13.7 8.4 15.2C9.2 16.4 8.9 18.4 9.6 20.1C6.1 19.1 3.5 15.9 3.5 12C3.5 8.1 5.9 4.9 9.2 4.1Z" fill="#ffffff"/>' +
          '<path d="M15.4 4.3C17.8 5.6 19.8 8.2 20.2 11.4C18.7 11.8 17.5 11.1 16.5 12.2C15.5 13.3 16.9 15.1 15.8 16.8C15.1 17.9 13.9 17.8 13.4 16.6C12.9 15.3 13.6 13.6 12.9 12.3C12.2 11.1 13.2 9.4 14.6 8.8C15.8 8.3 15.9 6.1 15.4 4.3Z" fill="#ffffff"/>'
        );
      }},
      { key: "📐",   label: "Keynote 图形", defColor: "violet", render: function () {
        return (
          '<circle cx="9.4" cy="9.5" r="5.9" fill="rgba(255,255,255,0.66)"/>' +
          '<path d="M14.3 7.2L20.7 18.6C21.1 19.3 20.6 20.2 19.8 20.2H8.8C8.0 20.2 7.5 19.3 7.9 18.6L14.3 7.2Z" fill="#ffffff"/>'
        );
      }},
      { key: "⚡",   label: "快捷指令闪电", defColor: "amber", render: function () {
        return '<path d="M13.6 2.5C14.1 2.5 14.5 3.0 14.3 3.5L12.7 9.8H17.5C18.2 9.8 18.6 10.6 18.1 11.2L10.4 21.3C9.9 21.9 9.0 21.4 9.2 20.7L11.0 13.8H6.5C5.8 13.8 5.4 13.0 5.9 12.4L13.0 2.8C13.2 2.6 13.4 2.5 13.6 2.5Z" fill="#ffffff"/>';
      }},
      { key: "🎨",   label: "无边记画盘", defColor: "rose", render: function () {
        return (
          '<path d="M12 2.9C6.9 2.9 2.9 6.9 2.9 11.9C2.9 17.0 6.9 21.1 12.0 21.1C13.5 21.1 14.7 19.9 14.7 18.5C14.7 17.8 14.4 17.2 14.0 16.7C13.6 16.2 13.5 15.6 13.8 15.0C14.1 14.3 14.8 13.9 15.6 13.9H17.3C19.5 13.9 21.1 12.2 21.1 10.0C21.1 5.9 17.0 2.9 12 2.9Z" fill="#ffffff"/>' +
          '<circle cx="7.7" cy="10.5" r="1.45" fill="rgba(15,23,42,0.48)"/>' +
          '<circle cx="10.9" cy="7.3" r="1.4" fill="rgba(15,23,42,0.48)"/>' +
          '<circle cx="15.2" cy="7.9" r="1.4" fill="rgba(15,23,42,0.48)"/>' +
          '<circle cx="7.9" cy="14.8" r="1.35" fill="rgba(15,23,42,0.48)"/>'
        );
      }},
      { key: "🚀",   label: "星际火箭", defColor: "coral", render: function () {
        return (
          '<path d="M5.4 15.6C4.2 16.8 3.6 19.8 3.6 19.8C3.6 19.8 6.6 19.2 7.8 18.0C8.5 17.3 8.5 16.2 7.8 15.6C7.1 14.9 6.1 14.9 5.4 15.6Z" fill="rgba(255,255,255,0.72)"/>' +
          '<path d="M9.4 10.2L5.6 11.2C5.0 11.4 4.8 12.1 5.2 12.6L7.2 14.6L9.4 10.2Z" fill="rgba(255,255,255,0.76)"/>' +
          '<path d="M13.8 14.6L12.8 18.4C12.6 19.0 11.9 19.2 11.4 18.8L9.4 16.8L13.8 14.6Z" fill="rgba(255,255,255,0.76)"/>' +
          '<path d="M19.9 4.1C20.3 8.6 18.4 12.7 15.2 15.6L11.6 16.4L7.6 12.4L8.4 8.8C11.3 5.6 15.4 3.7 19.9 4.1Z" fill="#ffffff"/>' +
          '<circle cx="14.6" cy="9.4" r="1.8" fill="rgba(15,23,42,0.45)"/>'
        );
      }},
      { key: "🧠",   label: "Apple 芯片", defColor: "silver", render: function () {
        return (
          '<path d="M9 2.9V5.3M12 2.9V5.3M15 2.9V5.3M9 18.7V21.1M12 18.7V21.1M15 18.7V21.1M2.9 9H5.3M2.9 12H5.3M2.9 15H5.3M18.7 9H21.1M18.7 12H21.1M18.7 15H21.1" stroke="rgba(255,255,255,0.76)" stroke-width="1.7" stroke-linecap="round"/>' +
          '<rect x="5.3" y="5.3" width="13.4" height="13.4" rx="3.1" fill="#ffffff"/>' +
          '<rect x="8.5" y="8.5" width="7.0" height="7.0" rx="1.6" fill="rgba(15,23,42,0.52)"/>'
        );
      }},
      { key: "📝",   label: "Apple 备忘录", defColor: "amber", render: function () {
        return (
          '<rect x="4.5" y="3.3" width="15.0" height="17.4" rx="3.1" fill="#ffffff"/>' +
          '<path d="M7.6 9.8H16.4M7.6 13.2H16.4M7.6 16.6H13.0" stroke="rgba(15,23,42,0.42)" stroke-width="1.65" stroke-linecap="round"/>'
        );
      }},
      { key: "🎮",   label: "Arcade 手柄", defColor: "violet", render: function () {
        return (
          '<path d="M6.8 6.8H17.2C19.6 6.8 21.3 8.9 20.9 11.4L20.0 16.4C19.6 18.4 17.4 19.2 15.9 17.8L14.1 16.0H9.9L8.1 17.8C6.6 19.2 4.4 18.4 4.0 16.4L3.1 11.4C2.7 8.9 4.4 6.8 6.8 6.8Z" fill="#ffffff"/>' +
          '<path d="M7.2 11.4H10.2M8.7 9.9V12.9" stroke="rgba(15,23,42,0.55)" stroke-width="1.75" stroke-linecap="round"/>' +
          '<circle cx="15.2" cy="10.5" r="1.15" fill="rgba(15,23,42,0.55)"/>' +
          '<circle cx="17.3" cy="12.2" r="1.15" fill="rgba(15,23,42,0.55)"/>'
        );
      }},
      { key: "🎵",   label: "Apple 音乐", defColor: "rose", render: function () {
        return (
          '<path d="M9.6 17.2V6.6C9.6 5.9 10.1 5.3 10.8 5.2L18.4 3.7C19.3 3.5 20.1 4.2 20.1 5.1V15.3" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M9.8 8.6L20.0 6.6" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>' +
          '<ellipse cx="7.1" cy="17.6" rx="3.0" ry="2.3" transform="rotate(-18 7.1 17.6)" fill="#ffffff"/>' +
          '<ellipse cx="17.4" cy="15.7" rx="3.0" ry="2.3" transform="rotate(-18 17.4 15.7)" fill="#ffffff"/>'
        );
      }},
      { key: "❄️",   label: "天气雪花", defColor: "blue", render: function () {
        return (
          '<g stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M12 2.9V21.1M4.1 7.4L19.9 16.6M19.9 7.4L4.1 16.6"/>' +
          '<path d="M9.8 4.9L12 6.9L14.2 4.9M9.8 19.1L12 17.1L14.2 19.1"/>' +
          '<path d="M4.9 10.1L7.4 9.3L6.7 6.8M19.1 13.9L16.6 14.7L17.3 17.2"/>' +
          '<path d="M6.7 17.2L7.4 14.7L4.9 13.9M17.3 6.8L16.6 9.3L19.1 10.1"/>' +
          '</g>'
        );
      }},
      { key: "⭐",   label: "精选星标", defColor: "amber", render: function () {
        return '<path d="M11.1 3.4C11.5 2.6 12.5 2.6 12.9 3.4L15.1 8.0L20.1 8.7C21.0 8.8 21.3 9.9 20.7 10.5L17.1 14.0L17.9 19.0C18.1 19.9 17.1 20.5 16.4 20.1L12 17.8L7.6 20.1C6.9 20.5 5.9 19.9 6.1 19.0L6.9 14.0L3.3 10.5C2.7 9.9 3.0 8.8 3.9 8.7L8.9 8.0L11.1 3.4Z" fill="#ffffff"/>';
      }},
      { key: "🔥",   label: "健身火焰", defColor: "coral", render: function () {
        return (
          '<path d="M12.8 2.7C13.3 5.4 11.4 7.5 10.8 9.4C11.9 9.5 13.1 8.7 13.6 7.3C16.8 9.5 18.5 12.6 18.5 15.2C18.5 18.8 15.6 21.3 12.0 21.3C8.4 21.3 5.5 18.8 5.5 15.0C5.5 11.1 8.1 6.7 12.8 2.7Z" fill="#ffffff"/>' +
          '<path d="M12.2 11.6C13.8 13.1 14.6 14.7 14.6 16.3C14.6 18.0 13.5 19.3 12.0 19.3C10.5 19.3 9.4 18.0 9.4 16.3C9.4 14.8 10.4 13.2 12.2 11.6Z" fill="rgba(15,23,42,0.34)"/>'
        );
      }},
      { key: "🧪",   label: "实验烧瓶", defColor: "mint", render: function () {
        return (
          '<path d="M9.6 3.6H14.4M10.3 3.6V8.6L5.2 17.3C4.5 18.5 5.4 20.0 6.8 20.0H17.2C18.6 20.0 19.5 18.5 18.8 17.3L13.7 8.6V3.6" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M7.4 13.8H16.6L18.4 16.9C18.9 17.9 18.2 19.2 17.0 19.2H7.0C5.8 19.2 5.1 17.9 5.6 16.9L7.4 13.8Z" fill="rgba(255,255,255,0.88)"/>'
        );
      }},
      { key: "🛠️",  label: "系统工具", defColor: "silver", render: function () {
        return '<path d="M15.1 3.6C13.1 3.6 11.4 4.8 10.7 6.6C10.3 7.6 10.4 8.7 10.8 9.6L4.1 16.3C3.3 17.1 3.3 18.5 4.1 19.3L4.7 19.9C5.5 20.7 6.9 20.7 7.7 19.9L14.4 13.2C15.3 13.6 16.4 13.7 17.4 13.3C19.2 12.6 20.4 10.9 20.4 8.9C20.4 8.2 20.2 7.6 19.9 7.0L17.3 9.6L14.4 9.6L14.4 6.7L17.0 4.1C16.4 3.8 15.8 3.6 15.1 3.6Z" fill="#ffffff"/>';
      }},
      { key: "📦",   label: "Swift 立方体", defColor: "blue", render: function () {
        return (
          '<path d="M12 3.1L19.9 7.6L12 12.1L4.1 7.6L12 3.1Z" fill="#ffffff"/>' +
          '<path d="M4.1 7.6L12 12.1V20.9L4.1 16.4V7.6Z" fill="rgba(255,255,255,0.80)"/>' +
          '<path d="M19.9 7.6L12 12.1V20.9L19.9 16.4V7.6Z" fill="rgba(255,255,255,0.56)"/>'
        );
      }},
      { key: "🌸",   label: "春日樱花", defColor: "rose", render: function () {
        return (
          '<g fill="#ffffff">' +
          '<circle cx="12" cy="6.6" r="3.35"/>' +
          '<circle cx="17.1" cy="10.3" r="3.35"/>' +
          '<circle cx="15.2" cy="16.2" r="3.35"/>' +
          '<circle cx="8.8" cy="16.2" r="3.35"/>' +
          '<circle cx="6.9" cy="10.3" r="3.35"/>' +
          '</g>' +
          '<circle cx="12" cy="12" r="2.35" fill="#fde047"/>'
        );
      }},
      { key: "🐱",   label: "圆润萌猫", defColor: "amber", render: function () {
        return (
          '<path d="M5.0 10.8L6.0 4.4C6.1 3.8 6.8 3.6 7.3 4.0L10.3 6.8C11.4 6.6 12.6 6.6 13.7 6.8L16.7 4.0C17.2 3.6 17.9 3.8 18.0 4.4L19.0 10.8C19.8 12.3 19.7 14.6 18.5 16.6C17.0 18.9 14.6 20.0 12 20.0C9.4 20.0 7.0 18.9 5.5 16.6C4.3 14.6 4.2 12.3 5.0 10.8Z" fill="#ffffff"/>' +
          '<circle cx="9.2" cy="12.6" r="1.25" fill="rgba(15,23,42,0.62)"/>' +
          '<circle cx="14.8" cy="12.6" r="1.25" fill="rgba(15,23,42,0.62)"/>' +
          '<ellipse cx="12" cy="14.8" rx="1.05" ry="0.75" fill="rgba(15,23,42,0.52)"/>'
        );
      }},
      { key: "💎",   label: "璀璨钻石", defColor: "violet", render: function () {
        return (
          '<polygon points="6.6,4.5 17.4,4.5 21.1,9.5 2.9,9.5" fill="#ffffff"/>' +
          '<polygon points="2.9,9.5 8.8,9.5 12,20.1" fill="rgba(255,255,255,0.82)"/>' +
          '<polygon points="8.8,9.5 15.2,9.5 12,20.1" fill="rgba(255,255,255,0.94)"/>' +
          '<polygon points="15.2,9.5 21.1,9.5 12,20.1" fill="rgba(255,255,255,0.60)"/>'
        );
      }},
      { key: "✨",   label: "Apple 智能星芒", defColor: "aurora", render: function () {
        return (
          '<path d="M10.8 2.8C11.0 2.2 11.8 2.2 12.0 2.8L13.6 7.8L18.6 9.4C19.2 9.6 19.2 10.4 18.6 10.6L13.6 12.2L12.0 17.2C11.8 17.8 11.0 17.8 10.8 17.2L9.2 12.2L4.2 10.6C3.6 10.4 3.6 9.6 4.2 9.4L9.2 7.8L10.8 2.8Z" fill="#ffffff"/>' +
          '<path d="M18.2 14.2L19.0 16.6L21.4 17.4L19.0 18.2L18.2 20.6L17.4 18.2L15.0 17.4L17.4 16.6L18.2 14.2Z" fill="rgba(255,255,255,0.92)"/>' +
          '<circle cx="5.2" cy="17.8" r="1.15" fill="rgba(255,255,255,0.85)"/>'
        );
      }}
    ];
    var FOLDER_ICON_MAP = {};
    FOLDER_ICON_DEFS.forEach(function (d) { FOLDER_ICON_MAP[d.key] = d; });
    var folderObserver = null;
    var folderObservedRoot = null;
    var folderSyncScheduled = false;
    var activePickerProject = "";
    var folderGradUid = 0;

    function findFolderColorObj(id) {
      for (var i = 0; i < FOLDER_COLORS.length; i++) {
        if (FOLDER_COLORS[i].id === id) return FOLDER_COLORS[i];
      }
      return FOLDER_COLORS[1];
    }

    function resolveFolderPalette(colorId, defColorId) {
      if (colorId && colorId !== "auto") {
        return findFolderColorObj(colorId);
      }
      if (defColorId === "aurora") {
        return {
          id: "aurora",
          back: "#6d28d9",
          front1: "#fbcfe8",
          front2: "#a855f7",
          sqGrad: "linear-gradient(140deg, #38bdf8 0%, #8b5cf6 52%, #ec4899 100%)",
          velvet1: "#3b185f",
          velvet2: "#190a2e",
          border: "rgba(244, 114, 182, 0.52)"
        };
      }
      if (defColorId) {
        return findFolderColorObj(defColorId);
      }
      // 立体文件夹在 auto 下跟随当前壁纸主色（若原版模式则用经典苹果晴空蓝）
      var accent = (document.documentElement.style.getPropertyValue("--agy-wp-accent") || "").trim();
      if (accent && isActiveWallpaper()) {
        return {
          id: "auto",
          back: "color-mix(in srgb, " + accent + " 58%, #0b1220)",
          front1: "color-mix(in srgb, " + accent + " 46%, #ffffff)",
          front2: accent,
          sq1: "color-mix(in srgb, " + accent + " 32%, #ffffff)",
          sq2: "color-mix(in srgb, " + accent + " 82%, #0f172a)",
          velvet1: "color-mix(in srgb, " + accent + " 28%, #1a1e2e)",
          velvet2: "color-mix(in srgb, " + accent + " 14%, #0c0e18)",
          border: "color-mix(in srgb, " + accent + " 48%, rgba(255,255,255,0.18))"
        };
      }
      return FOLDER_COLORS[1]; // 默认苹果晴空蓝
    }

    function buildMacFolderSvg(pal, isOpen) {
      var uid = "agyf" + (++folderGradUid);
      if (isOpen) {
        return (
          '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="agy-folder-svg">' +
          "<defs>" +
          '<linearGradient id="' + uid + 'b" x1="2" y1="3.5" x2="21" y2="17" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0%" stop-color="' + pal.back + '"/>' +
          '<stop offset="100%" stop-color="' + pal.front2 + '"/>' +
          "</linearGradient>" +
          '<linearGradient id="' + uid + 'f" x1="3" y1="9" x2="21" y2="20.5" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0%" stop-color="' + pal.front1 + '"/>' +
          '<stop offset="52%" stop-color="' + pal.front2 + '"/>' +
          '<stop offset="100%" stop-color="' + pal.back + '"/>' +
          "</linearGradient>" +
          "</defs>" +
          '<path d="M2.6 6.4C2.6 5.18 3.58 4.2 4.8 4.2H9.05C9.68 4.2 10.27 4.48 10.67 4.96L11.65 6.12C11.95 6.48 12.4 6.68 12.87 6.68H19.2C20.42 6.68 21.4 7.66 21.4 8.88V17.4C21.4 18.62 20.42 19.6 19.2 19.6H4.8C3.58 19.6 2.6 18.62 2.6 17.4V6.4Z" fill="url(#' + uid + 'b)"/>' +
          '<rect x="5" y="7.9" width="14" height="3.2" rx="1.4" fill="rgba(255,255,255,0.88)"/>' +
          '<path d="M1.95 11.45C1.76 10.38 2.58 9.4 3.66 9.4H20.34C21.42 9.4 22.24 10.38 22.05 11.45L20.88 18.12C20.73 18.98 19.98 19.6 19.11 19.6H4.89C4.02 19.6 3.27 18.98 3.12 18.12L1.95 11.45Z" fill="url(#' + uid + 'f)"/>' +
          '<path d="M3.8 10.15H20.2" stroke="rgba(255,255,255,0.74)" stroke-width="0.95" stroke-linecap="round"/>' +
          '<path d="M4.8 19.1H19.2" stroke="rgba(0,0,0,0.28)" stroke-width="0.8" stroke-linecap="round"/>' +
          "</svg>"
        );
      }
      return (
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="agy-folder-svg">' +
        "<defs>" +
        '<linearGradient id="' + uid + 'b" x1="2" y1="3.5" x2="21" y2="15" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="' + pal.back + '"/>' +
        '<stop offset="100%" stop-color="' + pal.front2 + '"/>' +
        "</linearGradient>" +
        '<linearGradient id="' + uid + 'f" x1="3" y1="7.4" x2="21" y2="20.2" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="' + pal.front1 + '"/>' +
        '<stop offset="55%" stop-color="' + pal.front2 + '"/>' +
        '<stop offset="100%" stop-color="' + pal.back + '"/>' +
        "</linearGradient>" +
        "</defs>" +
        '<path d="M2.6 6.4C2.6 5.18 3.58 4.2 4.8 4.2H9.05C9.68 4.2 10.27 4.48 10.67 4.96L11.65 6.12C11.95 6.48 12.4 6.68 12.87 6.68H19.2C20.42 6.68 21.4 7.66 21.4 8.88V17.4C21.4 18.62 20.42 19.6 19.2 19.6H4.8C3.58 19.6 2.6 18.62 2.6 17.4V6.4Z" fill="url(#' + uid + 'b)"/>' +
        '<rect x="2.6" y="7.5" width="18.8" height="12.1" rx="2.7" fill="url(#' + uid + 'f)"/>' +
        '<path d="M4.6 8.25H19.4" stroke="rgba(255,255,255,0.74)" stroke-width="0.95" stroke-linecap="round"/>' +
        '<path d="M4.8 19.1H19.2" stroke="rgba(0,0,0,0.28)" stroke-width="0.8" stroke-linecap="round"/>' +
        "</svg>"
      );
    }

    function buildTulipSvg(pal) {
      var uid = "agyt" + (++folderGradUid);
      // 即使选了翡翠青（mint），花瓣也采用珍珠奶白微青渐变，与深翠绿叶片拉开层次，绝不变成同色绿菜芽
      var isMint = pal.id === "mint";
      var pMid = isMint ? "#ffffff" : pal.front1;
      var pRich = isMint ? "#99f6e4" : pal.front2;
      var pDeep = isMint ? "#14b8a6" : pal.back;
      return (
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="agy-folder-svg">' +
        "<defs>" +
        /* 翡翠嫩叶与花茎渐变 */
        '<linearGradient id="' + uid + 'lf" x1="5" y1="13.5" x2="18.5" y2="21.5" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="#bbf7d0"/>' +
        '<stop offset="48%" stop-color="#34d399"/>' +
        '<stop offset="100%" stop-color="#059669"/>' +
        "</linearGradient>" +
        /* 中央后层饱满花瓣（立体深色衬底） */
        '<linearGradient id="' + uid + 'pc" x1="12" y1="2.2" x2="12" y2="13.8" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="' + pMid + '"/>' +
        '<stop offset="52%" stop-color="' + pRich + '"/>' +
        '<stop offset="100%" stop-color="' + pDeep + '"/>' +
        "</linearGradient>" +
        /* 左侧圆润主花瓣（珠光奶白瓣尖 -> 柔粉花杯） */
        '<linearGradient id="' + uid + 'pl" x1="5.2" y1="3.4" x2="13.2" y2="14.6" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="#ffffff"/>' +
        '<stop offset="34%" stop-color="' + pMid + '"/>' +
        '<stop offset="88%" stop-color="' + pRich + '"/>' +
        '<stop offset="100%" stop-color="' + pDeep + '"/>' +
        "</linearGradient>" +
        /* 右侧环抱交叠花瓣（丝绒通透光泽） */
        '<linearGradient id="' + uid + 'pr" x1="18.8" y1="3.4" x2="10.4" y2="14.8" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="#ffffff"/>' +
        '<stop offset="30%" stop-color="' + pMid + '"/>' +
        '<stop offset="82%" stop-color="' + pRich + '"/>' +
        '<stop offset="100%" stop-color="' + pDeep + '"/>' +
        "</linearGradient>" +
        "</defs>" +
        /* 花茎 + 左右舒展怀抱叶 */
        '<path d="M12 13.8V21.2" stroke="url(#' + uid + 'lf)" stroke-width="2.0" stroke-linecap="round"/>' +
        '<path d="M11.8 21.3C7.8 20.6 4.9 18.1 4.6 14.7C4.55 14.1 5.25 13.85 5.7 14.25C7.6 15.9 9.7 17.9 11.9 20.2Z" fill="url(#' + uid + 'lf)"/>' +
        '<path d="M12.2 21.3C16.2 20.6 19.1 18.1 19.4 14.7C19.45 14.1 18.75 13.85 18.3 14.25C16.4 15.9 14.3 17.9 12.1 20.2Z" fill="url(#' + uid + 'lf)" fill-opacity="0.90"/>' +
        /* 中央后层饱满杏仁花瓣 */
        '<path d="M12 2.3C14.5 4.0 15.9 6.6 15.5 9.9C15.1 12.3 13.7 13.9 12 13.9C10.3 13.9 8.9 12.3 8.5 9.9C8.1 6.6 9.5 4.0 12 2.3Z" fill="url(#' + uid + 'pc)"/>' +
        /* 左侧圆润丰满花瓣（外弧饱满达 x=5.0，微外翻浪漫瓣尖） */
        '<path d="M6.5 3.7C5.9 3.6 5.35 4.1 5.15 4.9C4.5 7.5 4.85 10.7 6.6 12.7C8.1 14.3 10.3 14.9 12.7 14.8C13.0 12.0 11.7 8.3 8.4 4.7C7.8 4.0 7.1 3.75 6.5 3.7Z" fill="url(#' + uid + 'pl)"/>' +
        /* 右侧温柔交叠花瓣（自然裹出隐约心形花杯底弧 + 珠光描边） */
        '<path d="M17.5 3.7C18.1 3.6 18.65 4.1 18.85 4.9C19.5 7.5 19.15 10.7 17.4 12.7C15.9 14.3 13.6 14.9 10.9 14.8C11.0 12.0 12.3 8.3 15.6 4.7C16.2 4.0 16.9 3.75 17.5 3.7Z" fill="url(#' + uid + 'pr)" fill-opacity="0.96"/>' +
        '<path d="M16.9 4.2C14.3 7.0 12.4 10.3 11.3 14.3" stroke="rgba(255,255,255,0.58)" stroke-width="0.75" stroke-linecap="round"/>' +
        "</svg>"
      );
    }

    function buildVectorGlyphHtml(iconKey, colorId, isOpen) {
      var def = FOLDER_ICON_MAP[iconKey];
      if (!iconKey || !def || !def.render) {
        var fPal = resolveFolderPalette(colorId || "auto", null);
        return buildMacFolderSvg(fPal, isOpen);
      }
      var pal = resolveFolderPalette(colorId || "auto", def.defColor || "blue");
      // Apple macOS Sequoia / iOS 原生高饱和流光圆角矩形 + 纯白分层 SF Symbol
      var sqGrad = pal.sqGrad || ("linear-gradient(180deg, " + (pal.sq1 || pal.front1) + " 0%, " + (pal.sq2 || pal.front2) + " 100%)");
      var svgStr = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="agy-folder-svg">' + def.render() + "</svg>";
      var sqStyle = "background:" + sqGrad + ";border:1px solid rgba(255,255,255,0.22);";
      var extraCls = iconKey === "💖" ? " is-tulip-badge" : "";
      return '<span class="agy-folder-glyph-badge' + extraCls + '" style="' + sqStyle + '">' + svgStr + "</span>";
    }

    function closeFolderPicker() {
      var picker = document.getElementById(FOLDER_PICKER_ID);
      if (picker) picker.classList.remove("is-open");
      activePickerProject = "";
    }

    function setProjectFolderCustom(projectName, patch) {
      if (!projectName) return;
      if (!state.config.folderIcons || typeof state.config.folderIcons !== "object") {
        state.config.folderIcons = {};
      }
      if (!patch) {
        delete state.config.folderIcons[projectName];
      } else {
        var cur = state.config.folderIcons[projectName] || { color: "auto", emoji: "" };
        state.config.folderIcons[projectName] = Object.assign({}, cur, patch);
      }
      syncProjectFolderIcons();
      scheduleSaveConfig();
    }

    function openFolderPicker(projectName, anchorEl) {
      var picker = document.getElementById(FOLDER_PICKER_ID);
      if (!picker) {
        picker = document.createElement("div");
        picker.id = FOLDER_PICKER_ID;
        picker.setAttribute("data-ag-localization-skip", "true");
        picker.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
        picker.addEventListener("click", function (e) { e.stopPropagation(); });
        document.body.appendChild(picker);
      }
      activePickerProject = projectName;
      var cur = (state.config.folderIcons && state.config.folderIcons[projectName]) || { color: "auto", emoji: "" };

      picker.innerHTML = "";
      var head = document.createElement("div");
      head.className = "agy-fp-head";
      var title = document.createElement("div");
      title.className = "agy-fp-title";
      title.textContent = "项目图标 · " + projectName;
      var resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "agy-fp-reset";
      resetBtn.textContent = "恢复默认";
      resetBtn.addEventListener("click", function () {
        setProjectFolderCustom(projectName, null);
        closeFolderPicker();
      });
      head.appendChild(title);
      head.appendChild(resetBtn);
      picker.appendChild(head);

      var colorLbl = document.createElement("div");
      colorLbl.className = "agy-fp-label";
      colorLbl.textContent = "流光配色";
      picker.appendChild(colorLbl);

      var colorRow = document.createElement("div");
      colorRow.className = "agy-fp-colors";
      var emojiGrid = document.createElement("div");
      emojiGrid.className = "agy-fp-emojis";

      function refreshPickerIcons(selColorId, selIconKey) {
        var cells = emojiGrid.querySelectorAll(".agy-fp-emoji");
        for (var ci = 0; ci < cells.length; ci++) {
          var key = cells[ci].getAttribute("data-icon-key") || "";
          cells[ci].classList.toggle("is-selected", (selIconKey || "") === key);
          cells[ci].innerHTML = buildVectorGlyphHtml(key, selColorId || "auto", false);
        }
      }

      FOLDER_COLORS.forEach(function (fc) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.className = "agy-fp-color" + ((cur.color || "auto") === fc.id ? " is-selected" : "");
        dot.title = fc.name;
        if (fc.id === "auto") {
          dot.style.background = "conic-gradient(from 0deg, #38bdf8, #a78bfa, #f472b6, #fbbf24, #38bdf8)";
        } else {
          dot.style.background = "linear-gradient(135deg, " + fc.front1 + ", " + fc.front2 + ")";
        }
        dot.addEventListener("click", function () {
          cur = Object.assign({}, cur, { color: fc.id });
          setProjectFolderCustom(projectName, { color: fc.id });
          var dots = colorRow.querySelectorAll(".agy-fp-color");
          for (var di = 0; di < dots.length; di++) dots[di].classList.remove("is-selected");
          dot.classList.add("is-selected");
          refreshPickerIcons(cur.color, cur.emoji);
        });
        colorRow.appendChild(dot);
      });
      picker.appendChild(colorRow);

      var emojiLbl = document.createElement("div");
      emojiLbl.className = "agy-fp-label";
      emojiLbl.textContent = "Apple 原生风格图标（含粉樱郁金香）";
      picker.appendChild(emojiLbl);

      FOLDER_ICON_DEFS.forEach(function (def) {
        var cell = document.createElement("button");
        cell.type = "button";
        cell.className = "agy-fp-emoji" + ((cur.emoji || "") === def.key ? " is-selected" : "");
        cell.setAttribute("data-icon-key", def.key);
        cell.title = def.label;
        cell.innerHTML = buildVectorGlyphHtml(def.key, cur.color || "auto", false);
        cell.addEventListener("click", function () {
          cur = Object.assign({}, cur, { emoji: def.key });
          setProjectFolderCustom(projectName, { emoji: def.key });
          var cells = emojiGrid.querySelectorAll(".agy-fp-emoji");
          for (var ci = 0; ci < cells.length; ci++) cells[ci].classList.remove("is-selected");
          cell.classList.add("is-selected");
        });
        emojiGrid.appendChild(cell);
      });
      picker.appendChild(emojiGrid);

      var tip = document.createElement("div");
      tip.className = "agy-fp-tip";
      tip.textContent = "右键任意项目图标即可随时换色换图标";
      picker.appendChild(tip);

      var rect = anchorEl.getBoundingClientRect();
      var left = Math.min(window.innerWidth - 290, Math.max(12, rect.right + 10));
      var top = Math.min(window.innerHeight - 335, Math.max(12, rect.top - 12));
      picker.style.left = left + "px";
      picker.style.top = top + "px";
      picker.classList.add("is-open");
    }

    function syncProjectFolderIcons() {
      if (destroyed) return;
      var headers = document.querySelectorAll('[data-testid="project-header"]');
      if (!headers || !headers.length) return;
      var themeAccent = (document.documentElement.style.getPropertyValue("--agy-wp-accent") || "").trim();

      for (var i = 0; i < headers.length; i++) {
        var h = headers[i];
        var rawName = (h.getAttribute("data-project-label") || "").trim();
        var existingIcon = h.querySelector(".agy-folder-icon");
        if (!rawName) {
          var clonedText = (h.textContent || "").trim();
          if (existingIcon) {
            var iconTxt = (existingIcon.textContent || "").trim();
            if (iconTxt && clonedText.indexOf(iconTxt) === 0) {
              clonedText = clonedText.slice(iconTxt.length).trim();
            }
          }
          rawName = clonedText || ("Project-" + i);
        }

        var nativeSvg = h.querySelector("svg:not(.agy-folder-svg)");
        if (!nativeSvg || !nativeSvg.parentElement) continue;
        var host = nativeSvg.parentElement;

        if (nativeSvg.style.display !== "none") {
          nativeSvg.style.display = "none";
          nativeSvg.setAttribute("data-agy-hidden-folder-svg", "true");
        }

        var isOpen =
          h.getAttribute("aria-expanded") === "true" ||
          Boolean(h.querySelector('[aria-expanded="true"]'));
        var custom = (state.config.folderIcons && state.config.folderIcons[rawName]) || { color: "auto", emoji: "" };
        var key = "v5|" + rawName + "|" + (isOpen ? "1" : "0") + "|" + (custom.color || "auto") + "|" + (custom.emoji || "") + "|" + themeAccent + "|" + (isActiveWallpaper() ? "1" : "0");

        if (!existingIcon || existingIcon.parentElement !== host) {
          if (existingIcon && existingIcon.parentElement) existingIcon.parentElement.removeChild(existingIcon);
          existingIcon = document.createElement("span");
          existingIcon.className = "agy-folder-icon";
          existingIcon.setAttribute("data-ag-localization-skip", "true");
          existingIcon.title = "右键自定义项目图标与配色";
          (function (elRef) {
            elRef.addEventListener("contextmenu", function (e) {
              e.preventDefault();
              e.stopPropagation();
              var pName = elRef.getAttribute("data-agy-project-name") || "";
              if (pName) openFolderPicker(pName, elRef);
            });
            elRef.addEventListener("click", function (e) {
              if (e.shiftKey || e.altKey) {
                e.preventDefault();
                e.stopPropagation();
                var pName = elRef.getAttribute("data-agy-project-name") || "";
                if (pName) openFolderPicker(pName, elRef);
              }
            });
          })(existingIcon);
          host.insertBefore(existingIcon, nativeSvg);
        }

        existingIcon.setAttribute("data-agy-project-name", rawName);
        if (existingIcon.getAttribute("data-agy-folder-key") === key) continue;
        existingIcon.setAttribute("data-agy-folder-key", key);

        existingIcon.innerHTML = buildVectorGlyphHtml(custom.emoji || "", custom.color || "auto", isOpen);
      }
    }

    function scheduleFolderSync() {
      if (destroyed || folderSyncScheduled) return;
      folderSyncScheduled = true;
      window.requestAnimationFrame(function () {
        folderSyncScheduled = false;
        syncProjectFolderIcons();
      });
    }

    function attachFolderObserver() {
      if (destroyed || typeof MutationObserver !== "function") return;
      var root =
        document.querySelector('[data-testid="conversation-list-sidebar"]') ||
        document.querySelector('[role="navigation"].bg-sidebar');
      if (!root || root === folderObservedRoot) return;
      if (folderObserver) {
        try { folderObserver.disconnect(); } catch (_) {}
      }
      folderObservedRoot = root;
      folderObserver = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var t = muts[i].target;
          if (t && t.closest && t.closest(".agy-folder-icon")) continue;
          scheduleFolderSync();
          return;
        }
      });
      folderObserver.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
    }

    /* ── 侧边栏项目丝滑拖拽引擎（Windows 11 开始菜单级：1:1 零延迟自由 2D 浮卡 + 原生让位 Fluent 补间 + 松手精准滑入归位） ── */
    var DRAG_GHOST_ID = "agy-drag-ghost";
    var smoothDrag = {
      active: false,
      draggedDropId: "",
      ghost: null,
      landingRow: null,
      settleTimer: null,
      clearDraggingAttrTimer: null,
      grabOffsetX: 0,
      grabOffsetY: 0,
      baseLeft: 0,
      baseTop: 0,
      pendingPointer: null
    };

    function createDragGhost(headerEl, rect, x, y) {
      var old = document.getElementById(DRAG_GHOST_ID);
      if (old && old.parentNode) old.parentNode.removeChild(old);

      var ghost = headerEl.cloneNode(true);
      ghost.id = DRAG_GHOST_ID;
      ghost.removeAttribute("data-testid");
      ghost.setAttribute("data-ag-localization-skip", "true");
      ghost.style.width = rect.width.toFixed(1) + "px";
      ghost.style.height = rect.height.toFixed(1) + "px";
      ghost.style.boxSizing = "border-box";
      ghost.style.transform =
        "translate3d(" + x.toFixed(2) + "px, " + y.toFixed(2) + "px, 0) scale(1.04)";
      document.body.appendChild(ghost);
      return ghost;
    }

    function cleanupSmoothDragImmediate() {
      if (smoothDrag.settleTimer) {
        clearTimeout(smoothDrag.settleTimer);
        smoothDrag.settleTimer = null;
      }
      if (smoothDrag.clearDraggingAttrTimer) {
        clearTimeout(smoothDrag.clearDraggingAttrTimer);
        smoothDrag.clearDraggingAttrTimer = null;
      }
      if (smoothDrag.ghost && smoothDrag.ghost.parentNode) {
        smoothDrag.ghost.parentNode.removeChild(smoothDrag.ghost);
      }
      smoothDrag.ghost = null;
      if (smoothDrag.landingRow) {
        smoothDrag.landingRow.classList.remove("agy-drag-landing-hidden");
        smoothDrag.landingRow = null;
      }
      smoothDrag.active = false;
      smoothDrag.draggedDropId = "";
      document.documentElement.removeAttribute("data-agy-sidebar-dragging");
    }

    function startSmoothDragSession(pending, clientX, clientY) {
      cleanupSmoothDragImmediate();
      var headerRect = pending.headerEl.getBoundingClientRect();
      smoothDrag.active = true;
      smoothDrag.draggedDropId = pending.dropId;
      smoothDrag.baseLeft = headerRect.left;
      smoothDrag.baseTop = headerRect.top;
      smoothDrag.grabOffsetX = Math.max(0, Math.min(headerRect.width, pending.startX - headerRect.left));
      smoothDrag.grabOffsetY = Math.max(0, Math.min(headerRect.height, pending.startY - headerRect.top));

      document.documentElement.setAttribute("data-agy-sidebar-dragging", "true");

      var x = clientX - smoothDrag.grabOffsetX;
      var y = clientY - smoothDrag.grabOffsetY;
      smoothDrag.ghost = createDragGhost(pending.headerEl, headerRect, x, y);
    }

    function updateSmoothDragPointer(clientX, clientY) {
      if (!smoothDrag.active || !smoothDrag.ghost) return;
      // 1:1 零延迟 GPU 自由 2D 跟随（与 Win11 开始菜单一致，横纵任意拖动都不卡不飘）
      var x = clientX - smoothDrag.grabOffsetX;
      var y = clientY - smoothDrag.grabOffsetY;
      smoothDrag.ghost.style.transform =
        "translate3d(" + x.toFixed(2) + "px, " + y.toFixed(2) + "px, 0) scale(1.04)";
    }

    function finishSmoothDragWithSettle() {
      if (!smoothDrag.active) return;
      var ghost = smoothDrag.ghost;
      var dropId = smoothDrag.draggedDropId;
      var fallbackLeft = smoothDrag.baseLeft;
      var fallbackTop = smoothDrag.baseTop;

      smoothDrag.active = false;
      smoothDrag.ghost = null;
      smoothDrag.draggedDropId = "";

      if (smoothDrag.clearDraggingAttrTimer) clearTimeout(smoothDrag.clearDraggingAttrTimer);
      smoothDrag.clearDraggingAttrTimer = setTimeout(function () {
        smoothDrag.clearDraggingAttrTimer = null;
        if (!smoothDrag.active) {
          document.documentElement.removeAttribute("data-agy-sidebar-dragging");
        }
      }, 320);

      if (!ghost) return;

      // 等待 1 帧让 React 提交落位后的真实行，先藏住真实行避免闪现，让浮卡精准滑入槽位后再无缝交接
      window.requestAnimationFrame(function () {
        var finalLeft = fallbackLeft;
        var finalTop = fallbackTop;
        var liveRow = dropId ? document.querySelector('[data-sidebar-section-drop-id="' + dropId + '"]') : null;
        var liveHeader = liveRow ? liveRow.querySelector('[data-testid="project-header"]') : null;
        if (liveHeader) {
          var lr = liveHeader.getBoundingClientRect();
          if (lr.height > 0) {
            finalLeft = lr.left;
            finalTop = lr.top;
          }
          if (liveRow) {
            liveRow.classList.add("agy-drag-landing-hidden");
            smoothDrag.landingRow = liveRow;
          }
        }

        ghost.classList.add("is-settling");
        void ghost.offsetWidth;
        ghost.style.transform =
          "translate3d(" + finalLeft.toFixed(2) + "px, " + finalTop.toFixed(2) + "px, 0) scale(1)";

        smoothDrag.settleTimer = setTimeout(function () {
          smoothDrag.settleTimer = null;
          if (smoothDrag.landingRow) {
            smoothDrag.landingRow.classList.remove("agy-drag-landing-hidden");
            smoothDrag.landingRow = null;
          }
          if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
        }, 235);
      });
    }

    function onSidebarPointerDown(e) {
      if (destroyed || e.button !== 0) return;
      var header = e.target && e.target.closest ? e.target.closest('[data-testid="project-header"]') : null;
      if (!header) return;
      if (e.target.closest && (e.target.closest(".agy-folder-icon") || e.target.closest('[data-testid="project-header-actions"]'))) {
        return;
      }
      var row = header.closest('[data-sidebar-section-drop-id]');
      var dropId = row ? (row.getAttribute("data-sidebar-section-drop-id") || "") : "";
      if (!dropId) return;
      smoothDrag.pendingPointer = {
        headerEl: header,
        dropId: dropId,
        startX: e.clientX,
        startY: e.clientY
      };
    }

    function onSidebarPointerMove(e) {
      if (destroyed) return;
      if (smoothDrag.active) {
        updateSmoothDragPointer(e.clientX, e.clientY);
        return;
      }
      var pending = smoothDrag.pendingPointer;
      if (!pending) return;
      var dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
      if (dist < 4) return;

      smoothDrag.pendingPointer = null;
      startSmoothDragSession(pending, e.clientX, e.clientY);
    }

    function onSidebarPointerUp() {
      smoothDrag.pendingPointer = null;
      if (smoothDrag.active) {
        finishSmoothDragWithSettle();
      }
    }

    function attachSmoothSidebarDrag() {
      document.addEventListener("pointerdown", onSidebarPointerDown, true);
      window.addEventListener("pointermove", onSidebarPointerMove, true);
      window.addEventListener("pointerup", onSidebarPointerUp, true);
      window.addEventListener("pointercancel", onSidebarPointerUp, true);
    }

    function detachSmoothSidebarDrag() {
      document.removeEventListener("pointerdown", onSidebarPointerDown, true);
      window.removeEventListener("pointermove", onSidebarPointerMove, true);
      window.removeEventListener("pointerup", onSidebarPointerUp, true);
      window.removeEventListener("pointercancel", onSidebarPointerUp, true);
      smoothDrag.pendingPointer = null;
      cleanupSmoothDragImmediate();
    }

    /* ── 侧边栏 / 壁纸工坊 / 设置面板 120fps 纯无边框柔光光晕引擎（零矩形框、零布局/零重绘纯 GPU 合成） ── */
    var SIDEBAR_GLOW_ID = "agy-sidebar-ambient-glow";
    var SIDEBAR_PILL_ID = "agy-sidebar-hover-pill";
    var GLOW_HOST_SEL = '[role="navigation"].bg-sidebar, #' + PANEL_ID + ', [role="dialog"], [role="menu"], [role="listbox"]:not(#typeahead-menu), .surface-popover, [data-base-ui-portal] .bg-popover';

    var glowInstances = [];

    function createAmbientGlowController(hostEl) {
      var clip = hostEl.querySelector(":scope > .agy-glow-clip");
      if (!clip) {
        clip = document.createElement("div");
        clip.className = "agy-glow-clip";
        clip.setAttribute("aria-hidden", "true");
        hostEl.insertBefore(clip, hostEl.firstChild);
      }
      var orb = clip.querySelector(":scope > .agy-ambient-glow-orb");
      if (!orb) {
        orb = document.createElement("div");
        orb.className = "agy-ambient-glow-orb";
        orb.setAttribute("aria-hidden", "true");
        clip.appendChild(orb);
      }
      hostEl.classList.add("agy-glow-host");
      if (window.getComputedStyle(hostEl).position === "static") {
        hostEl.style.position = "relative";
      }

      var ctrl = {
        host: hostEl,
        clip: clip,
        orb: orb,
        rect: null,
        inside: false,
        mouseX: 0,
        mouseY: 0,
        glowX: 0,
        glowY: 0,
        rafId: null,
        lastTs: 0,
        onEnter: null,
        onMove: null,
        onLeave: null
      };

      function tick(now) {
        ctrl.rafId = null;
        if (destroyed || !ctrl.inside || !ctrl.orb.isConnected) return;
        if (smoothDrag.active && hostEl.matches('[role="navigation"].bg-sidebar')) return;

        var dt = ctrl.lastTs ? Math.min(0.032, Math.max(0.001, (now - ctrl.lastTs) / 1000)) : 0.016;
        ctrl.lastTs = now;

        var lerp = 1 - Math.exp(-34 * dt);
        ctrl.glowX += (ctrl.mouseX - ctrl.glowX) * lerp;
        ctrl.glowY += (ctrl.mouseY - ctrl.glowY) * lerp;
        ctrl.orb.style.transform =
          "translate3d(" + (ctrl.glowX - 130).toFixed(2) + "px, " + (ctrl.glowY - 130).toFixed(2) + "px, 0)";

        if (Math.abs(ctrl.mouseX - ctrl.glowX) > 0.15 || Math.abs(ctrl.mouseY - ctrl.glowY) > 0.15) {
          ctrl.rafId = window.requestAnimationFrame(tick);
        } else {
          ctrl.lastTs = 0;
        }
      }

      function kick() {
        if (ctrl.rafId === null) {
          ctrl.lastTs = 0;
          ctrl.rafId = window.requestAnimationFrame(tick);
        }
      }

      ctrl.onEnter = function (e) {
        if (destroyed || (state.config.sidebarGlowStyle || "off") === "off") return;
        ctrl.rect = hostEl.getBoundingClientRect();
        ctrl.inside = true;
        ctrl.mouseX = e.clientX - ctrl.rect.left;
        ctrl.mouseY = e.clientY - ctrl.rect.top;
        ctrl.glowX = ctrl.mouseX;
        ctrl.glowY = ctrl.mouseY;
        ctrl.orb.style.transform =
          "translate3d(" + (ctrl.glowX - 130).toFixed(2) + "px, " + (ctrl.glowY - 130).toFixed(2) + "px, 0)";
        ctrl.orb.classList.add("is-on");
      };

      ctrl.onMove = function (e) {
        if (destroyed || (state.config.sidebarGlowStyle || "off") === "off") return;
        if (smoothDrag.active && hostEl.matches('[role="navigation"].bg-sidebar')) return;
        if (!ctrl.rect || ctrl.rect.width === 0) ctrl.rect = hostEl.getBoundingClientRect();
        if (!ctrl.inside) {
          ctrl.inside = true;
          ctrl.glowX = e.clientX - ctrl.rect.left;
          ctrl.glowY = e.clientY - ctrl.rect.top;
        }
        ctrl.mouseX = e.clientX - ctrl.rect.left;
        ctrl.mouseY = e.clientY - ctrl.rect.top;
        ctrl.orb.classList.add("is-on");
        kick();
      };

      ctrl.onLeave = function () {
        ctrl.inside = false;
        ctrl.rect = null;
        ctrl.lastTs = 0;
        if (ctrl.rafId !== null) {
          window.cancelAnimationFrame(ctrl.rafId);
          ctrl.rafId = null;
        }
        ctrl.orb.classList.remove("is-on");
      };

      hostEl.addEventListener("pointerenter", ctrl.onEnter, { passive: true });
      hostEl.addEventListener("pointermove", ctrl.onMove, { passive: true });
      hostEl.addEventListener("pointerleave", ctrl.onLeave, { passive: true });
      return ctrl;
    }

    function destroyGlowController(ctrl) {
      if (!ctrl) return;
      if (ctrl.rafId !== null) {
        window.cancelAnimationFrame(ctrl.rafId);
        ctrl.rafId = null;
      }
      if (ctrl.host) {
        ctrl.host.removeEventListener("pointerenter", ctrl.onEnter);
        ctrl.host.removeEventListener("pointermove", ctrl.onMove);
        ctrl.host.removeEventListener("pointerleave", ctrl.onLeave);
        ctrl.host.classList.remove("agy-glow-host");
      }
      if (ctrl.clip && ctrl.clip.parentNode) {
        ctrl.clip.parentNode.removeChild(ctrl.clip);
      } else if (ctrl.orb && ctrl.orb.parentNode) {
        ctrl.orb.parentNode.removeChild(ctrl.orb);
      }
    }

    function ensureGlowHostAttached(hostEl) {
      if (destroyed || !hostEl || !hostEl.isConnected) return;
      for (var i = 0; i < glowInstances.length; i++) {
        if (glowInstances[i].host === hostEl) return;
      }
      glowInstances.push(createAmbientGlowController(hostEl));
    }

    function onDocGlowProbe(e) {
      if (destroyed || !e || !e.target || !e.target.closest) return;
      var host = e.target.closest(GLOW_HOST_SEL);
      if (host) ensureGlowHostAttached(host);
    }

    var glowDocProbeBound = false;

    function ensureSidebarSpotlightDom() {
      if (destroyed) return;
      if (!glowDocProbeBound) {
        glowDocProbeBound = true;
        document.addEventListener("pointermove", onDocGlowProbe, { passive: true, capture: true });
      }

      // 清理旧遗留元素与已卸载的弹窗实例
      [SIDEBAR_GLOW_ID, SIDEBAR_PILL_ID].forEach(function (id) {
        var old = document.getElementById(id);
        if (old && old.parentNode) old.parentNode.removeChild(old);
      });
      for (var i = glowInstances.length - 1; i >= 0; i--) {
        if (!glowInstances[i].host || !glowInstances[i].host.isConnected) {
          destroyGlowController(glowInstances[i]);
          glowInstances.splice(i, 1);
        }
      }

      var hosts = document.querySelectorAll(GLOW_HOST_SEL);
      for (var j = 0; j < hosts.length; j++) {
        ensureGlowHostAttached(hosts[j]);
      }
    }

    function detachSidebarSpotlight() {
      if (glowDocProbeBound) {
        glowDocProbeBound = false;
        document.removeEventListener("pointermove", onDocGlowProbe, true);
      }
      for (var i = 0; i < glowInstances.length; i++) {
        destroyGlowController(glowInstances[i]);
      }
      glowInstances = [];
      document.querySelectorAll(".agy-glow-clip, .agy-ambient-glow-orb").forEach(function (el) {
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      [SIDEBAR_GLOW_ID, SIDEBAR_PILL_ID].forEach(function (id) {
        var el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    }

    function onDocClick(e) {
      setTimeout(mountSliderInlineDots, 80);
      var fPicker = document.getElementById(FOLDER_PICKER_ID);
      if (fPicker && fPicker.classList.contains("is-open") && !fPicker.contains(e.target)) {
        closeFolderPicker();
      }
      if (!state.panelOpen) return;
      var panel = document.getElementById(PANEL_ID);
      var wrap = document.getElementById(BTN_WRAP_ID);
      if (panel && panel.contains(e.target)) return;
      if (wrap && wrap.contains(e.target)) return;
      setPanelOpen(false);
    }

    function onDocKeyDown(e) {
      if (!e) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "x" || e.key === "X")) {
        e.preventDefault();
        setZenMode(!state.zenMode);
        return;
      }
      if (e.key === "Escape") {
        closeFolderPicker();
        if (state.panelOpen) setPanelOpen(false);
      }
    }

    function onWinResize() {
      for (var gi = 0; gi < glowInstances.length; gi++) {
        if (glowInstances[gi]) glowInstances[gi].rect = null;
      }
      if (state.panelOpen) positionPanel();
      if (isActiveWallpaper()) {
        syncPanelPlatesGeometry();
        if (resizeBakeTimer) clearTimeout(resizeBakeTimer);
        resizeBakeTimer = setTimeout(function () {
          resizeBakeTimer = null;
          syncPanelPlatesGeometry();
          bakeWallpaperCanvasNow(false);
        }, 140);
      }
    }

    function formatExactResetTime(days, hours, mins, secs) {
      var deltaMs = (((days * 24 + hours) * 60 + mins) * 60 + secs) * 1000;
      if (!Number.isFinite(deltaMs) || deltaMs <= 0) return "";
      var now = new Date();
      var target = new Date(now.getTime() + deltaMs);
      var hh = String(target.getHours()).padStart(2, "0");
      var mm = String(target.getMinutes()).padStart(2, "0");
      var hm = hh + ":" + mm;

      var nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      var tgtDay = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
      var diffDays = Math.round((tgtDay - nowDay) / 86400000);
      if (diffDays === 0) return "今天 " + hm;
      if (diffDays === 1) return "明天 " + hm;
      var weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
      var mon = target.getMonth() + 1;
      var day = target.getDate();
      var wd = weekdays[target.getDay()];
      return mon + "月" + day + "日 " + wd + " " + hm;
    }

    function setDirectTextPreserveNode(el, nextText) {
      if (!el) return;
      var firstSet = false;
      for (var c = 0; c < el.childNodes.length; c++) {
        if (el.childNodes[c].nodeType === 3) {
          if (!firstSet) {
            if (el.childNodes[c].nodeValue !== nextText) el.childNodes[c].nodeValue = nextText;
            firstSet = true;
          } else if (el.childNodes[c].nodeValue !== "") {
            el.childNodes[c].nodeValue = "";
          }
        }
      }
    }

    function formatChineseCountdown(d, h, mi, s) {
      var parts = [];
      if (d > 0) parts.push(d + "天");
      if (h > 0) parts.push(h + "小时");
      if (mi > 0 && d === 0) parts.push(mi + "分");
      if (!parts.length && s > 0) parts.push(s + "秒");
      return parts.length ? parts.join("") + "后重置" : "";
    }

    /* ── 额度弹窗底部「累计消耗」卡：本地全部对话 Token 汇总（主进程只读统计，渲染端仅展示） ── */
    var tokenStatsState = { data: null, at: 0, loading: false };

    function fmtTokenCN(n) {
      n = Number(n) || 0;
      if (n >= 1e8) return (n / 1e8).toFixed(n >= 1e9 ? 1 : 2) + " \u4ebf";
      if (n >= 1e4) return (n >= 1e6 ? Math.round(n / 1e4).toLocaleString("en-US") : (n / 1e4).toFixed(1)) + " \u4e07";
      return String(Math.round(n));
    }

    function tokenCardEl(tag, cls, text) {
      var el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text != null) el.textContent = text;
      return el;
    }

    function renderTokenTotalCard(card) {
      var d = tokenStatsState.data;
      while (card.firstChild) card.removeChild(card.firstChild);
      var head = tokenCardEl("div", "agy-tok-head");
      head.appendChild(tokenCardEl("span", "agy-tok-title", "\u7d2f\u8ba1\u6d88\u8017 \u00b7 \u672c\u5730\u5168\u90e8\u5bf9\u8bdd"));
      var refresh = tokenCardEl("button", "agy-tok-refresh", tokenStatsState.loading ? "\u7edf\u8ba1\u4e2d\u2026" : "\u21bb \u5237\u65b0");
      refresh.type = "button";
      refresh.addEventListener("click", function (ev) {
        ev.stopPropagation();
        loadTokenStats(true);
      });
      head.appendChild(refresh);
      card.appendChild(head);
      if (!d || !d.ok) {
        card.appendChild(tokenCardEl("div", "agy-tok-empty", d && d.error ? "\u7edf\u8ba1\u5931\u8d25\uff1a" + d.error : "\u6b63\u5728\u8bfb\u53d6\u672c\u5730\u5bf9\u8bdd\u2026"));
        return;
      }
      var t = d.total;
      var all = t.input + t.output + t.cacheRead;
      var hero = tokenCardEl("div", "agy-tok-hero");
      hero.appendChild(tokenCardEl("span", "agy-tok-num", fmtTokenCN(all)));
      hero.appendChild(tokenCardEl("span", "agy-tok-unit", "Tokens \u5df2\u5904\u7406"));
      card.appendChild(hero);
      var grid = tokenCardEl("div", "agy-tok-grid");
      [
        ["\u65b0\u8f93\u5165 + \u8f93\u51fa", fmtTokenCN(t.input + t.output), "agy-tok-dot-a"],
        ["\u7f13\u5b58\u547d\u4e2d", fmtTokenCN(t.cacheRead), "agy-tok-dot-b"],
        [t.conversations + " \u4e2a\u5bf9\u8bdd", t.calls.toLocaleString("en-US") + " \u6b21\u8c03\u7528", "agy-tok-dot-c"]
      ].forEach(function (s) {
        var tile = tokenCardEl("div", "agy-tok-tile");
        tile.appendChild(tokenCardEl("span", "agy-tok-tile-k " + s[2], s[0]));
        tile.appendChild(tokenCardEl("span", "agy-tok-tile-v", s[1]));
        grid.appendChild(tile);
      });
      card.appendChild(grid);
      if (d.top && d.top.length) {
        var top = d.top[0];
        card.appendChild(tokenCardEl("div", "agy-tok-foot", "\u6700\u591a\uff1a" + (top.title || "\u672a\u547d\u540d") + " \u00b7 " + fmtTokenCN(top.input + top.output + top.cacheRead)));
      }
    }

    function loadTokenStats(force) {
      var b = getBridge();
      if (!b || typeof b.getTokenStats !== "function") return;
      if (tokenStatsState.loading) return;
      if (!force && tokenStatsState.data && Date.now() - tokenStatsState.at < 60000) return;
      tokenStatsState.loading = true;
      refreshTokenCards();
      Promise.resolve(b.getTokenStats(!!force)).then(function (r) {
        tokenStatsState.data = r;
        tokenStatsState.at = Date.now();
      }).catch(function (err) {
        tokenStatsState.data = { ok: false, error: String(err && err.message ? err.message : err) };
      }).then(function () {
        tokenStatsState.loading = false;
        refreshTokenCards();
      });
    }

    function refreshTokenCards() {
      var cards = document.querySelectorAll(".agy-token-total-card");
      for (var i = 0; i < cards.length; i++) renderTokenTotalCard(cards[i]);
    }

    function mountTokenTotalCard(scroller) {
      var b = getBridge();
      if (!b || typeof b.getTokenStats !== "function") return;
      var card = scroller.querySelector(":scope > .agy-token-total-card");
      if (!card) {
        card = document.createElement("div");
        card.className = "agy-token-total-card";
        card.setAttribute("data-ag-localization-skip", "true");
        scroller.appendChild(card);
        renderTokenTotalCard(card);
      }
      loadTokenStats(false);
    }

    function syncUsageResetDates() {
      if (destroyed) return;
      mountSliderInlineDots();
      var overlays = document.querySelectorAll("[data-base-ui-portal] .agy-overlay.w-80, [data-base-ui-portal] .agy-overlay.surface-glass");
      if (!overlays || !overlays.length) return;

      for (var p = 0; p < overlays.length; p++) {
        var overlay = overlays[p];
        if (!overlay) continue;

        // 顺手净化模型选择菜单里的「新建」机翻标签（原英文 New -> 新）
        var menuItems = overlay.querySelectorAll("[role='menuitem']");
        if (menuItems && menuItems.length) {
          for (var mi2 = 0; mi2 < menuItems.length; mi2++) {
            var badges = menuItems[mi2].querySelectorAll("span");
            for (var bi2 = 0; bi2 < badges.length; bi2++) {
              if (badges[bi2].children.length === 0 && (badges[bi2].textContent || "").trim() === "新建") {
                setDirectTextPreserveNode(badges[bi2], "新");
              }
            }
          }
        }

        var hasCtxPanel = !!overlay.querySelector('[data-testid="context-usage-panel"]');
        var quotaPanelEl = overlay.querySelector('[data-testid="model-quota-panel"]');
        var isUsageSubmenu = !hasCtxPanel && !!quotaPanelEl && !overlay.querySelector('[role="menuitem"]');
        if (!hasCtxPanel && !isUsageSubmenu) {
          var txt = overlay.textContent || "";
          if (txt.indexOf("上下文窗口") < 0 && !/context\s+window/i.test(txt)) continue;
        }

        if (isUsageSubmenu) {
          if (!overlay.hasAttribute("data-agy-usage-submenu")) {
            overlay.setAttribute("data-agy-usage-submenu", "1");
          }
        } else {
          if (!overlay.hasAttribute("data-agy-usage-popover")) {
            overlay.setAttribute("data-agy-usage-popover", "1");
          }
          if (!overlay.classList.contains("agy-usage-popover")) {
            overlay.classList.add("agy-usage-popover");
          }
        }
        var scroller = isUsageSubmenu ? null : overlay.querySelector(":scope > .overflow-y-auto");
        if (!isUsageSubmenu && !scroller) continue;
        if (scroller) mountTokenTotalCard(scroller);

        // 1. 上半区：上下文窗口独立分组卡 + 彩色分段条 + 机翻净化（仅主浮窗）
        var ctxCard = scroller ? scroller.children[0] : null;
        if (ctxCard) {
          ctxCard.classList.add("agy-usage-ctx-card");
          if (ctxCard.children[0]) ctxCard.children[0].classList.add("agy-usage-sec-title");
          var numRow = ctxCard.children[1];
          if (numRow && numRow.children.length >= 2) {
            var pctSpan = numRow.children[0];
            pctSpan.classList.add("agy-usage-pct-hero");
            var pm = (pctSpan.textContent || "").match(/(\d+)\s*%/);
            if (pm) {
              var pctNum = parseInt(pm[1], 10);
              setDirectTextPreserveNode(pctSpan, pctNum + "%");
              if (pctNum >= 90) pctSpan.setAttribute("data-agy-ctx-warn", "crit");
              else if (pctNum >= 75) pctSpan.setAttribute("data-agy-ctx-warn", "high");
              else pctSpan.removeAttribute("data-agy-ctx-warn");
            }
            var tokSpan = numRow.children[1];
            tokSpan.classList.add("agy-usage-tok-sub");
            var tm = (tokSpan.textContent || "").match(/([\d.]+[KMB]?)\s*(?:的|of|\/)\s*([\d.]+[KMB]?)/i);
            if (tm) {
              setDirectTextPreserveNode(tokSpan, tm[1] + " / " + tm[2] + " Tokens");
            }
          }
          if (ctxCard.children[2]) ctxCard.children[2].classList.add("agy-usage-segbar");
          var dts = ctxCard.querySelectorAll("dl dt");
          for (var di = 0; di < dts.length; di++) {
            var dtxt = (dts[di].textContent || "").trim();
            if (dtxt === "指令 and 工具" || dtxt === "Instructions and tools" || dtxt === "指令与工具") {
              setDirectTextPreserveNode(dts[di], "指令工具");
            } else if (dtxt === "自由的" || dtxt === "Free") {
              setDirectTextPreserveNode(dts[di], "剩余可用");
            }
          }
          // 补齐 /compact 后漏翻的英文提示并做成 Apple 信息胶囊
          var compactNotes = ctxCard.querySelectorAll("p, div");
          for (var ci = 0; ci < compactNotes.length; ci++) {
            var cn = compactNotes[ci];
            if (cn.children.length > 0) continue;
            var cntxt = (cn.textContent || "").trim();
            if (/Compacted since the last response/i.test(cntxt) || cntxt === "上下文已压缩，下次回复后更新统计") {
              setDirectTextPreserveNode(cn, "上下文已压缩，下次回复后更新统计");
              cn.classList.add("agy-usage-compact-note");
            }
          }
        }

        // 2. 下半区：双模型分组子卡片 + 智能色阶百分比 + 圆环同步变色 + 具体重置时间胶囊
        var quotasWrap = isUsageSubmenu ? quotaPanelEl : (scroller ? scroller.children[1] : null);
        if (quotasWrap) {
          quotasWrap.classList.add("agy-usage-quotas-wrap");
          var secHeader = quotasWrap.querySelector(".font-medium.text-muted-foreground");
          if (secHeader) secHeader.classList.add("agy-usage-sec-title");

          var groupCards = quotasWrap.querySelectorAll(".custom-scrollbar > div.flex.flex-col");
          for (var gi = 0; gi < groupCards.length; gi++) {
            var gc = groupCards[gi];
            gc.classList.add("agy-usage-group-card");
            if (gc.children[0]) gc.children[0].classList.add("agy-usage-group-head");
            for (var ri = 1; ri < gc.children.length; ri++) {
              var row = gc.children[ri];
              row.classList.add("agy-usage-quota-row");
              var hasReset = !!row.querySelector("span.col-span-2");
              row.classList.toggle("agy-quota-tile-full", hasReset);
              row.classList.toggle("agy-quota-tile-slim", !hasReset);
              var titleEl = row.querySelector("span.truncate");
              if (titleEl) titleEl.classList.add("agy-quota-row-title");
              var metricWrap = row.children[1];
              if (metricWrap) metricWrap.classList.add("agy-quota-metric-wrap");
              // 智能色阶百分比（13% left / 30% left -> 13% / 30%，兼容 text-warning / text-destructive，配合圆环居中显示）
              var pctEls = metricWrap ? metricWrap.querySelectorAll("span") : row.querySelectorAll("span");
              for (var qi = 0; qi < pctEls.length; qi++) {
                var qEl = pctEls[qi];
                if (qEl.classList.contains("col-span-2") || qEl.classList.contains("agy-quota-row-title")) continue;
                var qm = (qEl.textContent || "").match(/(\d+)\s*%/);
                if (qm) {
                  var qNum = parseInt(qm[1], 10);
                  var tier = qNum > 50 ? "high" : (qNum >= 20 ? "mid" : "low");
                  setDirectTextPreserveNode(qEl, qNum + "%");
                  qEl.classList.add("agy-quota-pct-val");
                  qEl.setAttribute("data-agy-quota-tier", tier);
                  row.setAttribute("data-agy-quota-tier", tier);
                }
              }
            }
          }
        }

        // 3. 倒计时汉化 + 具体重置日期时间胶囊
        var spans = overlay.querySelectorAll("span.col-span-2");
        for (var i = 0; i < spans.length; i++) {
          var el = spans[i];
          var raw = "";
          for (var c = 0; c < el.childNodes.length; c++) {
            if (el.childNodes[c].nodeType === 3) raw += el.childNodes[c].nodeValue || "";
          }
          raw = raw.trim();
          if (!raw) continue;
          var badge = el.querySelector(".agy-reset-exact");
          var m = raw.match(/Resets?\s+in\s+(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+)\s*s)?/i);
          if (!m || (!m[1] && !m[2] && !m[3] && !m[4])) continue;
          var d = parseInt(m[1] || "0", 10);
          var h = parseInt(m[2] || "0", 10);
          var mi = parseInt(m[3] || "0", 10);
          var s = parseInt(m[4] || "0", 10);
          var formatted = formatExactResetTime(d, h, mi, s);
          var zhCd = formatChineseCountdown(d, h, mi, s);
          if (!formatted) continue;
          if (zhCd) setDirectTextPreserveNode(el, zhCd);
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "agy-reset-exact";
            badge.setAttribute("data-ag-localization-skip", "true");
            el.appendChild(badge);
            el.classList.add("agy-has-reset-exact");
          }
          badge.setAttribute("data-agy-reset-src", raw);
          badge.textContent = formatted;
        }

        // 4. 仅主浮窗锁死在底部百分比按钮正上方、右缘与输入框齐平（子菜单保留原生侧边定位）
        if (!isUsageSubmenu) {
          var posWrap = overlay.parentElement;
          var compEl = document.querySelector(".surface-composer-card");
          var ctxTriggerBtn = document.querySelector('[data-testid="context-usage-indicator"]');
          if (posWrap && compEl) {
            observePosWrapTransform(posWrap);
            var posRect = posWrap.getBoundingClientRect();
            var compRect = compEl.getBoundingClientRect();
            var btnRect = ctxTriggerBtn ? ctxTriggerBtn.getBoundingClientRect() : null;
            if (posRect.width > 0 && compRect.width > 0) {
              var targetRight = Math.min(window.innerWidth - 12, compRect.right);
              var shiftX = Math.round(targetRight - posRect.right);
              if (posRect.left + shiftX < 12) shiftX = Math.round(12 - posRect.left);
              var shiftY = 0;
              if (btnRect && btnRect.height > 0) {
                var targetBottom = btnRect.top - 7;
                shiftY = Math.round(targetBottom - posRect.bottom);
                if (posRect.top + shiftY < 12) shiftY = Math.round(12 - posRect.top);
              }
              overlay.style.setProperty("--agy-usage-shift-x", shiftX + "px");
              overlay.style.setProperty("--agy-usage-shift-y", shiftY + "px");
            }
          }
        }
      }
    }

    function scheduleUsageResetSyncBurst() {
      syncUsageResetDates();
      setTimeout(syncUsageResetDates, 60);
      setTimeout(syncUsageResetDates, 180);
      setTimeout(syncUsageResetDates, 380);
    }

    var usagePortalObserver = null;
    var observedPortalNodes = typeof WeakSet === "function" ? new WeakSet() : null;
    var portalSubObservers = [];
    var usageSyncInProgress = false;
    function pruneDetachedPortalObservers() {
      if (!portalSubObservers.length) return;
      var kept = [];
      for (var i = 0; i < portalSubObservers.length; i++) {
        var entry = portalSubObservers[i];
        if (entry && entry.el && document.body && document.body.contains(entry.el)) {
          kept.push(entry);
        } else if (entry && entry.obs) {
          try { entry.obs.disconnect(); } catch (_) {}
        }
      }
      portalSubObservers = kept;
    }

    function runUsageSyncSafe() {
      if (usageSyncInProgress || destroyed) return;
      usageSyncInProgress = true;
      try {
        syncUsageResetDates();
      } finally {
        for (var i = 0; i < portalSubObservers.length; i++) {
          try { portalSubObservers[i].obs.takeRecords(); } catch (_) {}
        }
        usageSyncInProgress = false;
      }
    }

    function observePosWrapTransform(posWrap) {
      if (!posWrap || typeof MutationObserver !== "function") return;
      if (observedPortalNodes) {
        if (observedPortalNodes.has(posWrap)) return;
        observedPortalNodes.add(posWrap);
      }
      var posObs = new MutationObserver(function () {
        runUsageSyncSafe();
      });
      posObs.observe(posWrap, { attributes: true, attributeFilter: ["style"] });
      portalSubObservers.push({ el: posWrap, obs: posObs });
    }

    function observeSinglePortalNode(portalEl) {
      if (!portalEl || typeof MutationObserver !== "function") return;
      if (observedPortalNodes) {
        if (observedPortalNodes.has(portalEl)) return;
        observedPortalNodes.add(portalEl);
      }
      var subObs = new MutationObserver(function () {
        runUsageSyncSafe();
      });
      subObs.observe(portalEl, { childList: true, subtree: true });
      portalSubObservers.push({ el: portalEl, obs: subObs });
    }

    function attachUsagePortalObserver() {
      if (typeof MutationObserver !== "function" || !document.body) return;
      pruneDetachedPortalObservers();
      if (!usagePortalObserver) {
        // 监听 body 直接子节点捕获 Base UI Portal（包含先 appendChild 再补 data-base-ui-portal 的情况），微任务级 0ms 同步精修
        usagePortalObserver = new MutationObserver(function (muts) {
          for (var i = 0; i < muts.length; i++) {
            var added = muts[i].addedNodes;
            for (var j = 0; j < added.length; j++) {
              var nd = added[j];
              if (!nd || nd.nodeType !== 1) continue;
              if (nd.id && nd.id.indexOf("agy-") === 0) continue;
              if (nd.hasAttribute("data-base-ui-portal") || (nd.tagName === "DIV" && nd.id && nd.id.charAt(0) === ":")) {
                observeSinglePortalNode(nd);
                syncUsageResetDates();
                scheduleUsageResetSyncBurst();
              }
            }
          }
        });
        usagePortalObserver.observe(document.body, { childList: true });
      }
      var existingPortals = document.querySelectorAll("[data-base-ui-portal], body > div[id^=':']");
      for (var k = 0; k < existingPortals.length; k++) {
        observeSinglePortalNode(existingPortals[k]);
      }
    }

    function syncContextIndicator() {
      if (destroyed) return;
      attachUsagePortalObserver();
      var btns = document.querySelectorAll('[data-testid="context-usage-indicator"]');
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (!b.getAttribute("data-agy-reset-bound")) {
          b.setAttribute("data-agy-reset-bound", "1");
          b.addEventListener("click", scheduleUsageResetSyncBurst);
          b.addEventListener("pointerenter", scheduleUsageResetSyncBurst);
        }
        var aria = b.getAttribute("aria-label") || "";
        var m = aria.match(/(\d+)\s*%/);
        if (m) {
          var num = Math.max(0, Math.min(100, parseInt(m[1], 10)));
          var next = num + "%";
          if (b.getAttribute("data-agy-ctx-pct") !== next) {
            b.setAttribute("data-agy-ctx-pct", next);
          }
          b.style.setProperty("--agy-ctx-pct", next);
          if (num > 55) {
            b.setAttribute("data-agy-ctx-high", "true");
          } else {
            b.removeAttribute("data-agy-ctx-high");
          }
        }
      }
      syncUsageResetDates();
    }

    /* ── 左侧对话星轨（模型色点 + 右键金星收藏 + macOS Dock 波浪磁吸放大） ── */
    var navBoundEl = null;
    var navWaveRaf = null;
    var navLastY = null;

    function getConvStarKey() {
      return (window.location && window.location.pathname) ? window.location.pathname : "default";
    }

    function getStarredMapForCurrentConv() {
      var all = (state.config && state.config.starredTurns && typeof state.config.starredTurns === "object")
        ? state.config.starredTurns
        : {};
      var key = getConvStarKey();
      return (all[key] && typeof all[key] === "object") ? all[key] : {};
    }

    function toggleTurnStar(dotEl) {
      var label = dotEl.getAttribute("aria-label") || dotEl.getAttribute("data-agy-turn-key") || "";
      if (!label) return;
      if (!state.config.starredTurns || typeof state.config.starredTurns !== "object") {
        state.config.starredTurns = {};
      }
      var convKey = getConvStarKey();
      if (!state.config.starredTurns[convKey] || typeof state.config.starredTurns[convKey] !== "object") {
        state.config.starredTurns[convKey] = {};
      }
      var map = state.config.starredTurns[convKey];
      if (map[label]) {
        delete map[label];
      } else {
        map[label] = true;
      }
      syncNavigatorModelsAndStars();
      scheduleSave();
    }

    function applyNavWaveFrame() {
      navWaveRaf = null;
      if (!navBoundEl || navLastY === null) return;
      var items = navBoundEl.querySelectorAll('[data-testid="conversation-navigator-turn"], [data-testid="conversation-navigator-group"]');
      var radius = 56;
      for (var i = 0; i < items.length; i++) {
        var el = items[i];
        var span = el.querySelector("span");
        if (!span) continue;
        var r = el.getBoundingClientRect();
        var cy = r.top + r.height * 0.5;
        var dist = Math.abs(navLastY - cy);
        if (dist < radius) {
          var t = 1 - dist / radius;
          var wave = t * t * (3 - 2 * t);
          var scale = 1 + wave * 1.15;
          var x = wave * 4.5;
          span.style.setProperty("--agy-wave-s", scale.toFixed(3));
          span.style.setProperty("--agy-wave-x", x.toFixed(2) + "px");
        } else {
          span.style.removeProperty("--agy-wave-s");
          span.style.removeProperty("--agy-wave-x");
        }
      }
    }

    function resetNavWave() {
      navLastY = null;
      if (navWaveRaf !== null) {
        window.cancelAnimationFrame(navWaveRaf);
        navWaveRaf = null;
      }
      if (!navBoundEl) return;
      navBoundEl.classList.remove("is-waving");
      var spans = navBoundEl.querySelectorAll('[data-testid="conversation-navigator-turn"] > span, [data-testid="conversation-navigator-group"] > span');
      for (var i = 0; i < spans.length; i++) {
        spans[i].style.removeProperty("--agy-wave-s");
        spans[i].style.removeProperty("--agy-wave-x");
      }
    }

    function onNavMouseMove(e) {
      if (!navBoundEl) return;
      navBoundEl.classList.add("is-waving");
      navLastY = e.clientY;
      if (navWaveRaf === null) {
        navWaveRaf = window.requestAnimationFrame(applyNavWaveFrame);
      }
    }

    function onNavContextMenu(e) {
      var dot = e.target && e.target.closest ? e.target.closest('[data-testid="conversation-navigator-turn"], [data-testid="conversation-navigator-group"]') : null;
      if (!dot) return;
      e.preventDefault();
      e.stopPropagation();
      toggleTurnStar(dot);
    }

    function syncNavigatorModelsAndStars() {
      if (destroyed) return;
      var nav = document.querySelector('[data-testid="conversation-navigator"]');
      if (!nav) return;

      // 1) 绑定 Dock 波浪 & 右键星标监听（幂等）
      if (navBoundEl !== nav) {
        if (navBoundEl) {
          navBoundEl.removeEventListener("mousemove", onNavMouseMove);
          navBoundEl.removeEventListener("mouseleave", resetNavWave);
          navBoundEl.removeEventListener("contextmenu", onNavContextMenu);
        }
        navBoundEl = nav;
        nav.addEventListener("mousemove", onNavMouseMove);
        nav.addEventListener("mouseleave", resetNavWave);
        nav.addEventListener("contextmenu", onNavContextMenu);
      }

      // 2) 收集当前已渲染的模型徽章颜色（按对话中出现顺序）
      var badgeEls = document.querySelectorAll(".agy-mb-avatar");
      var badgeColors = [];
      for (var b = 0; b < badgeEls.length; b++) {
        var host = badgeEls[b].parentElement || badgeEls[b];
        var cs = window.getComputedStyle(host);
        var c1 = (cs.getPropertyValue("--agy-mb-c1") || "").trim();
        var glow = (cs.getPropertyValue("--agy-mb-glow") || "").trim();
        if (c1) badgeColors.push({ c1: c1, glow: glow || c1 });
      }

      // 3) 同步每个导航点的模型色点与星标状态
      var stars = getStarredMapForCurrentConv();
      var turnDots = nav.querySelectorAll('[data-testid="conversation-navigator-turn"]');
      var groupDots = nav.querySelectorAll('[data-testid="conversation-navigator-group"]');

      // 将已收集到的模型颜色从最新楼层倒推对齐
      var offset = turnDots.length - badgeColors.length;
      for (var i = 0; i < turnDots.length; i++) {
        var dot = turnDots[i];
        var aria = dot.getAttribute("aria-label") || ("turn-" + i);
        dot.setAttribute("data-agy-turn-key", aria);
        var isStarred = Boolean(stars[aria]);
        if (isStarred) {
          dot.setAttribute("data-agy-starred", "true");
          dot.title = aria + " · ⭐ 已星标收藏（右键取消）";
        } else {
          dot.removeAttribute("data-agy-starred");
          dot.title = aria + " · 右键星标收藏";
        }

        var colorIdx = i - offset;
        if (colorIdx >= 0 && colorIdx < badgeColors.length) {
          var mc = badgeColors[colorIdx];
          dot.setAttribute("data-agy-nav-model", "true");
          dot.style.setProperty("--agy-nav-color", mc.c1);
          dot.style.setProperty("--agy-nav-glow", mc.glow);
        } else {
          dot.removeAttribute("data-agy-nav-model");
          dot.style.removeProperty("--agy-nav-color");
          dot.style.removeProperty("--agy-nav-glow");
        }
      }

      for (var g = 0; g < groupDots.length; g++) {
        var gdot = groupDots[g];
        var garia = gdot.getAttribute("aria-label") || ("group-" + g);
        gdot.setAttribute("data-agy-turn-key", garia);
        if (stars[garia]) {
          gdot.setAttribute("data-agy-starred", "true");
          gdot.title = garia + " · ⭐ 已星标收藏（右键取消）";
        } else {
          gdot.removeAttribute("data-agy-starred");
          gdot.title = garia + " · 右键星标收藏";
        }
      }
    }

    /* ── 输入框四季物语生态特效（春·阳光黄绿 / 夏·天蓝沙滩涨退潮 / 秋·暖金果实 / 冬·保留官方原版雪景） ── */
    var SEASON_FX_CANVAS_ID = "agy-season-fx-canvas";
    var seasonFxRaf = null;
    var seasonFxLastTs = 0;
    var seasonFxParticles = [];
    var seasonFxModeActive = "winter";

    function resolveEffectiveSeasonFx() {
      var pref = (state.config && state.config.composerSeasonFx) || "follow";
      if (pref === "off" || pref === "winter") return pref;
      if (pref === "spring" || pref === "summer" || pref === "autumn") return pref;
      // follow 模式：跟随当前四季滑条生效季节
      var eff = resolveEffectiveSliderTheme(state.config && state.config.sliderTheme);
      if (eff === "spring" || eff === "summer" || eff === "autumn") return eff;
      return "winter";
    }

    function initSeasonParticles(mode, w) {
      seasonFxParticles = [];
      var count = mode === "spring" ? 20 : mode === "autumn" ? 20 : 16;
      for (var i = 0; i < count; i++) {
        seasonFxParticles.push({
          x: Math.random() * Math.max(300, w),
          y: Math.random() * 64,
          vx: (Math.random() - 0.5) * 14,
          vy: mode === "summer" ? -(5 + Math.random() * 9) : (10 + Math.random() * 14),
          r: 2.2 + Math.random() * 3.4,
          ang: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 2.2,
          phase: Math.random() * Math.PI * 2,
          kind: Math.random()
        });
      }
    }

    function drawSeasonFxFrame(ts) {
      seasonFxRaf = null;
      if (destroyed) return;
      if (seasonFxModeActive !== "spring" && seasonFxModeActive !== "summer" && seasonFxModeActive !== "autumn") return;
      if (document.hidden) {
        seasonFxRaf = window.requestAnimationFrame(drawSeasonFxFrame);
        return;
      }
      if (ts - seasonFxLastTs < 32) {
        seasonFxRaf = window.requestAnimationFrame(drawSeasonFxFrame);
        return;
      }
      var dt = Math.min(0.08, Math.max(0.016, (ts - (seasonFxLastTs || ts)) / 1000));
      seasonFxLastTs = ts;

      var cv = document.getElementById(SEASON_FX_CANVAS_ID);
      if (!cv) {
        seasonFxRaf = window.requestAnimationFrame(drawSeasonFxFrame);
        return;
      }
      var rect = cv.getBoundingClientRect();
      var w = Math.max(200, Math.round(rect.width));
      var h = 74;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
        if (!seasonFxParticles.length) initSeasonParticles(seasonFxModeActive, w);
      }

      var ctx = cv.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      var yBase = 67;
      var tSec = ts / 1000;

      if (seasonFxModeActive === "spring") {
        // 柔焦暖阳日光斑 Bokeh（壁纸同款）
        for (var b = 0; b < 8; b++) {
          var bx = ((b + 0.5) / 8) * w + Math.sin(tSec * 0.45 + b) * 14;
          var by = 22 + Math.cos(tSec * 0.6 + b * 1.3) * 10;
          var br = 11 + (b % 3) * 4;
          var bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          bg.addColorStop(0, "rgba(254, 249, 195, 0.28)");
          bg.addColorStop(0.6, "rgba(217, 249, 157, 0.10)");
          bg.addColorStop(1, "rgba(217, 249, 157, 0)");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
        // 顶边微风摇曳的黄绿嫩草芽 + 小日光点
        for (var x = 28; x < w - 28; x += 26) {
          var gh = 6 + ((x * 13) % 7);
          var sway = Math.sin(tSec * 1.8 + x * 0.04) * 3.2;
          ctx.strokeStyle = (x % 52 === 0) ? "rgba(217, 249, 157, 0.90)" : "rgba(190, 242, 100, 0.85)";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, yBase);
          ctx.quadraticCurveTo(x + sway * 0.4, yBase - gh * 0.6, x + sway, yBase - gh);
          ctx.stroke();
          if ((x * 7) % 11 === 0) {
            ctx.fillStyle = "rgba(254, 249, 195, 0.92)";
            ctx.beginPath();
            ctx.arc(x + sway, yBase - gh, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // 飘落阳光黄绿水滴嫩叶
        for (var i = 0; i < seasonFxParticles.length; i++) {
          var p = seasonFxParticles[i];
          p.y += p.vy * dt;
          p.x += (p.vx + Math.sin(tSec * 1.4 + p.phase) * 14) * dt;
          p.ang += p.spin * dt;
          if (p.y > yBase - 1) { p.y = -4; p.x = 20 + Math.random() * (w - 40); }
          if (p.x < 10) p.x = w - 12;
          if (p.x > w - 10) p.x = 12;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.ang);
          ctx.fillStyle = p.kind > 0.35 ? "rgba(217, 249, 157, 0.86)" : "rgba(236, 252, 203, 0.90)";
          ctx.beginPath();
          ctx.moveTo(-p.r, 0);
          ctx.quadraticCurveTo(0, -p.r * 0.7, p.r, 0);
          ctx.quadraticCurveTo(0, p.r * 0.7, -p.r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (seasonFxModeActive === "summer") {
        // 底层：温暖浅金细沙滩线
        var sandG = ctx.createLinearGradient(0, yBase - 6, 0, yBase + 2);
        sandG.addColorStop(0, "rgba(253, 230, 138, 0.86)");
        sandG.addColorStop(1, "rgba(245, 198, 118, 0.60)");
        ctx.fillStyle = sandG;
        ctx.beginPath();
        ctx.moveTo(22, yBase);
        for (var sx = 22; sx <= w - 22; sx += 22) {
          ctx.lineTo(sx, yBase - 3.0 - Math.sin(sx * 0.02 + 0.8) * 1.8);
        }
        ctx.lineTo(w - 22, yBase);
        ctx.closePath();
        ctx.fill();

        // 中层：天蓝色清澈海水周期性涨潮涌上 / 退潮回落
        var tide = 0.5 + 0.5 * Math.sin(tSec * 1.15);
        var waveAmp = 4.0 + tide * 6.5;
        var seaG = ctx.createLinearGradient(0, yBase - waveAmp - 4, 0, yBase);
        seaG.addColorStop(0, "rgba(56, 189, 248, 0.0)");
        seaG.addColorStop(0.42, "rgba(56, 189, 248, 0.58)");
        seaG.addColorStop(0.84, "rgba(125, 211, 252, 0.82)");
        seaG.addColorStop(1, "rgba(224, 242, 254, 0.92)");
        ctx.fillStyle = seaG;
        ctx.beginPath();
        ctx.moveTo(24, yBase);
        for (var wx = 24; wx <= w - 24; wx += 18) {
          var wy = yBase - waveAmp - Math.sin(wx * 0.032 + tSec * 1.8) * 2.4 - Math.cos(wx * 0.07 - tSec * 1.2) * 1.1;
          ctx.lineTo(wx, wy);
        }
        ctx.lineTo(w - 24, yBase);
        ctx.closePath();
        ctx.fill();

        // 浪尖白色泡沫蕾丝
        ctx.strokeStyle = "rgba(240, 249, 255, " + (0.58 + tide * 0.36).toFixed(2) + ")";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (var fx = 24; fx <= w - 24; fx += 18) {
          var fy = yBase - waveAmp - Math.sin(fx * 0.032 + tSec * 1.8) * 2.4 - Math.cos(fx * 0.07 - tSec * 1.2) * 1.1;
          if (fx === 24) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
        }
        ctx.stroke();

        // 上方：夏日海风阳光微光粒子
        for (var si = 0; si < seasonFxParticles.length; si++) {
          var sp = seasonFxParticles[si];
          sp.y += sp.vy * dt;
          sp.x += Math.sin(tSec * 1.1 + sp.phase) * 8 * dt;
          if (sp.y < 4) { sp.y = yBase - 8; sp.x = 26 + Math.random() * (w - 52); }
          var tw = 0.45 + 0.55 * Math.sin(tSec * 2.6 + sp.phase);
          ctx.fillStyle = sp.kind > 0.4 ? "rgba(224,242,254," + (0.78 * tw).toFixed(2) + ")" : "rgba(125,211,252," + (0.74 * tw).toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (seasonFxModeActive === "autumn") {
        // 顶边暖金落叶与圆润饱满小红果/橙果
        for (var ax = 30; ax < w - 30; ax += 30) {
          ctx.save();
          ctx.translate(ax, yBase - 2);
          ctx.rotate(((ax % 7) - 3) * 0.14);
          ctx.fillStyle = (ax % 60 === 0) ? "rgba(245, 158, 11, 0.92)" : "rgba(253, 224, 71, 0.90)";
          ctx.beginPath();
          ctx.ellipse(0, 0, 6.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if ((ax * 3) % 5 === 0) {
            var frx = ax + 11, fry = yBase - 4.2;
            ctx.fillStyle = (ax % 2 === 0) ? "#ef4444" : "#f97316";
            ctx.beginPath();
            ctx.arc(frx, fry, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.72)";
            ctx.beginPath();
            ctx.arc(frx - 1.1, fry - 1.1, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // 飘落红枫与金杏叶
        for (var ai = 0; ai < seasonFxParticles.length; ai++) {
          var ap = seasonFxParticles[ai];
          ap.y += ap.vy * dt;
          ap.x += (ap.vx + Math.sin(tSec * 1.5 + ap.phase) * 16) * dt;
          ap.ang += ap.spin * dt;
          if (ap.y > yBase - 1) { ap.y = -4; ap.x = 20 + Math.random() * (w - 40); }
          if (ap.x < 10) ap.x = w - 12;
          if (ap.x > w - 10) ap.x = 12;
          ctx.save();
          ctx.translate(ap.x, ap.y);
          ctx.rotate(ap.ang);
          ctx.fillStyle = ap.kind > 0.5 ? "rgba(245, 158, 11, 0.92)" : "rgba(253, 224, 71, 0.92)";
          ctx.beginPath();
          ctx.moveTo(0, -ap.r);
          ctx.lineTo(ap.r * 0.9, ap.r * 0.55);
          ctx.lineTo(0, ap.r * 0.22);
          ctx.lineTo(-ap.r * 0.9, ap.r * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
      seasonFxRaf = window.requestAnimationFrame(drawSeasonFxFrame);
    }

    function syncSeasonFxState() {
      if (destroyed) return;
      var eff = resolveEffectiveSeasonFx();
      var prevMode = seasonFxModeActive;
      seasonFxModeActive = eff;

      if (eff === "spring" || eff === "summer" || eff === "autumn") {
        document.documentElement.setAttribute("data-agy-season-fx", eff);
        var composer = document.querySelector(".surface-composer");
        var existing = document.getElementById(SEASON_FX_CANVAS_ID);
        if (composer) {
          if (!existing || existing.parentElement !== composer) {
            if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
            var cv = document.createElement("canvas");
            cv.id = SEASON_FX_CANVAS_ID;
            cv.setAttribute("data-ag-localization-skip", "true");
            composer.appendChild(cv);
            initSeasonParticles(eff, composer.getBoundingClientRect().width || 760);
          } else if (prevMode !== eff) {
            initSeasonParticles(eff, composer.getBoundingClientRect().width || 760);
          }
          if (seasonFxRaf === null) {
            seasonFxLastTs = 0;
            seasonFxRaf = window.requestAnimationFrame(drawSeasonFxFrame);
          }
        }
      } else {
        document.documentElement.removeAttribute("data-agy-season-fx");
        if (seasonFxRaf !== null) {
          window.cancelAnimationFrame(seasonFxRaf);
          seasonFxRaf = null;
        }
        var oldCv = document.getElementById(SEASON_FX_CANVAS_ID);
        if (oldCv && oldCv.parentNode) oldCv.parentNode.removeChild(oldCv);
      }
    }

    var splashRaf = null;
    var splashLeaveTimer = null;
    var splashDoneTimer = null;

    function stopLaunchSplashImmediate() {
      if (splashRaf !== null) { window.cancelAnimationFrame(splashRaf); splashRaf = null; }
      if (splashLeaveTimer) { clearTimeout(splashLeaveTimer); splashLeaveTimer = null; }
      if (splashDoneTimer) { clearTimeout(splashDoneTimer); splashDoneTimer = null; }
      var old = document.getElementById("agy-launch-splash");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      document.documentElement.classList.remove("agy-splash-reveal");
    }

    function playLaunchSplash(force) {
      if (destroyed) return;
      if (!force) {
        if (state.config.launchSplash === false) return;
        try {
          if (sessionStorage.getItem("agy_launch_splash_done") === "1") return;
          sessionStorage.setItem("agy_launch_splash_done", "1");
        } catch (_) {}
      }
      stopLaunchSplashImmediate();
      if (!document.body) return;

      var wrap = document.createElement("div");
      wrap.id = "agy-launch-splash";
      wrap.setAttribute("data-ag-localization-skip", "true");

      var leaving = false;
      function beginLeave() {
        if (leaving) return;
        leaving = true;
        document.documentElement.classList.add("agy-splash-reveal");
        wrap.classList.add("is-leaving");
        document.removeEventListener("keydown", onSplashKey);
        splashDoneTimer = setTimeout(function () {
          stopLaunchSplashImmediate();
        }, 420);
      }
      function onSplashKey(e) {
        if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
          beginLeave();
        }
      }
      wrap.addEventListener("click", beginLeave);
      document.addEventListener("keydown", onSplashKey);

      /* 6 套 Apple 官方风格有机丝绸渐变（1:1 还原 Monterey / Sonoma / Ventura / Tahoe / iMac / Pro Titanium） */
      var APPLE_SPLASH_THEMES = {
        monterey: {
          base: "#3b0266",
          waves: [
            [0.12, 0.92, 0.62, 0.42, -0.35, "#2b00dc"],
            [0.82, 0.95, 0.60, 0.40, 0.25, "#c800e8"],
            [0.14, 0.46, 0.50, 0.34, 0.45, "#9d00a8"],
            [0.86, 0.46, 0.56, 0.38, -0.30, "#cc4b94"],
            [0.52, 0.16, 0.48, 0.44, 0.20, "#7c7682"],
            [0.06, 0.08, 0.42, 0.32, -0.20, "#4a063e"]
          ]
        },
        sonoma: {
          base: "#062868",
          waves: [
            [0.14, 0.92, 0.64, 0.42, -0.30, "#0048e8"],
            [0.84, 0.88, 0.58, 0.42, 0.28, "#0288d1"],
            [0.82, 0.24, 0.56, 0.38, -0.32, "#26d0ce"],
            [0.48, 0.16, 0.46, 0.40, 0.20, "#8db4d4"],
            [0.16, 0.28, 0.48, 0.34, 0.40, "#1256c4"]
          ]
        },
        ventura: {
          base: "#2b1250",
          waves: [
            [0.10, 0.90, 0.62, 0.44, -0.35, "#1d36cc"],
            [0.84, 0.20, 0.60, 0.44, -0.25, "#ff7a29"],
            [0.78, 0.78, 0.58, 0.40, 0.30, "#e03e7c"],
            [0.44, 0.42, 0.48, 0.36, 0.25, "#f59e56"],
            [0.18, 0.18, 0.44, 0.34, 0.35, "#6d1d8f"]
          ]
        },
        tahoe: {
          base: "#051a36",
          waves: [
            [0.12, 0.88, 0.62, 0.42, -0.32, "#0c6ee8"],
            [0.84, 0.24, 0.58, 0.42, -0.28, "#2dd4bf"],
            [0.80, 0.88, 0.58, 0.40, 0.30, "#7c3aed"],
            [0.46, 0.16, 0.46, 0.38, 0.18, "#7ec8e3"],
            [0.18, 0.26, 0.48, 0.34, 0.40, "#0d9488"]
          ]
        },
        imac_rose: {
          base: "#6b1244",
          waves: [
            [0.14, 0.90, 0.62, 0.42, -0.30, "#d81b60"],
            [0.84, 0.22, 0.60, 0.42, -0.25, "#ff758f"],
            [0.82, 0.88, 0.56, 0.40, 0.28, "#a83cd4"],
            [0.48, 0.16, 0.48, 0.40, 0.20, "#f4c2c2"],
            [0.16, 0.28, 0.46, 0.34, 0.38, "#b8255f"]
          ]
        },
        titanium: {
          base: "#0c101a",
          waves: [
            [0.14, 0.90, 0.62, 0.42, -0.32, "#1d3b78"],
            [0.84, 0.20, 0.58, 0.42, -0.25, "#94a3b8"],
            [0.80, 0.88, 0.56, 0.40, 0.28, "#33528a"],
            [0.46, 0.18, 0.48, 0.40, 0.20, "#cbd5e1"],
            [0.18, 0.24, 0.48, 0.34, 0.38, "#1e293b"]
          ]
        }
      };

      var themeKeys = Object.keys(APPLE_SPLASH_THEMES);
      var chosenId = state.config.splashTheme || "monterey";
      if (chosenId === "random") {
        chosenId = themeKeys[Math.floor(Math.random() * themeKeys.length)];
      }
      var themeObj = APPLE_SPLASH_THEMES[chosenId] || APPLE_SPLASH_THEMES.monterey;
      wrap.style.background = themeObj.base;

      var customRaw = (state.config.splashText || "").trim();
      var useDefaultHello = !customRaw || customRaw.toLowerCase() === "hello";
      var helloD =
        "M 42 152 C 74 114, 116 56, 108 32 C 102 18, 86 24, 78 52 L 56 158 " +
        "C 66 122, 98 98, 120 100 C 136 102, 130 132, 122 150 C 118 160, 132 164, 152 146 " +
        "C 172 128, 204 112, 200 100 C 194 88, 168 96, 160 124 C 152 150, 174 166, 204 150 " +
        "C 234 134, 276 62, 268 32 C 262 16, 246 24, 238 54 L 216 146 C 212 162, 228 166, 250 150 " +
        "C 280 128, 326 62, 318 32 C 312 16, 296 24, 288 54 L 266 146 C 262 162, 280 166, 306 148 " +
        "C 326 134, 344 102, 376 100 C 406 98, 418 124, 404 148 C 390 168, 356 164, 348 142 " +
        "C 340 120, 362 98, 392 104 C 414 108, 434 116, 456 104";

      var centerHtml = useDefaultHello
        ? '<svg class="agy-tahoe-svg" viewBox="0 0 500 200"><path class="agy-tahoe-white" d="' + helloD + '"/></svg>'
        : '<div class="agy-splash-custom-text"></div>';

      wrap.innerHTML =
        '<canvas id="agy-splash-canvas"></canvas>' +
        '<div class="agy-tahoe-wrap">' +
          centerHtml +
          '<div class="agy-tahoe-sub">ANTIGRAVITY · LIQUID GLASS</div>' +
        '</div>' +
        '<div class="agy-splash-skip">点击任意处或按 Esc 跳过</div>';

      if (!useDefaultHello) {
        var customEl = wrap.querySelector(".agy-splash-custom-text");
        if (customEl) customEl.textContent = customRaw;
      }
      document.body.appendChild(wrap);

      // 仅预烘焙 1 帧丝绸高斯渐变（<2ms），飘动交给纯 GPU CSS 合成器，零抢占开机主线程 CPU！
      var tc = wrap.querySelector("#agy-splash-canvas");
      var tctx = tc ? tc.getContext("2d") : null;
      var mW = 240;
      var mH = 150;
      if (tc) { tc.width = mW; tc.height = mH; }
      if (tctx) {
        tctx.save();
        tctx.fillStyle = themeObj.base;
        tctx.fillRect(0, 0, mW, mH);
        tctx.filter = "blur(30px)";
        for (var wi = 0; wi < themeObj.waves.length; wi++) {
          var w = themeObj.waves[wi];
          tctx.save();
          tctx.translate(mW * w[0], mH * w[1]);
          tctx.rotate(w[4]);
          tctx.fillStyle = w[5];
          tctx.beginPath();
          tctx.ellipse(0, 0, mW * w[2], mH * w[3], 0, 0, Math.PI * 2);
          tctx.fill();
          tctx.restore();
        }
        tctx.restore();
      }

      if (force) {
        splashLeaveTimer = setTimeout(beginLeave, 1300);
      } else {
        // 冷启动极速无缝衔接：仅需 0.95s 写完 hello，只要主界面一挂载立刻揭幕；若冷启动较慢则托底遮住白圈直到真正就绪（最长 12s 兜底，随时可点跳过）
        var minDone = false;
        var readyCheckTimer = null;
        function isMainUiReady() {
          return Boolean(
            document.querySelector('[data-testid="new-conversation-button"]') ||
            document.querySelector('.surface-composer') ||
            (document.querySelector('[role="navigation"].bg-sidebar') && document.querySelector('[data-main-content-body]'))
          );
        }
        function tryLeaveWhenReady() {
          if (leaving || destroyed) {
            if (readyCheckTimer) { clearInterval(readyCheckTimer); readyCheckTimer = null; }
            return;
          }
          if (minDone && isMainUiReady()) {
            if (readyCheckTimer) { clearInterval(readyCheckTimer); readyCheckTimer = null; }
            beginLeave();
          }
        }
        splashLeaveTimer = setTimeout(function () {
          minDone = true;
          if (isMainUiReady()) {
            beginLeave();
          } else {
            readyCheckTimer = setInterval(tryLeaveWhenReady, 50);
            splashLeaveTimer = setTimeout(function () {
              if (readyCheckTimer) { clearInterval(readyCheckTimer); readyCheckTimer = null; }
              beginLeave();
            }, 11000);
          }
        }, 950);
      }
    }

    function notifyNativeBootReadyWhenMounted() {
      var bridge = getBridge();
      if (!bridge || typeof bridge.notifyBootReady !== "function") return;
      var notified = false;
      var pollCount = 0;
      function check() {
        if (destroyed || notified) return;
        pollCount++;
        var ready = Boolean(
          document.querySelector('[data-testid="new-conversation-button"]') &&
          document.querySelector(".surface-composer")
        );
        if (ready || pollCount > 130) {
          notified = true;
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
              try {
                document.documentElement.classList.add("agy-splash-reveal");
                setTimeout(function () {
                  document.documentElement.classList.remove("agy-splash-reveal");
                }, 620);
                void bridge.notifyBootReady();
              } catch (_) {}
            });
          });
          return;
        }
        setTimeout(check, 60);
      }
      check();
    }

    function boot() {
      if (destroyed) return;
      ensureStyleAndBackdrop();
      ensurePanel();
      notifyNativeBootReadyWhenMounted();
      mountTopbarButton();
      attachFolderObserver();
      syncProjectFolderIcons();
      syncSliderThemeAttr();
      mountSliderInlineDots();

      if (typeof MutationObserver === "function") {
        themeClassObserver = new MutationObserver(function () {
          var nowDark = isDarkMode();
          if (nowDark !== lastIsDark) {
            lastIsDark = nowDark;
            if (state.config.autoThemeWallpaper) {
              void applyRememberedThemeWallpaper(nowDark);
            } else {
              applyVisualState();
              if (state.panelOpen) renderPanelBody();
            }
          }
        });
        if (document.documentElement) {
          themeClassObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
        }
        if (document.body) {
          themeClassObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
        }
      }

      document.addEventListener("click", onDocClick);
      document.addEventListener("keydown", onDocKeyDown);
      window.addEventListener("resize", onWinResize);
      attachSmoothSidebarDrag();
      ensureSidebarSpotlightDom();

      watchdogTimer = setInterval(function () {
        if (destroyed) return;
        if (!document.getElementById(STYLE_ID) || !document.getElementById(BACKDROP_ID)) {
          ensureStyleAndBackdrop();
          applyVisualState();
        }
        if (!document.getElementById(BTN_WRAP_ID)) {
          mountTopbarButton();
        }
        if (isActiveWallpaper()) {
          syncPanelPlatesGeometry();
        }
        attachFolderObserver();
        syncProjectFolderIcons();
        ensureSidebarSpotlightDom();
        mountSliderInlineDots();
        syncContextIndicator();
        syncNavigatorModelsAndStars();
        syncSeasonFxState();
      }, 900);

      syncContextIndicator();
      syncNavigatorModelsAndStars();
      syncSeasonFxState();

      void refreshFromStorage();
    }

    var instance = {
      stop: function () {
        destroyed = true;
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = null; }
        if (canvasFinalTimer) { clearTimeout(canvasFinalTimer); canvasFinalTimer = null; }
        if (resizeBakeTimer) { clearTimeout(resizeBakeTimer); resizeBakeTimer = null; }
        if (canvasBakeRaf !== null) { window.cancelAnimationFrame(canvasBakeRaf); canvasBakeRaf = null; }
        if (seasonFxRaf !== null) { window.cancelAnimationFrame(seasonFxRaf); seasonFxRaf = null; }
        stopLaunchSplashImmediate();
        if (panelAlphaRaf !== null) { window.cancelAnimationFrame(panelAlphaRaf); panelAlphaRaf = null; }
        if (themeClassObserver) { themeClassObserver.disconnect(); themeClassObserver = null; }
        if (plateResizeObserver) { plateResizeObserver.disconnect(); plateResizeObserver = null; }
        if (folderObserver) { folderObserver.disconnect(); folderObserver = null; }
        if (usagePortalObserver) { usagePortalObserver.disconnect(); usagePortalObserver = null; }
        for (var pi = 0; pi < portalSubObservers.length; pi++) {
          try { if (portalSubObservers[pi] && portalSubObservers[pi].obs) portalSubObservers[pi].obs.disconnect(); } catch (_) {}
        }
        portalSubObservers = [];
        folderObservedRoot = null;
        document.querySelectorAll(".agy-folder-icon").forEach(function (el) {
          if (el.parentNode) el.parentNode.removeChild(el);
        });
        document.querySelectorAll('[data-agy-hidden-folder-svg="true"]').forEach(function (svg) {
          svg.style.display = "";
          svg.removeAttribute("data-agy-hidden-folder-svg");
        });
        document.removeEventListener("click", onDocClick);
        document.removeEventListener("keydown", onDocKeyDown);
        window.removeEventListener("resize", onWinResize);
        detachSmoothSidebarDrag();
        detachSidebarSpotlight();
        [BTN_WRAP_ID, PANEL_ID, FOLDER_PICKER_ID, SEASON_FX_CANVAS_ID, BACKDROP_ID, STYLE_ID, "agy-wallpaper-file-input", "agy-zen-exit-pill", "agy-wp-toast"].forEach(function (id) {
          var el = document.getElementById(id);
          if (el && el.parentNode) el.parentNode.removeChild(el);
        });
        document.querySelectorAll(".agy-zen-hidden-sidebar").forEach(function (el) {
          el.classList.remove("agy-zen-hidden-sidebar");
        });
        document.querySelectorAll(".agy-slider-dots").forEach(function (el) {
          if (el.parentNode) el.parentNode.removeChild(el);
        });
        if (navBoundEl) {
          navBoundEl.removeEventListener("mousemove", onNavMouseMove);
          navBoundEl.removeEventListener("mouseleave", resetNavWave);
          navBoundEl.removeEventListener("contextmenu", onNavContextMenu);
          resetNavWave();
          navBoundEl = null;
        }
        document.querySelectorAll(".agy-reset-exact").forEach(function (el) {
          if (el.parentNode) el.parentNode.removeChild(el);
        });
        document.querySelectorAll(".agy-has-reset-exact").forEach(function (el) {
          el.classList.remove("agy-has-reset-exact");
        });
        document.querySelectorAll('[data-agy-ctx-pct]').forEach(function (el) {
          el.removeAttribute('data-agy-ctx-pct');
          el.removeAttribute('data-agy-ctx-high');
          el.style.removeProperty('--agy-ctx-pct');
        });
        document.documentElement.removeAttribute("data-agy-wallpaper-active");
        document.documentElement.removeAttribute("data-agy-composer-glow");
        document.documentElement.removeAttribute("data-agy-ctx-theme");
        document.documentElement.removeAttribute("data-agy-slider-theme");
        document.documentElement.removeAttribute("data-agy-season-fx");
        document.documentElement.removeAttribute("data-agy-badge-style");
        document.documentElement.removeAttribute("data-agy-sidebar-glow");
        document.documentElement.removeAttribute("data-agy-zen-mode");
        if (window.__agyWallpaperInstance === instance) {
          delete window.__agyWallpaperInstance;
        }
      },
      openPanel: function () { setPanelOpen(true); },
      closePanel: function () { setPanelOpen(false); },
      playSplash: function () { playLaunchSplash(true); },
      refresh: function () { return refreshFromStorage(); },
      getState: function () {
        return {
          config: Object.assign({}, state.config),
          imageCount: state.images.length,
          hasBridge: Boolean(getBridge()),
          active: isActiveWallpaper()
        };
      }
    };

    window.__agyWallpaperInstance = instance;

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
      boot();
    }
  } catch (err) {
    try { console.error("[AgyWallpaper] init error:", err); } catch (_) {}
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
