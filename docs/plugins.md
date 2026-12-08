# 插件与模板

TerraShell 的扩展只有一种方式：**在 `src/plugins/` 放一个 `*.plugin.ts` 文件**。

`src/plugins/index.ts` 用 `import.meta.glob('./*.plugin.ts', { eager: true })` 自动发现、按 `order` 排序，`main.ts` 只负责校验并依次执行 `setup()`。因此新增工具、图层、视角、UI 元素都不需要改主程序。

## 最小插件

```ts
import { definePlugin } from '../core/plugin'

export default definePlugin({
  id: 'local.hello',
  name: 'Hello',
  apiVersion: 1,
  order: 100,
  setup({ app, ui }) {
    // app: GlobeApp；ui: addStageOverlay / addHeaderAction
  },
})
```

约定：

| 字段 | 规则 |
|:--|:--|
| `id` | 小写、点分层级：`tool.xxx`、`layer.xxx`、`viewpoint.xxx`、`local.xxx` |
| `name` | 显示名，必填 |
| `apiVersion` | 目前固定 `1` |
| `order` | 越小越先执行；内置 `0`，工具 `10`，图层 `20`，视角 `30`，自由插件 `100` |
| `setup` | 注册贡献；抛错会被捕获，不影响其它插件 |

## 一键生成

```bash
pnpm new:plugin tool aurora
pnpm new:plugin layer shipping-lanes
pnpm new:plugin viewpoint my-boundaries
pnpm new:plugin blank scratch
```

模板在 `templates/`，生成器在 `scripts/new-plugin.mjs`。生成后的文件自动进入 `src/plugins/`，`pnpm dev` 即可看到。

## 工具

```ts
import { definePlugin } from '../core/plugin'
import type { ToolPlugin } from '../core/types'

const tool: ToolPlugin = {
  id: 'tool.aurora',
  title: '极光',
  hint: '点击查看',
  cursor: 'crosshair',
  onPointerUp(sample, host) {
    if (sample.lonLat) host.showDetails({ title: '极光', kind: 'tool', rows: [] })
  },
}

export default definePlugin({
  id: 'tool.aurora',
  name: '极光',
  apiVersion: 1,
  order: 10,
  setup({ app }) { app.registerTool(tool) },
})
```

工具栏、快捷键和详情卡由宿主统一处理，插件不碰 DOM 也能工作。

## 图层

```ts
const layer: LayerPlugin = {
  id: 'layer.shipping',
  title: '航线',
  defaultVisible: false,
  create() {
    const object = new THREE.Group()
    return { object, dispose() { /* 释放几何体/材质 */ } }
  },
}
```

`create()` 返回的 `object` 会加入地球组，随球体旋转；`defaultVisible` 决定默认开关，底部图层条会自动出现。

## 视角包

```ts
app.registerViewpoint({
  id: 'viewpoint.my-map',
  label: '我的地图',
  scope: 'schematic',
  source: '数据来源',
  disclaimer: '非官方示意',
})
```

`scope: 'official'` 必须提供 `approvalNo`，否则注册直接报错。

## UI 插槽

```ts
setup({ ui }) {
  const badge = document.createElement('span')
  badge.textContent = '实验功能'
  ui.addHeaderAction(badge)

  const overlay = document.createElement('div')
  overlay.className = 'my-overlay'
  ui.addStageOverlay(overlay)
}
```

两者都返回 disposer，便于将来热替换时清理。

## 数据插件

v0.2 之后，知识条目会以 `data/knowledge/*.json` 的形式被一个 loader 插件读取并注册为图层；格式见 [data-format.md](data-format.md)。在 loader 就绪前，新增数据请先按该格式提交。

## 测试与隔离

```bash
pnpm typecheck
pnpm test
pnpm build
```

- `validatePluginSet` 检查 id、apiVersion、重复项与 `setup`。
- 单个插件抛错只记录日志，不阻断其它插件。
- 插件与宿主同页执行，没有沙箱；只加载可信代码。
