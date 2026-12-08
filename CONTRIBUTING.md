# 贡献指南

感谢参与 TerraShell。这个项目同时维护**代码**与**地理知识数据**，两者都有明确规则。

## 开发环境

- Node 20.19+（推荐 22 LTS）
- pnpm 11

```bash
pnpm install
pnpm dev
pnpm test
pnpm typecheck
pnpm build
```

提交前请确保四条命令全部通过。CI 会在 Linux + Node 22 上重复执行。

## 代码约定

- TypeScript strict，不引入 `any` 逃生舱；纯几何/数据逻辑放在 `src/core` 并补测试。
- 渲染只依赖 three.js；`src/core/geo.ts`、`src/core/texture.ts` 之外的模块不要擅自引入新的运行时依赖。
- 新工具优先做成 `ToolPlugin`，不要往 `GlobeApp` 里加分支。
- 提交信息使用 Conventional Commits（`feat:`, `fix:`, `docs:`, `data:`, `chore:`）。

## 数据贡献

1. 坐标统一 WGS84 经纬度，范围 lon `[-180, 180]`、lat `[-90, 90]`。
2. 每条知识条目必须带 `source`，说明来源与获取日期；不能写「网上查的」。
3. 分类路径至少一级，例如 `["自然地理", "地貌"]`、`["地勘", "矿产"]`。
4. 新增数据文件后运行 `pnpm test`，校验器必须通过。
5. 大范围数据请附生成脚本与简化参数，便于复核。

## 边界与视角

- 仓库**不接收**未经授权的官方边界矢量数据，也不接收伪造的审图号。
- 需要官方视角时，请通过 `ViewpointPack` 接入部署者自备的授权数据；`official` 缺少 `approvalNo` 会在注册时直接报错。
- 示意数据必须在数据文件与界面中同时标注「非官方」，并说明来源。
- 涉及领土表述的争议，不在代码里写死结论；以所采用的官方标准数据为准，并在 PR 中附来源与适用范围。

## PR 检查清单

- [ ] `pnpm typecheck` / `pnpm test` / `pnpm build` 通过
- [ ] 新逻辑有测试，新数据通过校验
- [ ] 新增工具/图层走插件接口，未修改核心分支
- [ ] 数据来源、许可、免责声明齐全
- [ ] 更新了相关文档

## 行为准则

参与本项目即表示同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
