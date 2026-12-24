/**
 * 主题偏好的纯函数与常量（Web 头部内联脚本、客户端组件与测试共用）。
 *
 * 实际生效主题始终以 html[data-theme="light" | "dark"] 表示：
 * - 偏好为 light / dark 时固定使用该主题；
 * - 偏好为 system 时按 prefers-color-scheme 解析，并由监听器持续跟随系统变化。
 */
export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type ResolvedTheme = 'light' | 'dark'

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system'
export const THEME_STORAGE_KEY = 'baby-feed-theme'
export const THEME_CHANGE_EVENT = 'baby-feed:theme-change'
export const SYSTEM_THEME_QUERY = '(prefers-color-scheme: dark)'
export const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#fffbf5',
  dark: '#1a1512',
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

/**
 * 在首帧渲染前写入 html[data-theme]，避免先闪一下浅色再切到暗色。
 * 逻辑与 lib/theme-client.ts 的 readThemePreference/resolveActiveTheme 保持一致。
 */
export function buildThemeInitScript() {
  const key = JSON.stringify(THEME_STORAGE_KEY)
  const query = JSON.stringify(SYSTEM_THEME_QUERY)
  return `(function(){var dark=false;try{var p=localStorage.getItem(${key});var system=window.matchMedia&&window.matchMedia(${query}).matches;dark=p==='light'?false:p==='dark'?true:Boolean(system)}catch(e){dark=Boolean(window.matchMedia&&window.matchMedia(${query}).matches)}document.documentElement.dataset.theme=dark?'dark':'light'})();`
}
