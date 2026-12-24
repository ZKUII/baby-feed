'use client'

import { useSyncExternalStore } from 'react'
import {
  DEFAULT_COLOR_PALETTE,
  DEFAULT_THEME_PREFERENCE,
  PALETTE_CHANGE_EVENT,
  PALETTE_ICON_PATHS,
  PALETTE_STORAGE_KEY,
  SYSTEM_THEME_QUERY,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  parseColorPalette,
  parseThemePreference,
  resolveTheme,
  themeColorFor,
  type ColorPalette,
  type ResolvedTheme,
  type ThemePreference,
} from './theme'

function hasDom() {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

function mediaQuery(): MediaQueryList | null {
  return hasDom() && typeof window.matchMedia === 'function' ? window.matchMedia(SYSTEM_THEME_QUERY) : null
}

export function getSystemPrefersDark(): boolean {
  return mediaQuery()?.matches ?? false
}

export function readThemePreference(): ThemePreference {
  if (!hasDom()) return DEFAULT_THEME_PREFERENCE
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME_PREFERENCE
  }
}

export function readColorPalette(): ColorPalette {
  if (!hasDom()) return DEFAULT_COLOR_PALETTE
  try {
    return parseColorPalette(window.localStorage.getItem(PALETTE_STORAGE_KEY))
  } catch {
    return DEFAULT_COLOR_PALETTE
  }
}

export function resolveActiveTheme(preference: ThemePreference = readThemePreference()): ResolvedTheme {
  return resolveTheme(preference, getSystemPrefersDark())
}

/**
 * 让浏览器/系统 UI（Safari 工具栏、iOS PWA 状态栏区域等）的 theme-color 与当前生效主题/配色一致。
 * 只更新 layout 渲染的 meta[data-bf-theme-color] 属性，不增删节点，避免触发 React removeChild。
 */
function syncThemeColor(theme: ResolvedTheme, palette: ColorPalette = readColorPalette()) {
  if (typeof document === 'undefined') return
  const color = themeColorFor(palette, theme)
  const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
  for (const meta of metas) {
    if (meta.hasAttribute('media')) meta.removeAttribute('media')
    if (meta.content !== color) meta.content = color
  }
}

/**
 * 让浏览器标签页图标随配色主题切换。
 * 只更新 layout 中由 React 渲染的 link[rel="icon"] 的 href，绝不增删或替换节点，
 * 否则会与 React 的 head 协调冲突并触发 removeChild 运行时错误。
 */
function syncFavicon(palette: ColorPalette = readColorPalette()) {
  if (typeof document === 'undefined') return
  const paths = PALETTE_ICON_PATHS[palette]
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'))
  for (const link of links) {
    const isSvg = link.dataset.bfIcon === 'svg'
      || (link.getAttribute('type') || '').includes('svg')
      || (link.getAttribute('href') || '').includes('.svg')
    const href = isSvg ? paths.svg : paths.ico
    if (link.getAttribute('href') !== href) link.setAttribute('href', href)
  }
}

export function applyThemePreference(preference: ThemePreference = readThemePreference()): ResolvedTheme {
  const resolved = resolveActiveTheme(preference)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved
  }
  syncThemeColor(resolved)
  return resolved
}

export function applyColorPalette(palette: ColorPalette = readColorPalette()): ColorPalette {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.palette = palette
  }
  syncThemeColor(resolveActiveTheme(), palette)
  syncFavicon(palette)
  return palette
}

export function applyAllThemeSettings() {
  if (!hasDom()) return
  const resolved = resolveActiveTheme()
  const palette = readColorPalette()
  document.documentElement.dataset.theme = resolved
  document.documentElement.dataset.palette = palette
  syncThemeColor(resolved, palette)
  syncFavicon(palette)
}

export function subscribeTheme(onChange: () => void): () => void {
  if (!hasDom()) return () => {}
  const media = mediaQuery()
  const handleEnvironmentChange = () => {
    applyAllThemeSettings()
    onChange()
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== PALETTE_STORAGE_KEY && event.key !== null) return
    handleEnvironmentChange()
  }
  if (media) {
    if (typeof media.addEventListener === 'function') media.addEventListener('change', handleEnvironmentChange)
    else media.addListener?.(handleEnvironmentChange)
  }
  window.addEventListener('storage', handleStorage)
  window.addEventListener(THEME_CHANGE_EVENT, handleEnvironmentChange)
  window.addEventListener(PALETTE_CHANGE_EVENT, handleEnvironmentChange)
  return () => {
    if (media) {
      if (typeof media.removeEventListener === 'function') media.removeEventListener('change', handleEnvironmentChange)
      else media.removeListener?.(handleEnvironmentChange)
    }
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(THEME_CHANGE_EVENT, handleEnvironmentChange)
    window.removeEventListener(PALETTE_CHANGE_EVENT, handleEnvironmentChange)
  }
}

export function setThemePreference(preference: ThemePreference) {
  if (!hasDom()) return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // 无痕/受限环境写入失败时仍立即应用本次选择
  }
  applyThemePreference(preference)
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
}

export function setColorPalette(palette: ColorPalette) {
  if (!hasDom()) return
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette)
  } catch {
    // 无痕/受限环境写入失败时仍立即应用本次选择
  }
  applyColorPalette(palette)
  window.dispatchEvent(new Event(PALETTE_CHANGE_EVENT))
}

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const preference = useSyncExternalStore(subscribeTheme, readThemePreference, () => DEFAULT_THEME_PREFERENCE)
  return [preference, setThemePreference]
}

export function useColorPalette(): [ColorPalette, (next: ColorPalette) => void] {
  const palette = useSyncExternalStore(subscribeTheme, readColorPalette, () => DEFAULT_COLOR_PALETTE)
  return [palette, setColorPalette]
}
