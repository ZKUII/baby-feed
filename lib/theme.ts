/**
 * 主题偏好的纯函数与常量（Web 头部内联脚本、客户端组件与测试共用）。
 *
 * 两个独立维度：
 * - 明暗：html[data-theme="light" | "dark"]，偏好 light / dark / system；
 * - 配色：html[data-palette="blue-pink" | "warm"]，单按钮在蓝粉与暖色之间切换。
 */
export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type ResolvedTheme = 'light' | 'dark'

export const COLOR_PALETTES = ['blue-pink', 'warm'] as const
export type ColorPalette = (typeof COLOR_PALETTES)[number]

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system'
export const DEFAULT_COLOR_PALETTE: ColorPalette = 'blue-pink'
export const THEME_STORAGE_KEY = 'baby-feed-theme'
export const PALETTE_STORAGE_KEY = 'baby-feed-palette'
export const THEME_CHANGE_EVENT = 'baby-feed:theme-change'
export const PALETTE_CHANGE_EVENT = 'baby-feed:palette-change'
export const SYSTEM_THEME_QUERY = '(prefers-color-scheme: dark)'

export const COLOR_PALETTE_LABELS: Record<ColorPalette, string> = {
  'blue-pink': '蓝粉',
  warm: '暖色',
}

/** 浏览器/系统 UI（theme-color）按配色与明暗组合取值 */
export const PALETTE_THEME_COLORS: Record<ColorPalette, Record<ResolvedTheme, string>> = {
  'blue-pink': { light: '#f0f9ff', dark: '#0b1220' },
  warm: { light: '#fffbf5', dark: '#1a1512' },
}
export const THEME_COLORS: Record<ResolvedTheme, string> = PALETTE_THEME_COLORS[DEFAULT_COLOR_PALETTE]

/** 浏览器标签页 / PWA 图标按配色主题取值 */
export const PALETTE_ICON_PATHS: Record<ColorPalette, { svg: string; ico: string }> = {
  'blue-pink': { svg: '/icon.svg?v=10', ico: '/favicon.ico?v=10' },
  warm: { svg: '/icon-warm.svg?v=1', ico: '/favicon-warm.ico?v=1' },
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

export function parseThemePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : DEFAULT_THEME_PREFERENCE
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  return preference === 'system' ? (systemPrefersDark ? 'dark' : 'light') : preference
}

/** 单按钮循环切换顺序：浅色 → 暗色 → 跟随系统 */
export const THEME_PREFERENCE_ORDER: readonly ThemePreference[] = THEME_PREFERENCES

export function nextThemePreference(current: ThemePreference): ThemePreference {
  const index = THEME_PREFERENCE_ORDER.indexOf(current)
  return THEME_PREFERENCE_ORDER[(index + 1) % THEME_PREFERENCE_ORDER.length]
}

export function isColorPalette(value: unknown): value is ColorPalette {
  return value === 'blue-pink' || value === 'warm'
}

export function parseColorPalette(value: unknown): ColorPalette {
  return isColorPalette(value) ? value : DEFAULT_COLOR_PALETTE
}

/** 配色按钮在蓝粉与暖色之间循环 */
export function nextColorPalette(current: ColorPalette): ColorPalette {
  return current === 'warm' ? 'blue-pink' : 'warm'
}

export function themeColorFor(palette: ColorPalette, theme: ResolvedTheme): string {
  return PALETTE_THEME_COLORS[palette][theme]
}

/**
 * 在首帧渲染前写入 html[data-theme] 与 html[data-palette]，避免主题/配色闪烁。
 * 逻辑与 lib/theme-client.ts 的读取与解析保持一致。
 */
export function buildThemeInitScript() {
  const key = JSON.stringify(THEME_STORAGE_KEY)
  const paletteKey = JSON.stringify(PALETTE_STORAGE_KEY)
  const query = JSON.stringify(SYSTEM_THEME_QUERY)
  const cool = JSON.stringify(PALETTE_ICON_PATHS['blue-pink'])
  const warm = JSON.stringify(PALETTE_ICON_PATHS.warm)
  const coolColors = JSON.stringify(PALETTE_THEME_COLORS['blue-pink'])
  const warmColors = JSON.stringify(PALETTE_THEME_COLORS.warm)
  return `(function(){var dark=false,palette='blue-pink';try{var p=localStorage.getItem(${key});var system=window.matchMedia&&window.matchMedia(${query}).matches;dark=p==='light'?false:p==='dark'?true:Boolean(system)}catch(e){dark=Boolean(window.matchMedia&&window.matchMedia(${query}).matches)}try{var c=localStorage.getItem(${paletteKey});if(c==='warm'||c==='blue-pink')palette=c}catch(e){}document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.dataset.palette=palette;var sync=function(){var paths=palette==='warm'?${warm}:${cool};var colors=palette==='warm'?${warmColors}:${coolColors};var links=document.querySelectorAll('link[rel="icon"]');for(var i=0;i<links.length;i++){var l=links[i];var h=(l.getAttribute('type')||'').indexOf('svg')>=0||(l.getAttribute('href')||'').indexOf('.svg')>=0?paths.svg:paths.ico;if(l.getAttribute('href')!==h)l.setAttribute('href',h)}var metas=document.querySelectorAll('meta[name="theme-color"]');for(var j=0;j<metas.length;j++){var m=metas[j];var c=dark?colors.dark:colors.light;if(m.getAttribute('content')!==c)m.setAttribute('content',c)}};sync();document.addEventListener('DOMContentLoaded',sync,{once:true})})();`
}
