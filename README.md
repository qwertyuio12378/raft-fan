# 浮筏余生 · Raft 同人自制版

一款原创素材的 3D 海上木筏生存小游戏（Raft 同人，非官方）。
一根钩爪、一块木筏，在无尽之海上活下去：打捞物资、扩建木筏、净化淡水、烤熟食物、赶走鲨鱼，登上小岛。

- 在线试玩：https://qwertyuio12378.github.io/raft-fan/
- Android 安装包：https://qwertyuio12378.github.io/raft-fan/raft-fan-v1.0.0.apk
- 版本：v1.0.0（versionCode 1，包名 `com.raftfan.survival`，Android 7.0+，横屏，完全离线）

## 画质与 3D 表现

- 基于 Three.js（WebGL2）实时渲染：ACES 色调映射、PCF 软阴影、玻璃/金属 PBR 材质质感
- 程序化天空着色器：太阳、月亮、星空、体积感流云、黄昏渐变；昼夜循环（一天 8 分钟）
- 海面着色器：四组正弦波顶点起伏、片元涟漪法线、菲涅尔反射、太阳高光、波峰白沫、小岛岸线浪花、距离雾
- 全部模型、贴图、音效由代码程序化生成（木筏地基三种破损形态、净水器、烤架、收集网、漂浮物、鲨鱼、棕榈树、岩石、作物、岛屿地形、第一人称工具模型）
- WebAudio 程序化环境声（海浪、风、海鸥、虫鸣）与 30+ 实时音效

## 玩法

| 系统 | 说明 |
| --- | --- |
| 打捞 | 钩爪对准海面漂浮物（木板 / 塑料 / 棕榈叶 / 废铁 / 塑料桶 / 物资箱）抛钩 |
| 建造 | 建造锤：木筏地基、收集网（自动拦截漂流物资）、净水器（烧燃料出淡水）、烤架（烤熟生食） |
| 生存 | 饱食度、水分、生命；生食有风险，烤熟更顶饱；断粮断水会持续掉血 |
| 钓鱼 | 编绳做鱼竿，对海面抛竿，鱼漂下沉时收杆 |
| 鲨鱼 | 鲨鱼会游来啃咬木筏边缘地基，连咬 3 次咬碎一块；靠 E 用木板修理，或做木矛把它捅跑（3 下） |
| 小岛 | 定期出现小岛沿侧方航道漂过，看准时机「靠岸停靠」；登岛砍棕榈树、采石、摘果、挖土豆甜菜、开物资箱，再「启航」 |
| 存档 | 每 8 秒自动存档，切后台 / 暂停也会保存；主菜单可「继续游戏」 |
| 画质 | 高 / 中 / 低三档 + 帧率过低时自动降低内部分辨率 |

## 操作

- 电脑：WASD / 方向键移动，鼠标视角（点击画面锁定），左键使用工具，E 互动，F 停靠 / 启航，1-4 切换工具，B 背包与制作，Esc 暂停
- 手机：左下摇杆移动，右侧滑动转视角，右下大按钮使用工具，右下互动按钮，底部快捷栏，右上背包 / 暂停

## 工程结构

```
index.html              单文件成品（游戏本体，已内联 Three.js 与全部代码）
raft-fan-v1.0.0.apk     Android 安装包（WebView 离线壳 + 同一份 index.html）
src/                    源码（config / textures / world / models / fx / audio / game / ui / main）
build.mjs               esbuild 打包并内联为单文件 index.html
android/                Android 壳工程（MainActivity.java、资源、图标、build_apk.sh）
tests/                  Playwright 无头自动化测试与截图脚本
```

## 重新构建

```bash
npm install          # three / esbuild / playwright-core
node build.mjs       # 生成 index.html
bash android/build_apk.sh   # 生成 raft-fan-v1.0.0.apk（需要 Android SDK 34 build-tools 与 JDK 17）
```
