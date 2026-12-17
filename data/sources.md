# 数据来源与许可

本文件是数据许可的唯一事实源；新增数据集时必须在此登记。

## 随仓库分发

### `data/land-50m.json`

- **来源**：Natural Earth 1:50m land（<https://www.naturalearthdata.com/>），**公有领域**。
- **处理**：坐标量化为 0.05° 的整数对，去除连续重复点，按环（ring）存储；源数据没有跨 180° 经线的环。
- **规模**：1,407 个环、约 57,000 个点、约 563 KB。
- **用途**：陆壳/洋壳掩膜、4096×2048 球面纹理、点选时判断壳类型。
- **限制**：仅为地貌示意，不含国界、行政区、领海或任何领土表述；不是测量级海岸线。

### `data/plate-boundaries.json`

- **来源**：PB2002 板块边界模型（Bird, 2003），GeoJSON 集合来自
  [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)（Hugo Ahlenius / Nordpil 整理）。
- **许可**：**ODC-BY 1.0**（署名要求），完整声明见 [THIRD_PARTY.md](THIRD_PARTY.md)。
- **处理**：坐标量化到 0.01°，去除连续重复点；用 `PB2002_steps` 的
  OSR/CRB（离散）、SUB/OCB/CCB（汇聚）、OTF/CTF（转换）分类，计算每段长度；
  未重绘几何。
- **规模**：241 段、约 6,300 个点、约 120 KB。
- **限制**：分类取每段起点的最近 step 类别，边界转折处可能与最细的 step 分类略有差异；不是测量数据。

### `data/knowledge/sample.json`

- 仅用于演示知识条目的数据结构与分类字段，**不是权威资料**。
- 每条都带 `source` 字段，正式收录需替换为可核查来源。

### `data/plate-polygons.json`

- **来源**：PB2002 板块多边形（Bird, 2003），GeoJSON 集合来自
  [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)。
- **许可**：**ODC-BY 1.0**，完整声明见 [THIRD_PARTY.md](THIRD_PARTY.md)。
- **处理**：保留 51 个板块（10 个主要 + 41 个小板块），坐标量化到 0.1°，用于 3D/2D 板块面片、名称标签和详情平面轮廓；不作为测量数据。
- **规模**：约 110 KB。

### `data/terrain.jpg`

- **来源**：NOAA ETOPO1 1 弧分全球地形/海深模型（Ice Surface），经 ERDDAP `etopo180` 下载 0.25° 网格；NOAA/NCEI，公有领域。
- **处理**：0.25° 网格 → 分层设色 + 光照晕渲 → 2048×1024 JPEG（约 382 KB）；3D 作为受太阳光照的透明球面叠加，2D 作为半透明底图。
- **引用**：Amante, C. & Eakins, B. W. (2009), ETOPO1 1 Arc-Minute Global Relief Model, NOAA Tech. Memo. NESDIS NGDC-24.
- **限制**：降采样后仅用于示意，不是测量级 DEM；不含陆上行政边界。

### `data/earthquakes.json`

- **来源**：USGS Earthquake Catalog，M6.0+，1970-01-01 至 2026-12-10，静态快照 7,962 条。
- **许可**：USGS 公有领域。
- **字段**：经度、纬度、震级、深度、日期、地点。
- **限制**：仅为快照，不是实时目录；深源/浅源颜色用于视觉区分。

### `data/volcanoes.json`

- **来源**：Smithsonian Institution Global Volcanism Program, *Volcanoes of the World* (Holocene)，WFS 快照 1,209 座。
- **引用**：Global Volcanism Program (2025). *Volcanoes of the World* (v. 5.5.3). Smithsonian Institution. <https://doi.org/10.5479/si.GVP.VOTW5-2025.5.3>
- **许可**：Smithsonian GVP 使用条款，需保留引用；见 [THIRD_PARTY.md](THIRD_PARTY.md)。
- **字段**：名称、经纬度、海拔、类型、国家、最近喷发、摘要。
- **限制**：Holocene 列表，不等同于当前活动火山；部分年代为负值（公元前）。

### `data/faults.json`

- **来源**：GEM Global Active Faults（harmonized GeoJSON），2026 快照；筛选长度 ≥50 km，坐标简化。
- **许可**：CC BY-SA 4.0，需署名并以相同许可共享衍生数据；见 [THIRD_PARTY.md](THIRD_PARTY.md)。
- **字段**：名称、滑动类型、长度、倾角、滑动速率、目录、折线坐标。
- **限制**：不是完整断层目录；小断层被过滤，几何为简化结果。

### `data/seafloor-age.json`

- **来源**：EarthByte present-day seafloor age isochrons（Seton et al., 2020；GTS2012），Zenodo 6782543。
- **许可**：CC BY 4.0。
- **处理**：提取 0–180 Ma 等时线，经纬度校正为 lon/lat，简化折线；1,316 条。
- **限制**：等时线是年龄等值线，不是连续年龄栅格；不代表实测年龄。

### `data/currents.json`

- **来源**：NOAA Ocean Service / PMEL 主要表层洋流公开资料，整理为 20 条简化示意折线。
- **许可**：NOAA 公有领域；折线由 TerraShell 简化，不代表实测流场。
- **字段**：名称、暖/寒、海域、折线、说明。
- **限制**：仅用于全球尺度示意；方向为折线顺序，不能用于航行或流场计算。

### `data/knowledge/sample.json`（海洋地理分类，UI 显示为「海洋知识（示例）」）

- **来源**：公开地理常识示例；海沟、洋中脊、海山链、珊瑚礁、海域边界均为简化几何。
- **用途**：展示海洋知识分类、点/线/面几何与点击详情；正式收录需逐条核校来源。

### `public/current-field/`

- **来源**：HYCOM ESPC-D-V02 全球 1/12° 表层 U/V 分析/预报；NOAA HYCOM / NRL。
- **快照**：2026-12-14 12Z；降采样到 0.48°，750×355 网格，U/V int16 量化。
- **许可**：NOAA 公有领域；模型输出不是实测观测。
- **文件**：`manifest.json` + `hycom-2026-12-14.bin`，约 1 MB。
- **限制**：仅为单帧；没有时间轴、没有实时更新；后续 R2 数据源需提供同契约文件。

### `public/sst-field/`

- **来源**：NOAA OISST v2.1 日平均 0.25° AVHRR-only；NOAA/NCEI。
- **快照**：2026-12-10 – 2026-12-14，共 5 帧；降采样到 0.5°，720×360，SST int16 量化（0.01°C）。
- **许可**：NOAA 公有领域；preliminary 日分析，不是纯实时观测。
- **文件**：`manifest.json` + 5 个 `sst-2026-12-*.bin`，总计约 2.5 MB。

### `data/plate-content.json`

- **内容**：51 个板块（10 主要 + 41 小）的文献摘要（岩石圈/地壳、运动、边界、地质特征）。
- **来源**：USGS *This Dynamic Earth*、USGS 地震构造摘要、Bird (2003)、DeMets et al. (2010)、Argus et al. (2011) 等；每条内容在 `sources` 中列出具体链接。
- **限制**：为科普级摘要，不是系统综述；部分小板块的构造细节仍需专业文献校核。

### `data/plate-meta.json`

- **来源**：PB2002 板块多边形、`PB2002_poles.dat` 与常见公开面积资料。
- **处理**：10 个主要板块面积取常见近似值；41 个小板块面积由 PB2002 轮廓估算；相邻板块由边界 step 的 `PlateA/PlateB` 推导；欧拉极来自 `PB2002_poles`（太平洋板块为参考系，不显示运动）。
- **限制**：面积为量级参考，不是测绘成果；板块边界/运动为 PB2002 模型，不代表实时形变。

### `data/knowledge/plates.json` / `plates-small.json`

- 10 个主要构造板块 + 41 个小板块的简介、代表点、类型与边界说明。
- 参考 PB2002 板块模型（Bird, 2003）与公开地理资料；代表点与面积为常见近似值，不用于精确测量。
- 主要板块 10 个、小板块 41 个；点击面片/标记显示类型、面积、相邻板块、欧拉极与平面图。
- 小板块 33 条使用自动补充的面积/相邻板块摘要，少数常见小板块有单独简介；后续可逐条补充可核查资料。

## 计划接入（尚未分发）

| 数据 | 候选来源 | 许可状态 | 备注 |
|:--|:--|:--|:--|
| 官方标准地图 | 自然资源部标准地图服务 | 使用条款 + 审图号 | 不随仓库分发，由部署者接入 |
| 在线底图 | 天地图（CGCS2000） | 服务条款、配额 | 需要部署者自备 key |
| 气候带 / 人口 / 矿产 | 待定 | 待核实 | 须提供来源与年份 |

## 合规红线

- 不伪造审图号；`official` 视角缺少 `approvalNo` 时注册会直接失败。
- 不把 Natural Earth 或自绘边界包装成「中国标准地图」。
- 公开传播含国界的地图前，按所在地要求完成送审/资质；本项目不替代该流程。
- 坐标统一 WGS84；CGCS2000 可近似直接使用；GCJ-02 / BD-09 不得混入。
