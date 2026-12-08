# 数据格式

所有坐标使用 WGS84 经纬度：`lon ∈ [-180, 180]`，`lat ∈ [-90, 90]`。

## 陆地轮廓 `data/land-110m.json`

```json
{
  "kind": "terrashell-land",
  "version": 1,
  "scale": 0.1,
  "source": "Natural Earth 1:110m land (public domain); ...",
  "rings": [[lon, lat, lon, lat, "..."]]
}
```

- `rings` 中每项是扁平的整数对数组，实际坐标为 `值 × scale`。
- 每个环至少 3 个点；按偶奇规则填充，不要求首尾重复。
- 直接分发简化结果，不包含原始 GeoJSON。

## 板块边界 `data/plate-boundaries.json`

```json
{
  "kind": "terrashell-plate-boundaries",
  "version": 1,
  "source": "PB2002 (Bird 2003) via fraxen/tectonicplates",
  "license": "ODC-BY-1.0",
  "attribution": "Peter Bird (2003); Hugo Ahlenius, Nordpil",
  "segments": [
    { "kind": "subduction", "plateA": "NZ", "plateB": "PA", "points": [lon, lat, "..."] }
  ]
}
```

- `kind` 为 `subduction` 或 `boundary`（源数据只保留这两类）。
- `points` 是扁平的 `lon, lat` 序列，单位度；坐标为 0.01° 量化。
- 线段直连，不做大圆插值；数据已按 0.01° 采样，视觉误差可忽略。
- 许可与署名见 [THIRD_PARTY.md](../data/THIRD_PARTY.md)。

## 知识条目 `data/knowledge/*.json`

```json
{
  "version": 1,
  "entries": [
    {
      "id": "himalaya",
      "name": "喜马拉雅山脉",
      "categoryPath": ["自然地理", "地貌"],
      "location": { "lon": 86.9, "lat": 27.9 },
      "summary": "一句话说明",
      "source": "来源与获取日期",
      "tags": ["山脉"]
    }
  ]
}
```

- `categoryPath` 一级为分类（自然地理 / 人文地理 / 地勘 / 海洋地理 / 环境与灾害 / 天文地理），二级可自由扩展。一级分类会自动变成一个图层，颜色见 `src/knowledge/loader.ts`。
- 文件放在 `data/knowledge/*.json` 即被自动发现；`pnpm new:plugin knowledge <name>` 可生成模板。
- `source` 必填；没有可核查来源的条目不应合并。
- `location` 可选；区域类条目后续会引入几何字段（v0.2）。

## 视角包 `ViewpointPack`

```ts
{
  id: 'cn-official',
  label: '中国标准地图',
  scope: 'official',          // schematic | official | custom
  source: '自然资源部标准地图服务',
  approvalNo: 'GS(20xx)xxxx号', // official 必填，部署者提供
  disclaimer: '边界以官方标准地图为准',
  notice: ''                   // 数据变更时的提示文案，可空
}
```

- `official` 缺少 `approvalNo` 会在注册时抛错。
- `notice` 由维护者填写，触发于视角/边界数据变更；空字符串表示不提示。
- 视角包是「数据 + 声明」，不是「代码里的主张」；当前 v0.1 只注册了 `schematic` 示例。
