'use client'

import { useEffect } from 'react'
import { applyAllThemeSettings, subscribeTheme } from '@/lib/theme-client'

/**
 * 全局主题同步：首屏后校正一次 theme-color，并持续跟随系统外观/其他标签页的偏好变化。
 * 首帧的 html[data-theme] 已由 app/layout.tsx 中的内联脚本提前写入，避免闪烁。
 */
export default function ThemeSync() {
  useEffect(() => {
    applyAllThemeSettings()
    return subscribeTheme(() => {})
  }, [])
  return null
}
