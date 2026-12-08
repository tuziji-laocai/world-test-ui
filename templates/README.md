# 插件模板

`src/plugins/` 下的每个 `*.plugin.ts` 都会被 Vite 的 `import.meta.glob` 自动发现；**不要改 `main.ts`**。

## 一键生成

```bash
pnpm new:plugin tool aurora          # 一个工具
pnpm new:plugin layer shipping       # 一个图层
pnpm new:plugin viewpoint my-map     # 一个视角包
pnpm new:plugin blank scratch        # 空插件
```

生成器把模板复制到 `src/plugins/<name>.plugin.ts`，替换 `__ID__` / `__NAME__`。
`pnpm dev` 或 `pnpm build` 时自动加载。

## 模板位置

```
templates/
├─ tool/example.plugin.ts
├─ layer/example.plugin.ts
├─ viewpoint/example.plugin.ts
└─ blank/example.plugin.ts
```

模板本身不参与编译；生成后才会进入 `src/` 并接受类型检查。

## 约定

- 唯一 id 使用点分层级：`tool.xxx`、`layer.xxx`、`viewpoint.xxx`、`local.xxx`。
- `order` 越小越先执行；内置插件是 `0`，示例工具 `10`，图层 `20`，视角 `30`。
- `apiVersion` 目前固定为 `1`；破坏性改动才会升级。
- 一个插件失败会被捕获并记录，不影响其它插件。
- 插件与宿主同页执行，没有沙箱：只加载可信代码。
