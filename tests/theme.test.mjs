import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  buildThemeInitScript,
  isThemePreference,
  nextThemePreference,
  parseThemePreference,
  resolveTheme,
} from '../lib/theme.ts'

test('theme preference parsing falls back to following the system', () => {
  assert.equal(parseThemePreference('light'), 'light')
  assert.equal(parseThemePreference('dark'), 'dark')
  assert.equal(parseThemePreference('system'), 'system')
  assert.equal(parseThemePreference(null), 'system')
  assert.equal(parseThemePreference('sepia'), 'system')
  assert.equal(isThemePreference('dark'), true)
  assert.equal(isThemePreference(undefined), false)
})

test('theme resolution honours explicit choices and system appearance', () => {
  assert.equal(resolveTheme('light', true), 'light')
  assert.equal(resolveTheme('dark', false), 'dark')
  assert.equal(resolveTheme('system', true), 'dark')
  assert.equal(resolveTheme('system', false), 'light')
})

test('single theme button cycles light, dark and system preferences', () => {
  assert.equal(nextThemePreference('light'), 'dark')
  assert.equal(nextThemePreference('dark'), 'system')
  assert.equal(nextThemePreference('system'), 'light')
})

test('theme init script reads the persisted preference before first paint', () => {
  const script = buildThemeInitScript()
  assert.ok(script.includes(JSON.stringify(THEME_STORAGE_KEY)))
  assert.ok(script.includes('prefers-color-scheme: dark'))
  assert.match(script, /document\.documentElement\.dataset\.theme/)
})

test('web theme CSS and bridge are driven by html[data-theme]', () => {
  const theme = readFileSync(new URL('../lib/ui/theme.css', import.meta.url), 'utf8')
  assert.match(theme, /:root\[data-theme="dark"\]\s*\{[\s\S]*--surface:\s*#241d18/)
  assert.match(theme, /:root\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;\s*\}/)
  assert.match(theme, /:root\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;\s*\}/)
  assert.doesNotMatch(theme, /prefers-color-scheme/)

  const globals = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.doesNotMatch(globals, /@media \(prefers-color-scheme: dark\)/)
  assert.match(globals, /:root\[data-theme="dark"\]\s+select/)
  assert.match(globals, /:root\[data-theme="dark"\] \.bg-white\b/)
})

test('layout, global sync and settings are wired to the theme module', () => {
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8')
  assert.match(layout, /buildThemeInitScript\(\)/)
  assert.match(layout, /<head>[\s\S]*buildThemeInitScript\(\)[\s\S]*<\/head>/)

  const providers = readFileSync(new URL('../components/Providers.tsx', import.meta.url), 'utf8')
  assert.match(providers, /<ThemeSync \/>/)

  const settings = readFileSync(new URL('../components/Settings.tsx', import.meta.url), 'utf8')
  assert.match(settings, /useThemePreference\(\)/)
  assert.match(settings, /nextThemePreference\(themePreference\)/)
  assert.match(settings, /浅色[\s\S]*暗色[\s\S]*跟随系统/)
  assert.match(settings, /账户信息[\s\S]*aria-label=\{`外观主题/)
  assert.doesNotMatch(settings, /role="radiogroup"/)

  const client = readFileSync(new URL('../lib/theme-client.ts', import.meta.url), 'utf8')
  assert.match(client, /localStorage\.setItem\(THEME_STORAGE_KEY/)
  assert.match(client, /localStorage\.getItem\(THEME_STORAGE_KEY/)
  assert.ok(THEME_COLORS.light && THEME_COLORS.dark)
})
