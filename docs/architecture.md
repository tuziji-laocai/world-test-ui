# 架构

## 目录

```
terra-shell/
├─ src/
│  ├─ core/
│  │  ├─ app.ts        # 场景、相机、轨道、拾取、工具/图层/视角注册表
│  │  ├─ plugin.ts     # 插件契约、校验、排序
│  ├─ solar.ts      # 太阳直射点（NOAA 近似）
│  │  ├─ geo.ts        # 球面几何、陆地掩膜（无框架依赖）
│  │  ├─ texture.ts    # 陆壳/洋壳纹理（Canvas 2D）
│  │  ├─ events.ts     # 类型化事件总线
│  │  ├─ types.ts      # ToolPlugin / LayerPlugin / ToolHost
│  │  └─ viewpoint.ts  # 视角包与校验
│  ├─ plugins/         # 自动发现的 *.plugin.ts（内置、测距、边界、地形、地震、火山）
│  ├─ layers/          # graticule、plateBoundaries、plateOverlay、events、lineData
│  ├─ tools/           # builtin.ts、measure.ts
│  ├─ knowledge/       # 知识类型、校验、数据包 loader
│  ├─ plates/          # 板块 catalog、文献内容、边界分类、多边形
│  ├─ viewpoints/      # 示意视角包
│  ├─ ui/              # 布局、详情、板块弹窗/列表、插件 UI 插槽
│  └─ main.ts          # 启动、加载插件、绑定 UI
├─ templates/          # 工具/图层/视角/空白插件模板
└─ scripts/new-plugin.mjs
```

## 渲染

- 一个 `THREE.SphereGeometry` 共享给两个网格：
  - **背面半球**：`BackSide`，低透明度、`depthWrite: false`，`renderOrder = -1`；
  - **正面半球**：`FrontSide`，`depthWrite: true`，`renderOrder = 0`。
- 纹理由 `createLandCanvas` 生成：海洋半透明、陆地不透明。桌面用 4096×2048、窄屏 2048×1024；海岸线来自 50m 数据并只加很淡的描边。正面透明处能看到背面网格，得到「透出远侧大陆」的效果。
- 正面写入深度后，经纬网、板块边界、知识线/面、选中标记、测距弧线用更高的 `renderOrder` 绘制，并靠深度测试在转到背面时自动隐藏。
- 多边形填充先用 `ShapeGeometry` 三角化，再细分并把顶点投影回球面，避免大三角形穿进球体导致不可见、不可拾取。
- 球体材质是自定义 `ShaderMaterial`：按世界法线与太阳方向的点积混合昼夜颜色；太阳方向由直射点经球体当前旋转得到，因此拖动地球时昼夜面跟着地表走（便于查看，不是严格天体力学）。
- 太阳面板支持日期输入 + 时间滑块；以 200ms 为节拍推进模拟时间：`1×` 实时、`60×`（1 秒 = 1 分钟）、`600×`；时间精确到秒，支持播放/暂停、现在、对准太阳；跨午夜会自动更新日期。
- 相机距离由容器宽高比计算：`fitDistance = 1 / sin(limitingFov × 0.4)`，竖屏自动拉远。
- 拾取使用 `Raycaster` 命中正面网格，取交点的 `uv` 反算经纬度；壳类型由 `LandIndex.isLand` 判定。板块面片开启时，一个透明球面 `plateHit` 负责把点击反查为板块（标记和知识对象优先级更高）。

## 插件加载

```
src/plugins/*.plugin.ts
        │ import.meta.glob(eager)
        ▼
  src/plugins/index.ts ── validatePlugin() + dedupe ── sortPlugins(order, id)
        │
        ▼
  main.ts: plugin.setup({ app, ui })   // try/catch per plugin
        │
        ├─ app.registerTool / registerLayer / registerViewpoint
        └─ ui.addStageOverlay / addHeaderAction
```

- `main.ts` 不包含任何具体工具/图层/视角的注册。
- `templates/` 与 `scripts/new-plugin.mjs` 提供脚手架；生成的插件文件自动被发现。
- 单个插件抛错只记录日志，不阻断其它插件。

## 2D 降级

`main.ts` 先尝试 `GlobeApp`（WebGL）；构造失败或 URL 带 `?2d` 时动态加载 `FlatMapApp`，并用同一个 `MapBackend` 接口驱动工具栏、详情卡、图层与太阳面板。

- 等距圆柱投影；`normalizeLon` + 连续展开经度处理投影缝，绘制世界三份副本，避免跨缝多边形出现横条。
- 画布层：陆海、地形/海深、板块面片/名称、经纬网、PB2002 边界、知识点/线/面、地震/火山、按太阳方向生成的昼夜纹理、太阳与选中标记。
- 交互：拖拽平移、滚轮/双指缩放、双击放大；移动/选择/查询三工具；知识命中支持点、线、面。
- 与 3D 共用 `data/knowledge/*.json`、`subsolarPoint`、日期/时间/播放控制与详情构建。
- 右上角 3D / 2D 切换会先把当前太阳时间、图层、工具、速度写入 `sessionStorage`，再带 `?2d` 重新加载；返回时恢复这些状态。WebGL 不可用时 3D 按钮置灰。
- 限制：没有测距/标记编辑；没有 3D 倾斜；等高线为示意，不是真实 DEM。

## 板块详情

- **面片与标签**：3D 用 2048×1024 的等距圆柱 Canvas 纹理贴到 1.002 半径球面，主要板块用 Sprite 标签；2D 直接画在同一条 Canvas 上。颜色按主要/小板块区分，选中板块用金色高亮。
- **点击**：3D 的 `plateHit` 透明球面把任意板块区域点击反查为 `plateAt()`；2D 用点在多边形内判定。标记、知识线/面/边界优先于面片命中。
- **图层树**：每层带 `group`（底图/构造/自然/海洋/人文）、`source`、`license`、`updated`；UI 按组渲染，组标题支持三态开关，图例按可见图层动态生成。
- **新专题**：`terrain` 为 ETOPO1 半透明球面（自定义 shader 跟随太阳方向）；`earthquakes` 与 `volcanoes` 为 `THREE.Points`，拾取时用点索引映射到 `MapFeature`；`faults`、`seafloor-age` 为 `THREE.LineSegments`，按线段索引映射到 feature；2D 用同一份数据绘制圆点/折线。
- **可见性拾取**：`GlobeApp` 在图层可见性变化时重建 `pickables`，隐藏图层的标记/线段不再拦截点击。
- **懒加载**：`LayerInstance.setVisible()` 可返回 Promise；图层首次可见时动态 import 数据、构建几何，宿主在 Promise 完成后重建 `pickables`。2D `FlatMap` 用同名的 loader 在首次可见时加载。地形纹理、地震、火山、断层、洋壳年龄都不进入初始 bundle。
- **后续大数据**：整包 JSON 只适合当前规模；更大数据应按 bbox/zoom 分块（PMTiles/COG/瓦片），用 Worker 解析并缓存到 IndexedDB。
- **跨日期变更线**：线数据先归一化经度；3D 跳过跨界线段，2D 用连续展开 + 三份副本。
- **数据**：`data/plate-polygons.json` 保存 51 个板块轮廓；`data/plate-meta.json` 提供类型、面积、相邻板块与欧拉极；`data/plate-content.json` 提供 51 个板块（10 主要 + 41 小）的文献摘要；`data/knowledge/plates*.json` 提供代表点与简介。若某板块没有文献条目，modal 会回退到结构化摘要。
- **边界**：`data/plate-boundaries.json` 的 241 段带 `type`（divergent/convergent/transform）、`class`、`lengthKm`、`plateA/B`；3D/2D 按类型着色，点击弹出边界详情。
- **UI**：同一「构造板块」图层，主要/小板块不同标记；图层面板显示条目计数；「板块列表」支持搜索/筛选，选中后定位并打开详情。
- 平面图按板块中心展开经度，避免跨 180° 的轮廓断裂；等高线是高程场（分形噪声）在板块轮廓内裁剪后生成的示意，不来自真实 DEM。

## 数据流

```
pointer → GlobeApp → 拖拽轨道 / 射线命中
                    ├─ pickAt(): 标记/知识/边界 → plateHit 板块 → 球面 uv
                    ├─ hover → events('hover', point, feature) → 状态栏
                    └─ click → activeTool.onPointerUp(sample, host)
                                 ├─ sample.feature.details → 详情卡
                                 ├─ host.describePlace → 无 feature 时按壳类型
                                 ├─ host.setSelection → 标记
                                 └─ host.addOverlay → 工具覆盖层
```

## 扩展点

### 插件契约

```ts
interface TerraPlugin {
  id: string
  name: string
  apiVersion: 1
  order?: number
  setup(context: { app: GlobeApp; ui: UiHost }): void
}
```

细节见 [plugins.md](plugins.md)。

### ToolPlugin

```ts
interface ToolPlugin {
  id: string
  title: string
  hint: string
  cursor?: string
  plugin?: boolean
  onActivate?(host: ToolHost): void
  onDeactivate?(host: ToolHost): void
  onPointerDown?(sample: PointerSample, host: ToolHost): void
  onPointerUp?(sample: PointerSample, host: ToolHost): void
}
```

宿主负责拖拽旋转与缩放，工具只在「真实点击」（位移 < 4px）时收到 `onPointerUp`。`ToolHost` 提供 `pick`、`describePlace`、`setSelection`、`showDetails`、`addOverlay`、`setStatus`。

### LayerPlugin

```ts
interface LayerPlugin {
  id: string
  title: string
  defaultVisible?: boolean
  create(): { object: THREE.Object3D; dispose?(): void }
}
```

图层对象加入地球组，随球体旋转；`dispose` 负责释放几何体与材质。

### ViewpointPack

数据来源与合规信息：`source`、`disclaimer`、`approvalNo`（仅 official）、`notice`（维护者配置的变更提示）。注册时校验，`official` 缺审图号直接报错。

## 已知限制

- 无 WebGL 时只显示说明，2D 降级视图在 v0.2。
- 知识图层尚未接入；板块边界目前只区分「俯冲带 / 其它」，源 GeoJSON 未保留离散与转换类型。
- three.js 全量打包约 580 KB（gzip 150 KB），v0.3 再拆包。
- 工具插件与宿主同页运行，没有沙箱；只加载可信插件。
- 陆地轮廓为 50m 数据、0.05° 量化；比 110m 细，但仍是简化数据，不是测量级海岸线。
