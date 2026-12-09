# TerraShell · 壳层地球

**透明地壳地球**：一个只显示陆壳与洋壳的 3D 球体，配「移动 / 选择 / 查询」工具，知识按地理学分类挂载。开源、模块化、可扩展。

![TerraShell 预览](docs/assets/terra-shell.png)

> TerraShell is an open, modular transparent-crust globe for geographic knowledge. It ships schematic crust data only; official boundary packs are supplied and authorised by the deployer.

**在线演示**：<https://tuziji-laocai.github.io/world-test-ui/> · **GitHub**：<https://github.com/tuziji-laocai/world-test-ui>

## 当前状态（v0.1 · v0.2 数据层推进中）

| 已具备 | 尚未实现 |
|:--|:--|
| 透明球壳，50m 海岸线 + 4K 纹理，远侧淡显 | 官方标准地图运行时接入 |
| 拖拽旋转、滚轮/双指缩放、双击放大、惯性 | WebGL 上下文丢失后的自动恢复 |
| 移动 / 选择 / 查询 + 测距插件 | 导入/导出、标记编辑 |
| WebGL 不可用时自动切到 2D 等距圆柱视图（也可 `?2d` 强制） | 2D 下的测距与编辑工具 |
| 经纬网 / 板块边界 / 知识分类图层，统一图层面板 | 板块面片与完整边界类型（离散/汇聚/转换） |
| PB2002 板块边界，俯冲带高亮 | 超大区域的贴地渲染（当前填充略高于球面） |
| 知识数据包：点 / 线 / 面（山脉、沙漠、环太平洋带） | 更多真实数据与精确边界 |
| 构造板块：10 个主要 + 41 个小板块（同一图层） | 板块面片与完整边界类型 |
| 太阳直射点 + 昼夜分界 + 日期/时间选择 + 自动播放 | 时区切换、极地细节 |
| 板块详情窗口：平面轮廓 + 示意等高线 | 真实高程/高程数据接入 |

## 快速开始

需要 **Node 20.19+**（推荐 22 LTS）与 **pnpm 11**。

```bash
pnpm install
pnpm dev        # 本地开发
pnpm test       # 单元测试
pnpm typecheck  # 类型检查
pnpm build      # 静态产物到 dist/
```

> 预览地址由 Vite 输出（默认 <http://localhost:5173>）。

## 操作

- **移动**：拖拽旋转、滚轮或双指缩放、双击放大；任何工具下拖拽都可旋转。
- **选择**：点击表面，落点标记并显示经纬度、壳类型、半球。
- **查询**：点击任意位置查看坐标与壳类型，不留下标记。
- **测距**（插件示例）：依次点击两点，绘制大圆航线，显示距离与初始方位。
- **图层**：底部「图层」按钮打开面板，开关经纬网、板块边界与知识分类。
- **知识点**：开启分类后点击点位、线段或面，查看分类、几何类型、简介与来源。
- **构造板块**：图层面板开启「构造板块」，点紫色标记查看欧亚、太平洋、非洲等 10 个主要板块的类型、面积与边界简介。
- **小板块**：41 个 PB2002 小板块（加勒比、科科斯、胡安·德富卡、斯科舍等）与主要板块放在同一个「构造板块」图层；详情里二级分类显示为「小板块」。
- **板块详情**：点板块标记会弹出平面图和示意等高线；等高线由程序生成，绿低暖高，**不是真实高程**。主要板块和小板块都支持。
- **太阳直射点**：左上角面板显示直射经纬度（精确到秒）；日期框可选任意一天，滑块调时刻；「播放」按速度自动推进（默认实时，可选 60× / 600×）；「现在」「对准」随时对齐。
- `1`–`4` 切换工具，`Esc` 关闭图层面板或清除选择。

## 设计要点

- **清晰度**：Natural Earth 1:50m 陆地轮廓、桌面 4096×2048 纹理；滚轮向上放大（已修复之前反向缩放的问题）。
- **球壳透明**：正面球体在透明处写入深度，背面半球以低透明度先绘制，因此能透出远侧大陆，同时远侧标注会被正确遮挡。
- **地壳与领土分开**：底图是陆壳/洋壳（地质概念）；边界与领土表述属于独立 `ViewpointPack`，代码不内置任何主张。
- **数据与代码分离**：陆地轮廓、知识条目、视角包都是 JSON/TS 数据，新增内容不改渲染内核。
- **工具即插件**：内置工具与第三方工具走同一 `registerTool`；工具栏由注册表生成。

## 扩展点

- `ToolPlugin`：指针状态机 + 覆盖层，读写选择、详情卡与状态栏。
- `LayerPlugin`：返回一个 `THREE.Object3D` 图层，默认可见性与释放由宿主处理。
- `ViewpointPack`：来源、免责声明、审图号与提示文案；`official` 缺审图号会直接报错。
- `UiHost`：`addStageOverlay` / `addHeaderAction` 两个插槽。

所有贡献都从 `src/plugins/*.plugin.ts` 注册，接口与示例见 [docs/plugins.md](docs/plugins.md)。

## 插件与模板

新增工具、图层、视角或 UI 元素，只需要在 `src/plugins/` 放一个 `*.plugin.ts`：Vite 会自动发现，`main.ts` 不用改。

```bash
pnpm new:plugin tool aurora          # 生成一个工具
pnpm new:plugin layer shipping       # 生成一个图层
pnpm new:plugin viewpoint my-map     # 生成一个视角包
pnpm new:plugin blank scratch        # 空插件
pnpm new:plugin knowledge my-topic   # 知识数据包（JSON）
```

插件按 `order` 排序加载，单个插件失败不会影响其它插件。模板在 `templates/`，完整接口见 [docs/plugins.md](docs/plugins.md)。

## 2D 降级视图

WebGL 不可用时，页面自动切换到 Canvas 2D 的等距圆柱世界地图。**右上角有 3D / 2D 切换**，也可以手动打开 `?2d` 强制查看；切换会保留当前太阳时间、图层、工具与播放速度。

![2D 降级视图](docs/assets/terra-flat.png)

- 拖拽平移、滚轮/双指缩放、双击放大
- 保留经纬网、板块边界、知识图层、图层面板与太阳直射点
- 保留选择/查询工具与详情卡；没有测距
- 与 3D 共用太阳日期/时间/播放控制和数据

## 板块详情窗口

点击「构造板块」图层里的板块标记，会自动弹出详情窗口：

![板块详情](docs/assets/plate-detail.png)

- 左：PB2002 板块轮廓的平面图（等距圆柱，带经纬网）
- 右：程序生成的示意等高线，绿低暖高，**非真实高程**
- 关闭按钮 / 点背景 / `Esc` 都可以回到地图；3D 与 2D 通用
- 主要板块 10 个、小板块 41 个，合计 51 个板块轮廓，全部收在「构造板块」图层

![小板块详情](docs/assets/plate-small.png)

## 数据与合规

- 代码许可：**MIT**（见 [LICENSE](LICENSE)）。
- 陆地轮廓：Natural Earth 1:50m land（公有领域），量化到 0.05°，处理方式见 [data/sources.md](data/sources.md)。
- 板块边界：PB2002（Bird 2003），经 fraxen/tectonicplates 整理，**ODC-BY 1.0**；署名与许可见 [data/THIRD_PARTY.md](data/THIRD_PARTY.md)。
- 知识条目：`data/knowledge/*.json` 由 loader 自动发现，一级分类直接变成图层；示例数据仅用于演示，正式收录需提供可核查来源。
- 仓库**不包含**任何官方边界数据。正式部署时由部署者接入带审图号的官方标准地图/授权矢量数据，并自行承担合规责任。
- 示意图必须显著标注「非官方」，不得冒用审图号。
- 坐标：内部统一 WGS84 经纬度；CGCS2000 与 WGS84 基本一致可直接用；**不要**混入 GCJ-02 / BD-09，否则整体偏移。
- 公开地图的送审、互联网地图服务资质等要求，以主管部门规定为准。

## 路线图

见 [docs/roadmap.md](docs/roadmap.md)。近期：v0.2 分类知识图层、查询扩展、导入导出、2D 降级；v0.3 官方视角接入、插件拆包、i18n。板块边界已在 v0.2 首个迭代接入。

## 贡献

欢迎数据、文档、工具插件与渲染改进。先读 [CONTRIBUTING.md](CONTRIBUTING.md)，再开 issue 或 PR。

## License

MIT © TerraShell contributors
