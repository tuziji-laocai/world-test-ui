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
- **处理**：坐标量化到 0.01°，去除连续重复点；按源数据 `Type` 分为
  `subduction`（俯冲带）与普通 `boundary` 两类，未重绘几何。
- **规模**：241 段、约 6,300 个点、96 KB。
- **限制**：源 GeoJSON 只保留了「俯冲带 / 其它」两类，无法据此区分离散与转换边界。

### `data/knowledge/sample.json`

- 仅用于演示知识条目的数据结构与分类字段，**不是权威资料**。
- 每条都带 `source` 字段，正式收录需替换为可核查来源。

### `data/plate-polygons.json`

- **来源**：PB2002 板块多边形（Bird, 2003），GeoJSON 集合来自
  [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)。
- **许可**：**ODC-BY 1.0**，完整声明见 [THIRD_PARTY.md](THIRD_PARTY.md)。
- **处理**：仅保留知识包中的 10 个主要板块，坐标量化到 0.1°，用于板块详情窗口的平面轮廓；不作为测量数据。
- **规模**：约 69 KB。

### `data/knowledge/plates.json`

- 10 个主要构造板块的简介、代表点、类型与常见近似面积。
- 参考 PB2002 板块模型（Bird, 2003）与公开地理资料；代表点与面积为常见近似值，不用于精确测量。
- 点击标记显示板块类型、面积与边界简介。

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
