<p align="center">
  <img src="docs/assets/preview-v130-icon.png" alt="Antigravity Suite 专属太浩花体 A 图标" width="112" />
</p>

# Antigravity Suite（反重力四合一增强套件）

> 专为 **Google Antigravity (Windows v2.34+ ~ v2.39+)** 打造的一站式增强套件：
> **macOS Tahoe 悬浮液态玻璃（深/浅双模式全适配）+ Apple 原生丝绸 `hello` 柔光开屏 + 苹果控制中心三段工坊 + 四季推理滑条 + 模型头像与呼吸光圈 + 专属太浩极光花体图标 + 零冲突一键汉化 + 官方更新自动重装。**

---

## 效果预览

| v1.3.0 苹果控制中心三段工坊（实时特效舞台 & 开屏预览） | Apple 原生丝绸 `hello` 柔光开屏（6 套丝绸主题 + 自定义文字） |
| :---: | :---: |
| ![v1.3.0 苹果控制中心三段工坊](docs/assets/preview-v130-control-center.jpg) | ![Apple 原生丝绸 hello 6 套主题](docs/assets/preview-v130-hello-themes.jpg) |

| 内置「幻夜幽紫」毛玻璃预设 | 自定义本地 4K 壁纸（支持任意本地图片） |
| :---: | :---: |
| ![内置渐变预设预览](docs/assets/preview-preset.jpg) | ![自定义本地壁纸预览](docs/assets/preview-custom-wallpaper.jpg) |

---

## 核心特性

### 1. macOS Tahoe / iOS 26 液态玻璃主题与苹果控制中心工坊（v1.3.0 史诗级升级 ✨ · 原创 · 120fps）
- **macOS Tahoe 悬浮液态玻璃 + 深/浅双模式全适配（零 `backdrop-filter`，满帧 120fps）**：
  - 侧边栏升级为**悬浮圆角液态玻璃卡片**与 3 层空气感层级（常态无框、悬停浮现、选中点亮壁纸主色光条），全面适配 **深色模式** 与 **浅色晶透模式**；
  - **Raycast / macOS 级代码块**：代码块自动呈现 macOS 交通灯顶栏与磨砂玻璃质感；聊天输入气泡带 180ms 轻柔弹簧入场动效，`/` 指令与 `@` 提及自动补全弹层升级为高遮蔽自适应液态玻璃；
  - **AI 思考/输出动态呼吸反馈**：AI 生成回复时输入框边框与模型头像光圈同步进入柔和极光脉冲，答完自动静默；
  - **一体化自适应壁纸变色**：输入框双层聚焦光环、上下文进度条（支持切换「跟随四季滑条 / 跟随壁纸主色」）、弹窗、菜单与按钮自动提取壁纸主色动态着色；
  - 完整保留 `v2.38+ / v2.39+` 官方冬季飘雪、雪堆、结霜彩蛋与官方新版模型 Logo，并彻底修复 `v2.39.0` 顶栏拖动区拦截点击问题。
- **Apple 原生丝绸渐变 `hello` 零延迟开屏动画（v1.3.0 新增 🍏）**：
  - 直接接管 Antigravity 原生 `loadingOverlay`，冷启动零白屏无缝衔接，界面就绪后执行 `0.48s` 透明通道柔光缩放溶解转场；
  - 内置 **6 套 Apple 经典丝绸 Mesh 渐变主题**（蒙特雷紫魅、索诺玛晴海、文图拉落日、太浩极光、iMac 樱桃玫瑰、Pro 午夜钛金）+ 每次开机随机 + **自定义专属开屏文字**（留空即官方手写花体 `hello`）。
- **Apple 控制中心三段工坊（v1.3.0 重构 ✨）**：
  - 全新 **`🖼️ 壁纸` / `✨ 特效` / `🍏 开机`** 三段式控制中心，集成 **实时迷你特效舞台** 与 **实时迷你开屏预览卡**；
  - **深/浅模式自动绑定双壁纸**：分别记住你深色与浅色最爱的壁纸，切换系统明暗时自动无缝切换；
  - **全面板拖拽图片即换壁纸**、**一键「今日手气」🎲** 随机搭配套装、以及 **`Alt+X` 沉浸专注模式（Zen Mode）** 一键收起侧栏纯享对话；
  - **模型头像光圈风格大一统**：在 `✨ 特效` 中一键切换 `极光呼吸` / `跟随壁纸主色` / `简约静默`。
- **macOS 3D 自定义项目文件夹图标（v1.2.0 新增）**：
  - 侧边栏项目列表升级为 macOS 风格立体开合文件夹图标（跟随展开/收起状态动态切换）；
  - **右键点击任意文件夹图标**即可弹出液态玻璃选单，自由定制 **8 种主题色** 或 **24 种精选 Emoji 图标**，本地持久化保存。
- **左侧对话星轨增强（v1.2.0 新增）**：
  - **macOS Dock 级波浪磁吸放大**：鼠标沿左侧楼层圆点上下滑动时，呈现 120fps 纯 GPU 丝滑波浪放大与向右拱起动效；
  - **自动模型色点 + 右键金星钻收藏**：圆点自动同步对应轮次的模型专属色，右键任意圆点即可点亮发光金色菱星钻 ✦ 收藏重点楼层（重启不丢）。
- **底栏迷你四季上下文进度条（v1.2.0 新增）**：
  - 将官方右下角上下文/额度小圆圈升级为 **1:1 缩小版推理等级流光进度条**（带晶透星点、纯白游标球与自动左右避让的实时百分比），并随四季滑条配色自动变色。
- **支持任意本地图片**：JPG / PNG / WebP / GIF / AVIF 拖入或点击上传，通过 Electron 主进程本地壁纸库（`wallpapers/`）原画质持久化保存，重启不丢。
- **7 套精选渐变预设**：暗夜极光、深海晴空、幻夜幽紫、幽谷碧波、熔岩暮色、**丝绒酒红 / 丹霞绯红**，以及一键切回官方原版。
- **高可读性深色终端调色板**：内置 WCAG ≥ 4.55:1 高对比 xterm ANSI 16 色配色，开启壁纸时终端日志依然清晰锐利。
- **Apple macOS / iOS 级物理滑块 + 预烘焙静态画布渲染**：
  - 壁纸模糊（Blur）与亮度直接预烘焙至离屏 Canvas，**零实时 CSS `filter: blur()`**、**零聊天气泡/输入框 `backdrop-filter`**；
  - 3 层独立 GPU `will-change: opacity` 面板底漆板 + `translate3d` 物理滑块，拖动 4 根滑条全程满帧 120fps 丝滑；
  - **彻底告别老主题插件的「模型菜单点不动 / 卡死」Bug**：绝不篡改 `:root --background`、绝不触碰 `[data-base-ui-portal]` / `[role="menu"]` / `z-index: 99999` / `:has()`。

### 2. 模型头像与呼吸光圈展示（v1.1.0 原创重磅新增 ✨）
- **元素/品牌专属圆章与双层光圈**：每条 AI 回复顶部自动展示对应的模型圆章头像、完整模型名与推理档位胶囊，多模型混聊一目了然：
  - `Gemini 4 Neon` → **`Ne`**（霓虹紫青） · `Gemini 4 Argon` → **`Ar`**（靛蓝紫） · `Gemini 4 Hydrogen` → **`H`**（冰蓝青） · `Gemini 4 Carbon` → **`C`**（铂银石墨）
  - `Claude Opus` → **`Op`**（暖珊瑚橙） · `Claude Sonnet` → **`So`**（帝王琥珀金） · `Claude Haiku` → **`Hk`**（樱花玫瑰红）
  - `Gemini 3.8 Flash` → **`Fl`**（琥珀金） · `GPT-OSS` → **`G`**（翡翠绿） · `Orchestrator` → **`Or`**（棱镜紫粉）
- **120fps 旋转流光呼吸动效**：思考/生成中外圈呈现纯 GPU 旋转流光光圈 + `Thinking...` 柔和扫光；回复完成后自动收敛为静谧微光环，零后台动画耗电。
- **真实历史精准还原**：直接读取 React Fiber 中的 `generatorModel` 与实时模型目录，中途切换多个模型也不串台。

### 3. Apple 级 120fps 推理等级滑条 & 四季主题配色（v1.2.0 新增 ✨）
- 在模型选择菜单底部提供可视化的推理等级滑条（Low / Medium / High / Extra High 等档位），支持流光星空渐变视觉与高对比晶透粒子特效。
- **6 套四季 + 经典配色自由切换**（支持在模型菜单滑条下方一键点选，或在壁纸工坊面板切换，原版模式与壁纸模式均生效）：
  - `自动四季`（按月份自动切换）、`春 · 阳光嫩叶`、`夏 · 薄荷晴空`、`秋 · 枫叶暖珀`、`冬 · 寒冰初雪`、`经典 · 极光紫`。
- 深度性能优化：全 GPU `translate3d` 滑块 + 固定宽度 `clip-path` 揭示 + 抬手延迟提交 React 状态 + 临界阻尼弹簧回弹，并与汉化引擎物理隔离，拖动零掉帧。

### 4. 一键中文汉化（零冲突自动集成）
- 遵循原作者版权声明，本仓库**不二次打包分发**汉化源码；首次安装时自动从原作者官方 GitHub 仓库拉取原版，并在本机应用 2 行免疫补丁（跳过 `data-ag-localization-skip` 区域）与 `v2.38.0` 新增词条增量补齐，彻底消除汉化与滑条/壁纸之间的 DOM 冲突。

### 5. 防更新丢失 & 安全兜底机制
- **智能启动器**：通过桌面 `Antigravity (增强版)` 快捷方式启动；平时秒开，一旦检测到 Antigravity 官方自动升级了新版本，自动备份新版原版 `app.asar` 并重新注入全部四件套。
- **企业级安全校验**：每次写入前自动备份当前版本官方原版 `app.asar`，注入后执行 `node --check` 语法门禁 + 全部条目 SHA-256 逐字节完整性校验；任何一步异常都会**自动秒级回滚至官方原版**，绝不损坏软件。

---

## 环境要求

- **操作系统**：Windows 10 / 11 (x64)
- **Antigravity 客户端**：已安装官方 Windows 版（已实测支持 `v2.34.0` ~ `v2.39.0`，完整保留 `v2.38+` 冬季飘雪结霜彩蛋与官方新版模型 Logo）
- **运行环境**：
  - [Python 3.10+](https://www.python.org/)（已加入 PATH）
  - [Node.js 18+](https://nodejs.org/)（已加入 PATH）

---

## 快速开始（30 秒上手）

1. **下载本仓库**（`git clone` 或点击右上角 `Code → Download ZIP` 解压到任意不含中文特殊符号的目录）。
2. **双击运行 `agy_menu.bat`**，按提示操作：
   - 输入 **`1`**：一键装入全部 4 项增强并启动 Antigravity（首次运行会自动从 GitHub 拉取官方汉化组件）。
   - 输入 **`7`**：在桌面生成 **`Antigravity (增强版)`** 智能启动快捷方式。
3. **日常使用**：以后直接双击桌面的 **`Antigravity (增强版)`** 启动即可（也可将其拖入任务栏 / Nexus Dock）。

### 命令行用法

```bash
# 查看当前版本与 4 项增强状态
python agy_suite.py status

# 一键安装全部 4 项增强并启动 Antigravity
python agy_suite.py patch --launch

# 智能启动（已注入则秒开；若官方刚更新则自动重注入后启动）
python agy_suite.py launch

# 创建桌面智能启动快捷方式
python agy_suite.py setup-shortcut

# 一键还原当前版本的官方原版 app.asar
python agy_suite.py restore
```

---

## 官方更新后怎么办？

1. 正常允许 Antigravity 官方自动更新（或手动覆盖安装新版）；
2. 更新完如果弹出了英文原版窗口，先关掉它；
3. 双击桌面的 **`Antigravity (增强版)`**（或运行 `agy_menu.bat` 选 `2`），脚本会自动检测新版本并把四件套重新注入，**你的本地壁纸和参数全部保留**。

---

## 目录结构

```text
Antigravity-Suite/
├── agy_suite.py                 # 统一管理器、SHA-256 校验与智能启动器
├── agy_menu.bat                 # Windows 交互式一键菜单
├── launch_agy.vbs               # 静默无黑框智能启动包装器
├── apply_slider_inplace.cjs     # asar 原地补丁器（滑条 + 壁纸工坊 + 额度凭据）
├── mods/
│   ├── wallpaper/               # 原创 iOS 26 液态玻璃主题、自定义壁纸与 macOS 3D 文件夹（120fps）
│   ├── model-badge/             # 原创模型圆章头像与呼吸光圈模块
│   └── effort-slider/           # 深度优化 120fps 推理等级滑条（MIT）
├── wallpapers/                  # 你的本地自定义壁纸与配置文件目录
└── backups/                     # 自动生成的各版本官方 app.asar 原版备份
```

---

## 致谢与开源协议

本套件原创部分（自定义壁纸与主题工坊、四合一安全管理与智能启动框架）采用 **MIT License** 开源。

诚挚感谢以下优秀开源项目的作者与贡献者：
- **一键汉化**：[QingniaoDawn/Antigravity-YiJianHanHua](https://github.com/QingniaoDawn/Antigravity-YiJianHanHua)（按原作者版权声明，本仓库不二次分发其文件，安装时从官方仓库按需拉取）
- **推理等级滑条**：[LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider](https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider)（MIT License，本项目在其基础上进行了 120fps GPU 动画与零冲突隔离重构）
- **额度/速度仪表盘**：[ATtacK030130/antigrative-dashboard](https://github.com/ATtacK030130/antigrative-dashboard)（MIT License）

> **免责声明**：本项目为第三方社区增强工具，与 Google 无关。工具会自动备份原版 `app.asar` 并支持随时一键 `restore` 还原。
