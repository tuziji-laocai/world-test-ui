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
| 分组图层：底图 / 构造 / 自然 / 海洋 / 人文；父子三态开关、计数与来源提示 | 图层透明度、比例尺范围 |
| 大数据图层懒加载：首次开启才下载数据；初始 JS 约 413 KB（gzip 126 KB） | 瓦片/COG/PMTiles 级分区加载 |
| 地形/海深、USGS 地震 7,962、GVP 火山 1,209、GEM 断层 4,677、EarthByte 洋壳年龄 1,316、主要洋流 20、HYCOM 0.48° 流场、OISST 海表温度、海洋知识 7 | 实时流场时间轴、气候、人口等后续专题 |
| PB2002 板块边界：离散 / 汇聚 / 转换分色、动态图例、点击详情 | 超大区域的贴地渲染（当前填充略高于球面） |
| 知识数据包：点 / 线 / 面（山脉、沙漠、环太平洋带） | 更多真实数据与精确边界 |
| 构造板块：10 个主要 + 41 个小板块（同一图层） | 更多板块运动/应力数据 |
| 板块面片、主要板块名称、选中高亮、3D/2D 区域点击 | 板块面片的真实地形贴图 |
| 板块列表搜索/筛选、主要/小板块标记区分、图层计数 | 按板块过滤主图标记 |
| 面积、相邻板块、欧拉极运动；查看平面图 / 定位按钮 | 板块运动矢量箭头 |
| 51 个板块的文献摘要（10 主要 + 41 小） | 更系统的综述/定量资料 |
| 太阳直射点 + 昼夜分界 + 日期/时间选择 + 自动播放 | 时区切换、极地细节 |
| 板块详情窗口：平面轮廓 + 示意等高线 | 真实 DEM 等高线/定量高程 |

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
- **图层**：底部「图层」按钮打开分组面板；底图 / 构造 / 自然 / 海洋 / 人文可整组三态开关，单个图层可独立开关；图例随可见图层动态变化。
- **懒加载**：地震/火山/断层/洋壳年龄/地形首次开启时才下载数据或纹理；条目计数先显示，加载中会标记「加载中」，完成后自动重绘。
- **知识点**：开启分类后点击点位、线段或面，查看分类、几何类型、简介与来源。
- **地形/海深**：底图组开启后，叠加 ETOPO1 0.25° 降采样地形，3D 受昼夜光照，2D 作为半透明底图。
- **地震/火山**：构造组开启「地震」「火山」；地震为 USGS M6.0+ 1970–2026 静态快照，火山为 Smithsonian GVP Holocene 列表。点击点位查看震级/深度/日期或火山类型/海拔/最近喷发。
- **活动断层**：构造组开启「活动断层（主要）」，显示 GEM harmonized 断层中长度 ≥50 km 的 4,677 条；反冲/正断/走滑分色，点击看长度、倾角、滑动速率与目录。
- **洋壳年龄**：海洋组开启「洋壳年龄」，EarthByte 等时线按 0–10 / 10–33 / 33–66 / 66–100 / 100–150 / 150+ Ma 分色。
- **主要洋流**：海洋组开启「主要洋流」，20 条暖流/寒流示意线，2D 带箭头，3D 带锥形方向标；点击看海域和说明。
- **海洋知识（示例）**：海洋组收入 7 条海沟、洋中脊、海山链、珊瑚礁、马尾藻海等示例条目。
- **HYCOM 流场**：海洋组开启「HYCOM 流场」，加载 2026-12-10–14 的 5 个全球 0.48° 表层 U/V 快照；图层内提供数据时间下拉和播放，箭头按流速着色，点击海面可看流速/流向；数据为 HYCOM 分析/预报。
- **海表温度（SST）**：海洋组开启「海表温度」，加载 NOAA OISST 2026-12-10–14 的 5 个 0.5° 日平均快照，支持时间下拉和播放；颜色为 °C。
- **构造板块**：图层面板开启「构造板块」，显示 51 个板块半透明面片、主要板块名称和标记；点面片或标记查看类型、面积、相邻板块、欧拉极运动与平面图。
- **小板块**：41 个 PB2002 小板块（加勒比、科科斯、胡安·德富卡、斯科舍等）与主要板块放在同一个「构造板块」图层；小板块用青绿色小标记，详情里二级分类显示为「小板块/微板块」。
- **板块详情**：点板块面片或标记会弹出平面图、示意等高线和文献资料；等高线由程序生成，绿低暖高，**不是真实高程**。主要板块和小板块都支持。关闭弹窗后，信息卡上的「查看平面图」「定位到板块」可再次打开/聚焦。
- **板块列表**：图层面板右上角「板块列表」支持搜索、主要/小板块筛选，点击后定位并打开详情。
- **板块边界**：开启「板块边界」后，橙色=离散、蓝色=汇聚、绿色=转换；点击边界查看类型、级别、相邻板块与长度。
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
- 保留分组图层面板、地形/海深、地震/火山、经纬网、板块边界、知识图层与太阳直射点
- 保留选择/查询工具与详情卡；没有测距
- 与 3D 共用太阳日期/时间/播放控制和数据

## 板块视图

![3D 板块面片与名称](docs/assets/plates-3d.png)

- 3D 与 2D 都有半透明板块面片、主要板块名称、选中金色高亮
- 主要板块紫色大标记，小板块青绿色小标记；同属「构造板块」图层
- 点击面片或标记即可选中；图层面板显示「构造板块 51」「板块边界 241」等计数

![2D 板块面片](docs/assets/plates-2d.png)

![板块列表](docs/assets/plate-browser.png)

## 板块详情窗口

点击「构造板块」图层里的板块标记，会自动弹出详情窗口：

![板块详情](docs/assets/plate-detail.png)

- 左：PB2002 板块轮廓的平面图（等距圆柱，带经纬网）
- 右：程序生成的示意等高线，绿低暖高，**非真实高程**
- 关闭按钮 / 点背景 / `Esc` 都可以回到地图；3D 与 2D 通用
- 主要板块 10 个、小板块 41 个，合计 51 个板块轮廓，全部收在「构造板块」图层
- 详情卡给出类型、面积、相邻板块、欧拉极运动；面积中主要板块用常见近似值，小板块为轮廓估算
- PB2002 将印度和澳大利亚分列，本应用合并为「印度-澳大利亚板块」并在详情中注明

![选中板块与详情卡](docs/assets/plate-selected.png)

![小板块详情](docs/assets/plate-small.png)

## 图层树与专题图层

![分组图层面板](docs/assets/layer-groups.png)

图层现在按 **底图 / 构造 / 自然 / 海洋 / 人文** 分组：

- 组标题可展开 / 收起，默认只展开「底图」，避免一次铺开全部条目
- 组标题左侧是展开箭头，旁边是父级三态开关（全开 / 部分 / 全关）
- 子层缩进并带树状引导线；单个图层保留独立开关、条目计数和来源/许可提示
- 图例随可见图层动态变化：边界类型、震源深度、火山、断层、洋壳年龄、地形

![地形、地震、火山（3D）](docs/assets/layers-terrain-events-3d.png)

![地形、地震、火山（2D）](docs/assets/layers-terrain-events-2d.png)

![活动断层与洋壳年龄（3D）](docs/assets/layers-faults-age-3d.png)

![活动断层与洋壳年龄（2D）](docs/assets/layers-faults-age-2d.png)

## 海洋专题

海洋组现在有五层：

![海洋组图层](docs/assets/ocean-layers-panel.png)

- **洋壳年龄**：1,316 条 0–180 Ma 等时线，按年龄分 6 色
- **主要洋流**：20 条暖流/寒流简化示意线，暖流橙红、寒流蓝；2D 为平滑流线 + 重复箭头 + 主要流名称，3D 为管状流线 + 末端方向标 + 正面名称
- **HYCOM 流场**：0.48° 表层 U/V，5 帧，时间下拉/播放，点击采样流速流向
- **海表温度（SST）**：NOAA OISST 0.5° 日均，5 帧，时间下拉/播放
- **海洋知识（示例）**：7 条知识条目，覆盖马里亚纳海沟、汤加海沟、大西洋中脊、东太平洋海隆、夏威夷-皇帝海山链、大堡礁、马尾藻海；几何为简化示意，不是全球完整地貌数据

> 洋流为 NOAA 参考下的**简化示意折线**，不是实测流场；海洋知识条目同样是简化几何，正式数据需按资料核校。

## HYCOM 流场与海表温度

### HYCOM 流场

![HYCOM 流场时间选择](docs/assets/current-field-time.png)

![HYCOM 流场（3D）](docs/assets/current-field-3d.png)

![HYCOM 流场（2D）](docs/assets/current-field-2d.png)

- 数据：HYCOM ESPC-D-V02 全球 1/12° 表层流场，降采样到 0.48°
- 快照：2026-12-10 12Z – 2026-12-14 12Z，共 5 帧
- 网格：750 × 355，U/V 各 int16，单帧约 1 MB，总计约 5 MB
- 图层内时间下拉/播放只加载当前帧；帧有内存缓存
- 点击海面可采样该点流速、流向和数据时间
- 3D：球面箭头，按流速着色
- 2D：屏幕采样箭头，按流速着色
- 图层首次开启才加载 manifest 和二进制，不进入首屏

**不是实时观测**：HYCOM 是模型分析/预报；延迟、预报时长和精度以数据源为准。

### 海表温度（SST）

![SST（3D）](docs/assets/sst-field-3d.png)

![SST（2D）](docs/assets/sst-field-2d.png)

- 数据：NOAA OISST v2.1 日平均 0.25°，降采样到 0.5°
- 快照：2026-12-10 – 2026-12-14，共 5 帧，与 HYCOM 时间轴对齐
- 单帧约 0.5 MB
- 3D 半透明球面叠加，2D 半透明底图叠加
- 时间下拉/播放；图例动态显示 0/10/20/30°C
- 数据接口与 HYCOM 相同，只是单通道标量场

### 换数据源接口

当前实现走 `CurrentFieldSource` / `SstSource`：

```ts
interface CurrentFieldSource {
  loadManifest(): Promise<CurrentFieldManifest>
  loadFrame(manifest?: CurrentFieldManifest, time?: string): Promise<CurrentFieldFrame>
}
```

默认从 `public/current-field/`、`public/sst-field/` 读取。以后放 R2 只需设置：

```bash
VITE_CURRENTS_BASE=https://data.example.com/current-field/
VITE_SST_BASE=https://data.example.com/sst-field/
```

Manifest 已支持 `times` + `frames`，`loadFrame(manifest, time)` 按帧加载。后续 LOD、Worker 解码、GPU 粒子都接在字段接口上。

## 板块资料

10 个主要板块和 41 个小板块都补充了文献摘要，内容包括：

- 岩石圈/地壳类型
- 板块运动方向与量级
- 主要边界与地貌/构造特征
- 可点击的参考文献

![板块资料](docs/assets/plate-content.png)

文献清单见 [docs/references.md](docs/references.md)。

## 数据与合规

- 代码许可：**MIT**（见 [LICENSE](LICENSE)）。
- 陆地轮廓：Natural Earth 1:50m land（公有领域），量化到 0.05°，处理方式见 [data/sources.md](data/sources.md)。
- 地形/海深：NOAA ETOPO1（公有领域），0.25° 降采样生成 2048×1024 地形纹理；地震：USGS Earthquake Catalog（公有领域）；火山：Smithsonian GVP（使用条款/引用要求）；断层：GEM Global Active Faults（CC BY-SA 4.0）；洋壳年龄：EarthByte（CC BY 4.0）；洋流：NOAA Ocean Service / PMEL 主要表层流参考的简化示意折线；HYCOM 流场：NOAA HYCOM / NRL 公开数据，模型分析/预报；海表温度：NOAA OISST v2.1。
- 数据快照与许可详见 [data/sources.md](data/sources.md) 与 [data/THIRD_PARTY.md](data/THIRD_PARTY.md)。
- **大数据的边界**：当前懒加载仍是整包 JSON；若后续接入实测洋流、气候、人口等更大数据集，应改为 **按 bbox/zoom 分块**（PMTiles / COG / 瓦片），并用 Web Worker + IndexedDB 缓存。图层 API 已预留 `setVisible()` 异步入口。
- 板块边界：PB2002（Bird 2003），经 fraxen/tectonicplates 整理；离散/汇聚/转换及长度来自 PB2002_steps，欧拉极来自 PB2002_poles，**ODC-BY 1.0**；署名与许可见 [data/THIRD_PARTY.md](data/THIRD_PARTY.md)。
- 知识条目：`data/knowledge/*.json` 由 loader 自动发现，一级分类直接变成图层；示例数据仅用于演示，正式收录需提供可核查来源。
- 仓库**不包含**任何官方边界数据。正式部署时由部署者接入带审图号的官方标准地图/授权矢量数据，并自行承担合规责任。
- 示意图必须显著标注「非官方」，不得冒用审图号。
- 坐标：内部统一 WGS84 经纬度；CGCS2000 与 WGS84 基本一致可直接用；**不要**混入 GCJ-02 / BD-09，否则整体偏移。
- 公开地图的送审、互联网地图服务资质等要求，以主管部门规定为准。
- 板块面积：主要板块采用常见近似值，小板块由 PB2002 轮廓估算；等高线为程序生成示意，非测量数据。
- 板块资料为文献摘要，不替代原始论文；每张板块详情卡附有参考链接，汇总见 [docs/references.md](docs/references.md)。

## 路线图

见 [docs/roadmap.md](docs/roadmap.md)。近期：v0.2 分类知识图层、查询扩展、导入导出、2D 降级；v0.3 官方视角接入、插件拆包、i18n。板块边界已在 v0.2 首个迭代接入。

## 贡献

欢迎数据、文档、工具插件与渲染改进。先读 [CONTRIBUTING.md](CONTRIBUTING.md)，再开 issue 或 PR。

## License

MIT © TerraShell contributors
