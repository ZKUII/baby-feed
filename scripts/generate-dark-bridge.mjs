#!/usr/bin/env node
/**
 * 扫描 app/ components/ lib/ 中实际使用的 Tailwind 颜色类，
 * 生成「暖夜」暗色桥接 CSS，写入 app/globals.css 的 DARK-BRIDGE 区块。
 *
 * 设计原则：
 * - 中性色（stone/gray/slate/zinc/neutral/white）按明度阶映射到 CSS token，含 /alpha；
 * - 深中性实心块（slate-800/900/950、gray-900）视为「深底/遮罩」，暗色下原样保留；
 * - 彩色浅底/浅边（50~300，含 /alpha）混成低亮度暖 tint；
 * - 彩色深色文字（600~900）提亮，500/400 向 light 偏移，保证夜间对比度；
 * - 彩色实心底（400~700）配白字，暗色下原样保留。
 *
 * 用法：node scripts/generate-dark-bridge.mjs [--dry]
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'

const ROOT = process.cwd()
const SCAN_DIRS = ['app', 'components', 'lib']
const TARGET = join(ROOT, 'app/globals.css')
const DRY = process.argv.includes('--dry')

const NEUTRAL = new Set(['stone', 'gray', 'slate', 'zinc', 'neutral'])
const FAMILY = {
  brand: { base: '#3b82f6', light: '#93c5fd' },
  blue: { base: '#3b82f6', light: '#93c5fd' },
  clay: { base: '#6366f1', light: '#a5b4fc' },
  sage: { base: '#6b9a7c', light: '#a6c9b3' },
  plum: { base: '#8f6f9d', light: '#c9b0d2' },
  orange: { base: '#f97316', light: '#fdba74' },
  amber: { base: '#f59e0b', light: '#fcd34d' },
  yellow: { base: '#eab308', light: '#fde047' },
  pink: { base: '#ec4899', light: '#f9a8d4' },
  rose: { base: '#f43f5e', light: '#fda4af' },
  red: { base: '#ef4444', light: '#fca5a5' },
  emerald: { base: '#10b981', light: '#6ee7b7' },
  green: { base: '#22c55e', light: '#86efac' },
  teal: { base: '#14b8a6', light: '#5eead4' },
  cyan: { base: '#06b6d4', light: '#67e8f9' },
  sky: { base: '#0ea5e9', light: '#7dd3fc' },
  blue: { base: '#3b82f6', light: '#93c5fd' },
  indigo: { base: '#6366f1', light: '#a5b4fc' },
  violet: { base: '#8b5cf6', light: '#c4b5fd' },
  purple: { base: '#a855f7', light: '#d8b4fe' },
  fuchsia: { base: '#d946ef', light: '#f0abfc' },
  lime: { base: '#84cc16', light: '#bef264' },
}

const DARK_SURFACE = '#111c2e'

const NEUTRAL_TOKEN = {
  bg: {
    50: '--surface-muted', 100: '--surface-sunken', 200: '--surface-deep',
    300: '--border-strong', 400: '--border-strong', 500: '--border-strong',
  },
  text: {
    50: '--foreground-subtle', 100: '--foreground-subtle', 200: '--foreground-subtle', 300: '--foreground-subtle',
    400: '--foreground-subtle', 500: '--foreground-muted', 600: '--foreground-soft',
    700: '--foreground-soft', 800: '--foreground', 900: '--foreground', 950: '--foreground',
  },
  border: {
    50: '--border-soft', 100: '--border-soft', 200: '--border-strong', 300: '--border-strong',
    400: '--border-strong', 500: '--border-strong',
  },
  ring: {
    100: '--border-strong', 200: '--border-strong', 300: '--border-strong',
    400: '--border-strong', 500: '--border-strong', 700: '--border-strong',
  },
  divide: { 50: '--border-soft', 100: '--border-soft', 200: '--border-soft', 300: '--border-strong' },
  from: { 50: '--surface-muted', 100: '--surface-sunken', 200: '--surface-deep' },
  to: { 50: '--surface-muted', 100: '--surface-sunken', 200: '--surface-deep' },
  via: { 50: '--surface-muted', 100: '--surface-sunken' },
  fill: { 50: '--surface-muted', 100: '--surface-sunken', 200: '--surface-deep' },
  stroke: { 50: '--border-soft', 100: '--border-soft', 200: '--border-strong', 300: '--border-strong' },
}

const WHITE_TOKEN = {
  bg: '--surface',
  border: '--border-soft',
  ring: '--border-strong',
  divide: '--border-soft',
  from: '--surface-muted',
  to: '--surface',
  via: '--surface-muted',
  fill: '--surface',
  stroke: '--border-strong',
}

const TINT_RATIO = {
  bg: { 50: 0.1, 100: 0.16, 200: 0.22, 300: 0.3 },
  border: { 50: 0.16, 100: 0.26, 200: 0.34, 300: 0.44 },
  ring: { 50: 0.2, 100: 0.3, 200: 0.36, 300: 0.44 },
  divide: { 50: 0.16, 100: 0.26, 200: 0.34, 300: 0.44 },
  from: { 50: 0.1, 100: 0.16, 200: 0.22, 300: 0.3 },
  to: { 50: 0.1, 100: 0.16, 200: 0.22, 300: 0.3 },
  via: { 50: 0.1, 100: 0.16, 200: 0.22 },
  fill: { 50: 0.12, 100: 0.18, 200: 0.24, 300: 0.32 },
  stroke: { 50: 0.16, 100: 0.26, 200: 0.34, 300: 0.44 },
}

/** 彩色文本 300~500 向 light 偏移的比例（暗色下提升对比度） */
const TEXT_MIX = { 300: 0.85, 400: 0.5, 500: 0.6 }
const TEXT_LIGHTEN_MIN = 600
/** 彩色边框/描边 600+ 向 light 偏移，避免暗底上看不见 */
const STROKE_MIX_MIN = 600
const STROKE_MIX = 0.55
/** 中性 bg 达到该深度即视为「深底/遮罩」，暗色下保持原样 */
const NEUTRAL_DARK_MIN = 600

const PROP = {
  bg: 'background-color',
  text: 'color',
  border: 'border-color',
  ring: '--tw-ring-color',
  divide: 'border-color',
  from: '--tw-gradient-from',
  via: '--tw-gradient-via',
  to: '--tw-gradient-to',
  fill: 'fill',
  stroke: 'stroke',
}

const hexToRgb = (hex) => {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
const toHex = (rgb) =>
  '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mixHex = (a, b, ratio) => {
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  return toHex([ar + (br - ar) * ratio, ag + (bg - ag) * ratio, ab + (bb - ab) * ratio])
}
const withAlpha = (hex, alpha) => {
  const [r, g, b] = hexToRgb(hex)
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')'
}
const tokenWithAlpha = (tokenName, alpha) =>
  'color-mix(in srgb, var(' + tokenName + ') ' + Math.round(alpha * 100) + '%, transparent)'

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, out)
    else if (['.tsx', '.ts', '.jsx', '.js'].includes(extname(full))) out.push(full)
  }
  return out
}

const TOKEN_RE = /((?:[a-z][a-z0-9-]*:)*)(bg|text|border|ring|divide|from|via|to|fill|stroke)(?:-[xytrbl])?-([a-z]+)(?:-(\d{2,3}))?(?:\/(\d{1,3}))?/g

const files = SCAN_DIRS.flatMap((d) => walk(join(ROOT, d)))
const found = new Map()

for (const file of files) {
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(TOKEN_RE)) {
    const raw = m[0]
    const variant = m[1]
    const util = m[2]
    const family = m[3]
    const shadeRaw = m[4]
    const alphaRaw = m[5]
    if (!family) continue
    const isNeutral = NEUTRAL.has(family)
    const isWhite = family === 'white'
    if (family === 'black') continue
    if (!isNeutral && !isWhite && !FAMILY[family]) continue
    if (!isWhite && shadeRaw === undefined) continue
    if (!found.has(raw)) {
      found.set(raw, {
        raw,
        variant,
        util,
        family,
        shade: shadeRaw ? Number(shadeRaw) : null,
        alpha: alphaRaw ? Number(alphaRaw) / 100 : null,
      })
    }
  }
}

const escapeClass = (cls) => cls.replace(/[:/[\].%()+]/g, (ch) => '\\' + ch)

const WARM_DARK_SURFACE = '#241d18'
const WARM_FAMILY = {
  ...FAMILY,
  brand: { base: '#f27457', light: '#f9a68f' },
  blue: { base: '#f97316', light: '#fdba74' },
  clay: { base: '#c08552', light: '#dcb18c' },
}
const WARM_LIGHT_PALETTES = {
  brand: {
    50: '#fff5ef', 100: '#ffe7da', 200: '#ffcab0', 300: '#f9a68f', 400: '#f5876b',
    500: '#f27457', 600: '#de5b3f', 700: '#bd472e', 800: '#953722', 900: '#7c2d12',
  },
  blue: {
    50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 300: '#fdba74', 400: '#fb923c',
    500: '#f97316', 600: '#ea580c', 700: '#c2410c', 800: '#9a3412', 900: '#7c2d12',
  },
  clay: {
    50: '#fbf4ea', 100: '#f6e6d3', 200: '#ecd0b4', 300: '#dcb18c', 400: '#cd9a6f',
    500: '#c08552', 600: '#a86c3f', 700: '#8a5a2b', 800: '#6e4622', 900: '#55361b',
  },
  slate: {
    50: '#fafaf9', 100: '#f5f5f4', 200: '#e7e5e4', 300: '#d6d3d1', 400: '#a8a29e',
    500: '#78716c', 600: '#57534e', 700: '#44403c', 800: '#292524', 900: '#1c1917', 950: '#0c0a09',
  },
}

const SUPPORTED_VARIANTS = new Set(['hover', 'focus', 'focus-visible', 'focus-within', 'active', 'disabled', 'placeholder', 'group-hover'])
const SUPPORTED_PSEUDO = {
  hover: ':hover', focus: ':focus', 'focus-visible': ':focus-visible', 'focus-within': ':focus-within',
  active: ':active', disabled: ':disabled', placeholder: '::placeholder',
}

function parseVariants(variant) {
  const parts = (variant || '').split(':').filter(Boolean)
  if (parts.some((part) => !SUPPORTED_VARIANTS.has(part))) return null
  let prefix = ''
  let suffix = ''
  for (const part of parts) {
    if (part === 'group-hover') prefix += '.group:hover '
    else suffix += SUPPORTED_PSEUDO[part]
  }
  return { prefix, suffix }
}

function selectorFor(scope, token, variants) {
  let selector = scope + ' ' + variants.prefix + '.' + escapeClass(token.raw) + variants.suffix
  if (token.raw.includes('divide-')) selector += ' > :not([hidden]) ~ :not([hidden])'
  return selector
}

const buildBody = (token, families, darkSurface) => {
  const util = token.util
  const family = token.family
  const shade = token.shade
  const alpha = token.alpha
  const prop = PROP[util]
  if (!prop) return null

  const isWhite = family === 'white'
  const isNeutral = NEUTRAL.has(family)

  if (isWhite) {
    if (util === 'text') return null
    const tokenName = WHITE_TOKEN[util]
    if (!tokenName) return null
    const value = alpha !== null ? tokenWithAlpha(tokenName, alpha) : 'var(' + tokenName + ')'
    return prop + ': ' + value + ';'
  }

  if (isNeutral) {
    if (util === 'bg' && shade !== null && shade >= NEUTRAL_DARK_MIN) return null
    const map = NEUTRAL_TOKEN[util]
    if (!map) return null
    const tokenName = map[shade]
    if (!tokenName) return null
    const value = alpha !== null ? tokenWithAlpha(tokenName, alpha) : 'var(' + tokenName + ')'
    return prop + ': ' + value + ';'
  }

  const fam = families[family]
  if (!fam) return null

  if (util === 'text') {
    if (shade === null) return null
    let value
    if (shade >= TEXT_LIGHTEN_MIN) value = fam.light
    else if (TEXT_MIX[shade] !== undefined) value = mixHex(fam.base, fam.light, TEXT_MIX[shade])
    else return null
    return prop + ': ' + (alpha !== null ? withAlpha(value, alpha) : value) + ';'
  }

  const isStrokeUtil = util === 'border' || util === 'ring' || util === 'divide' || util === 'stroke'

  if (isStrokeUtil && shade !== null) {
    if (shade >= STROKE_MIX_MIN) {
      const value = mixHex(fam.base, fam.light, STROKE_MIX)
      return prop + ': ' + (alpha !== null ? withAlpha(value, alpha) : value) + ';'
    }
    if (shade >= 400) {
      const value = fam.base
      return prop + ': ' + (alpha !== null ? withAlpha(value, alpha) : value) + ';'
    }
  }

  // 实心彩色底/渐变：暗色下保留原色（自带白字对比足够）
  if ((util === 'bg' || util === 'fill' || util === 'from' || util === 'via' || util === 'to') && shade !== null && shade >= 400) {
    if (alpha === null) return null
    return prop + ': ' + withAlpha(fam.base, alpha) + ';'
  }

  const ratioTable = TINT_RATIO[util]
  if (!ratioTable || shade === null) return null
  const ratio = ratioTable[shade]
  if (ratio === undefined) return null
  const mixed = mixHex(darkSurface, fam.base, ratio)
  const value = alpha !== null ? withAlpha(mixed, alpha) : mixed
  return prop + ': ' + value + ';'
}

const tokens = [...found.values()].sort((a, b) => a.raw.localeCompare(b.raw))

// 蓝粉主题暗色：:root[data-theme="dark"]
const darkRules = []
const skipped = []
for (const token of tokens) {
  const variants = parseVariants(token.variant)
  if (!variants) { skipped.push(token.raw + '  (' + token.util + ', variant)'); continue }
  const body = buildBody(token, FAMILY, DARK_SURFACE)
  if (!body) { skipped.push(token.raw + '  (' + token.util + ')'); continue }
  darkRules.push(selectorFor(':root[data-theme="dark"]', token, variants) + ' { ' + body + ' }')
}

// 暖色主题浅色：把蓝/粉方案里改成 blue / slate / brand / clay 的工具类映射回暖色板
const warmLightRules = []
for (const token of tokens) {
  const palette = WARM_LIGHT_PALETTES[token.family]
  if (!palette || token.shade === null) continue
  const variants = parseVariants(token.variant)
  if (!variants) continue
  const value = palette[token.shade]
  if (!value) continue
  const prop = PROP[token.util]
  if (!prop) continue
  const isGradientStop = token.util === 'from' || token.util === 'via' || token.util === 'to'
  const resolved = token.alpha !== null ? withAlpha(value, token.alpha) : value
  const body = prop + ': ' + (isGradientStop ? resolved + ' var(--tw-gradient-' + token.util + '-position)' : resolved) + ';'
  warmLightRules.push(selectorFor(':root[data-palette="warm"]:not([data-theme="dark"])', token, variants) + ' { ' + body + ' }')
}

// 暖色主题暗色：语义色/品牌色恢复旧暖色夜间的混色，中性色沿用 --foreground/--surface 令牌
const warmDarkRules = []
for (const token of tokens) {
  if (token.family === 'white' || NEUTRAL.has(token.family)) continue
  const variants = parseVariants(token.variant)
  if (!variants) continue
  let body = null
  const palette = WARM_LIGHT_PALETTES[token.family]
  const paletteValue = palette && token.family !== 'slate' && token.shade !== null ? palette[token.shade] : null
  if (paletteValue && token.shade >= 400 && (token.util === 'from' || token.util === 'via' || token.util === 'to')) {
    const resolved = token.alpha !== null ? withAlpha(paletteValue, token.alpha) : paletteValue
    body = '--tw-gradient-' + token.util + ': ' + resolved + ' var(--tw-gradient-' + token.util + '-position);'
  } else if (paletteValue && token.shade >= 400 && token.alpha === null && (token.util === 'bg' || token.util === 'fill')) {
    const prop = PROP[token.util]
    if (prop) body = prop + ': ' + paletteValue + ';'
  }
  if (!body) body = buildBody(token, WARM_FAMILY, WARM_DARK_SURFACE)
  if (!body) continue
  warmDarkRules.push(selectorFor(':root[data-palette="warm"][data-theme="dark"]', token, variants) + ' { ' + body + ' }')
}

const darkCss = darkRules.join('\n')
const warmCss = [warmLightRules.join('\n'), warmDarkRules.join('\n')].filter(Boolean).join('\n\n')

if (DRY) {
  console.log('tokens: ' + tokens.length + ', dark rules: ' + darkRules.length + ', warm light: ' + warmLightRules.length + ', warm dark: ' + warmDarkRules.length + ', skipped: ' + skipped.length)
  console.log('--- skipped ---')
  console.log(skipped.join('\n'))
} else {
  const file = readFileSync(TARGET, 'utf8')
  const start = '/* DARK-BRIDGE:START */'
  const darkEnd = '/* DARK-BRIDGE:END */'
  const warmStart = '/* WARM-BRIDGE:START */'
  const warmEnd = '/* WARM-BRIDGE:END */'
  const s = file.indexOf(start)
  const de = file.indexOf(darkEnd)
  if (s === -1 || de === -1) throw new Error('DARK-BRIDGE markers not found in app/globals.css')
  const ws = file.indexOf(warmStart)
  const we = file.indexOf(warmEnd)
  const tailStart = we !== -1 ? we + warmEnd.length : de + darkEnd.length
  const replacement =
    start + '\n' + darkCss + '\n' + darkEnd + '\n\n' +
    warmStart + '\n' + warmCss + '\n' + warmEnd
  writeFileSync(TARGET, file.slice(0, s) + replacement + file.slice(tailStart))
  console.log('wrote dark ' + darkRules.length + ' + warm light ' + warmLightRules.length + ' + warm dark ' + warmDarkRules.length + ' rules (' + skipped.length + ' skipped) into app/globals.css')
}
