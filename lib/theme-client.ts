'use client'

import { useSyncExternalStore } from 'react'
import {
  DEFAULT_THEME_PREFERENCE,
  SYSTEM_THEME_QUERY,
  THEME_CHANGE_EVENT,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  parseThemePreference,
  resolveTheme,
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

export function resolveActiveTheme(preference: ThemePreference = readThemePreference()): ResolvedTheme {
  return resolveTheme(preference, getSystemPrefersDark())
}

/** 让浏览器/系统 UI（Safari 工具栏、iOS PWA 状态栏区域等）的 theme-color 与当前生效主题一致 */
function syncThemeColor(theme: ResolvedTheme) {
  if (typeof document === 'undefined') return
  const color = THEME_COLORS[theme]
  const metas = Array.from(document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
  if (metas.length === 0) {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = color
    document.head.appendChild(meta)
    return
  }
  metas.forEach((meta, index) => {
    if (index === 0) {
      meta.removeAttribute('media')
      meta.content = color
    } else {
      meta.remove()
    }
  })
}

export function applyThemePreference(preference: ThemePreference = readThemePreference()): ResolvedTheme {
  const resolved = resolveActiveTheme(preference)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved
    syncThemeColor(resolved)
  }
  return resolved
}

export function subscribeTheme(onChange: () => void): () => void {
  if (!hasDom()) return () => {}
  const media = mediaQuery()
  const handleSystemChange = () => {
    applyThemePreference()
    onChange()
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return
    applyThemePreference()
    onChange()
  }
  const handleLocalChange = () => onChange()
  if (media) {
    if (typeof media.addEventListener === 'function') media.addEventListener('change', handleSystemChange)
    else media.addListener?.(handleSystemChange)
  }
  window.addEventListener('storage', handleStorage)
  window.addEventListener(THEME_CHANGE_EVENT, handleLocalChange)
  return () => {
    if (media) {
      if (typeof media.removeEventListener === 'function') media.removeEventListener('change', handleSystemChange)
      else media.removeListener?.(handleSystemChange)
    }
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(THEME_CHANGE_EVENT, handleLocalChange)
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

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const preference = useSyncExternalStore(subscribeTheme, readThemePreference, () => DEFAULT_THEME_PREFERENCE)
  return [preference, setThemePreference]
}
