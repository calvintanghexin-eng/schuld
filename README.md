# 《送终 · The Last Trade》— v1.1 完整创作工程包

基于 `xikhar/pixelcore`（零依赖 WebGL2 2D 延迟光照 + Radiance Cascades 全局光照引擎，480×270 原生像素分辨率）构建的冷硬写实叙事勘察短篇作品。本包已打包全部模块化源码、单文件发行版、学校艺术节 6 阶段递进资源包、原始底图/剧本文本、精选预览图与完整开发/打包脚本，解压至任意目录即可继续二次创作或直接离线运行。

## 核心特性（v1.1 终版）
- **双段独立开场演出**：动态风雪石桌静物标题页（`送 终 / THE LAST TRADE`）+ 霜花脏玻璃窗垂死苍蝇撞击滑落的独立全屏排版冷开场（`#opening-stage`）。
- **8 幕高精度透视与横版卷轴场景**（`baihui_game/scenes_art.js`）：
  1. `archive` — 一点透视地下物证室（蒸汽管道、双管荧光灯、铁皮卷宗柜群、接触遮蔽 AO 与地面倒影）
  2. `street_gate` — 760×270 卷轴拆迁街口（怠速推土机、三辆福利院白面包车、搬空无门死屋、污水坑倒影）
  3. `street_shops` — 840×270 卷轴老街深处（积雪屋檐冰棱、单根耷拉房檐老电线、电压不稳红蓝转灯、理发铺/磨刀铺/煤球店）
  4. `barber` — 一点透视白瓷砖理发铺（斑驳水银镜实时反射、五槽剃刀架、纤尘不染铸铁理发椅、墙角老周遗体）
  5. `sharpener` — 棺材式极窄黑木板磨刀铺（撕窗纸斜劈晨光柱、飞舞煤灰铁砂、十七把包报旧菜刀、老李与死白灰蜂窝煤炉）
  6. `coal` — 煤球店室内（齐胸高油乌蜂窝煤山、红砖白粉笔字、摇晃昏黄灯泡、柜台根残雪滴血、铁秤盘剃刀与老陈遗体）
  7. `backyard` — 700×270 卷轴荒废河滩雪地后院（封冻河面天光倒影、枯芦苇、三扇后门、绝不交叉的三行雪地脚印、石桌三茶缸）
  8. `trash` — 680×270 卷轴派出所大院终幕（双手抱证物筐出楼、铁栅栏外推土机黑烟推进、生锈食堂馊水铁皮桶、背影返屋落幕）
- **17 幅全屏动态光照特写 CG + 3 处交互解谜**（`baihui_game/cgs_art.js`、`baihui_game/cg_plates_data.js`）：
  - 含三具遗体逐像素描摹底图（`cg_corpse_zhou`、`cg_corpse_li`、`cg_corpse_chen`）及经典三段红闪频闪 + 红蓝转灯剧烈电压闪烁；
  - 含 3 个特写交互解谜：水银镜暗钩抽屉（`cg_barber_mirror`）、冰水盆折射照亮十七把菜刀（`cg_sharpener_knives`）、证物筐三器串联推理（`cg_deduction_crate`）。
- **单句呼吸断句 + 零重排逐字微颤引擎**（`baihui_game/story_data.js`、`baihui_game/ui_typewriter.js`）：
  - 全剧本按「至多一句一换」精修为 152 个单句节拍（保留原剧本 2972 字零删改）；
  - 中文避头尾标点分组、零行跳重排逐字显现，紧张时刻自动降速并触发逐字错相有机微颤。
- **全关节 IK 角色骨骼与手机横竖屏暗室适配**（`baihui_game/actors_rig.js`、`baihui_game/ui_layout.js`）：
  - 主角老警员、年轻协勤副手与审卷上级三套完整 IK 姿态（稳重步行步频 54 px/s）；
  - 手机竖屏满宽锐利缩放 + 上下暗室美术馆排版、紧凑横屏适配、触屏容错。
- **2D 光追无损性能加速**：已合入 `engine/gfx/` 10 个核心渲染通道与着色器无损优化，画质无损、性能大幅提升。

## 目录总览
- `baihui_game/` — **当前最新 v1.1 模块化游戏源码**（零外部依赖 ES Modules）
  - `index.html` — 入口页、标题页、独立冷开场、红闪/黑纱/移动端暗室样式与艺术节片尾 Cast
  - `main.js` — 主状态机、惰性烘焙与后台预热、卷轴相机、空间 `[ ◇ ]` 准星、点选自动寻路与解谜调度
  - `ui_typewriter.js` — 独立模块：零重排逐字显现、避头尾分组、三档紧张减速与微颤引擎
  - `ui_layout.js` — 独立模块：16:9 舞台矩形 CSS 变量同步、手机横竖屏切换与尸体经典红闪控制器
  - `story_data.js` — 至多一句一换精修剧本（152 节拍，含 CG 切镜、拟音、动作与紧张等级调度）
  - `scenes_art.js` — 8 个纵深/卷轴场景 G-buffer 烘焙定义
  - `cgs_art.js` / `cg_plates_data.js` — 17 幅全屏光照 CG 与三具遗体逐像素描摹底图数据
  - `actors_rig.js` — 三角色全姿态 `createBiped` IK 骨骼状态机
  - `palette.js` / `paint_kit.js` — Oklab 寒冬色板与透视/法线/AO 绘制原语
  - `audio_fx.js` — 纯 Web Audio 程序化拟音与寒风环境声场
  - `engine/` — 优化后的完整 WebGL2 2D 光照引擎源码
- `dist/` — **即开即玩的单文件离线 HTML 发行版**
  - `the-last-trade.html`（及兼容副本 `baihui.html`，已内联全部 157 个 ES 模块，双击即可在桌面/手机离线运行）
- `staged_packs/` — **学校艺术节 6 阶段递进迭代资源包（`01` → `06`）与 Agent 提示词指南**
  - `GUIDE_AND_PROMPTS.md` — 6 轮迭代说明与可直接复制的提示词
  - `01_engine_palette_and_blockout.zip` → `06_pacing_and_modular_refactor.zip`
- `references/` — **原始创作参考素材**（3 张遗体参考底图 + 原始剧本 `紧急插播新文本.txt`）
- `docs/` — 校准定稿剧本备份（`剧情文本_定稿.txt`）
- `showcase/` — 22 张全场景/CG/UI 展示截图 + v1.1 手机竖屏实测截图
- `backups/` — 光追优化前历史快照备份（`baihui_game_pre_opt/`、`the-last-trade_pre_opt.html`、`the-last-trade_v1_backup.tar.gz`）
- `skills/pixelcore/` — 完整本地开发服务器、单文件打包脚本与截图验证工具集

## 快速本地开发与重新打包（需 Node.js >= 18）
```bash
# 1. 启动本地开发预览服务器（支持 ?preview=street_gate&sub=1 等直达预览参数）
node skills/pixelcore/scripts/serve.mjs --port 8420 --root baihui_game

# 2. 修改 baihui_game/ 内任意模块后，一键重新打包为单文件离线 HTML
node skills/pixelcore/scripts/build-single.mjs baihui_game/index.html --out dist/the-last-trade.html --title "送终 · The Last Trade"
```

## 制作人员 / Cast
- **主创**：Tco3-
- **剧本**：Tco3-
- **图像参考**：nanobanana2.1
- **协助开发**：不愿透露姓名的哈基氖
