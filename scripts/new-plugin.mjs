#!/usr/bin/env node
/**
 * Copy a plugin template into src/plugins and replace __ID__ / __NAME__.
 *
 *   pnpm new:plugin tool aurora
 *   pnpm new:plugin layer shipping-lanes
 *   pnpm new:plugin viewpoint my-boundaries
 *   pnpm new:plugin blank scratch
 *
 * The file is auto-discovered by src/plugins/index.ts; main.ts is never edited.
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const prefixes = { tool: 'tool', layer: 'layer', viewpoint: 'viewpoint', blank: 'local' }

const [kind, ...rest] = process.argv.slice(2)
const rawName = rest.join(' ').trim()
if (!prefixes[kind] || !rawName) {
  console.error('用法: pnpm new:plugin <tool|layer|viewpoint|blank> <英文名>')
  console.error('示例: pnpm new:plugin tool aurora')
  process.exit(1)
}

const slug = rawName
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
if (!slug) {
  console.error('名称里至少要有一个英文字母或数字，例如 "aurora"。')
  process.exit(1)
}

const template = path.join(root, 'templates', kind, 'example.plugin.ts')
const target = path.join(root, 'src', 'plugins', `${slug}.plugin.ts`)
if (existsSync(target)) {
  console.error(`已存在: ${path.relative(root, target)}`)
  process.exit(1)
}

const id = `${prefixes[kind]}.${slug}`
const source = await readFile(template, 'utf8')
const output = source.replaceAll('__ID__', id).replaceAll('__NAME__', rawName)
await writeFile(target, output)

console.log(`已创建 ${path.relative(root, target)}`)
console.log(`插件 id: ${id}`)
console.log('下一步: pnpm dev；文件会被 src/plugins/index.ts 自动发现，不需要改 main.ts。')
