import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  COLOR_PALETTES,
  PALETTE_ICON_PATHS,
  PALETTE_STORAGE_KEY,
  PALETTE_THEME_COLORS,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  buildThemeInitScript,
  isColorPalette,
  isThemePreference,
  nextColorPalette,
  nextThemePreference,
  parseColorPalette,
  parseThemePreference,
  resolveTheme,
  themeColorFor,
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
  assert.ok(script.includes(JSON.stringify(PALETTE_STORAGE_KEY)))
  assert.ok(script.includes('prefers-color-scheme: dark'))
  assert.match(script, /document\.documentElement\.dataset\.theme/)
  assert.match(script, /document\.documentElement\.dataset\.palette/)
  assert.ok(script.includes('/favicon-warm.ico?v=1'))
  assert.match(script, /link\[rel="icon"\]/)
})

test('color palette preference toggles between blue-pink and warm and persists', () => {
  assert.deepEqual([...COLOR_PALETTES], ['blue-pink', 'warm'])
  assert.equal(parseColorPalette('warm'), 'warm')
  assert.equal(parseColorPalette('blue-pink'), 'blue-pink')
  assert.equal(parseColorPalette('sepia'), 'blue-pink')
  assert.equal(isColorPalette(null), false)
  assert.equal(nextColorPalette('blue-pink'), 'warm')
  assert.equal(nextColorPalette('warm'), 'blue-pink')
  assert.equal(themeColorFor('blue-pink', 'light'), '#f0f9ff')
  assert.equal(themeColorFor('warm', 'light'), '#fffbf5')
  assert.equal(themeColorFor('warm', 'dark'), '#1a1512')
  assert.equal(PALETTE_THEME_COLORS.warm.dark, '#1a1512')
  assert.equal(PALETTE_ICON_PATHS.warm.ico, '/favicon-warm.ico?v=1')
  assert.equal(PALETTE_ICON_PATHS['blue-pink'].svg, '/icon.svg?v=10')
})

test('web theme CSS and bridge are driven by html[data-theme]', () => {
  const theme = readFileSync(new URL('../lib/ui/theme.css', import.meta.url), 'utf8')
  assert.match(theme, /:root\[data-theme="dark"\]\s*\{[\s\S]*--surface:\s*#111c2e/)
  assert.match(theme, /:root\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;\s*\}/)
  assert.match(theme, /:root\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;\s*\}/)
  assert.match(theme, /:root\[data-palette="warm"\]:not\(\[data-theme="dark"\]\)\s*\{[\s\S]*--background:\s*#fffbf5/)
  assert.match(theme, /:root\[data-palette="warm"\]\[data-theme="dark"\]\s*\{[\s\S]*--background:\s*#1a1512/)
  assert.doesNotMatch(theme, /prefers-color-scheme/)

  const globals = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.doesNotMatch(globals, /@media \(prefers-color-scheme: dark\)/)
  assert.match(globals, /:root\[data-theme="dark"\]\s+select/)
  assert.match(globals, /:root\[data-theme="dark"\] \.bg-white\b/)
  assert.match(globals, /:root\[data-palette="warm"\]:not\(\[data-theme="dark"\]\) \.bg-blue-50/)
  assert.match(globals, /:root\[data-palette="warm"\]\[data-theme="dark"\] \.text-brand-600/)
})

test('layout, global sync and settings are wired to the theme module', () => {
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8')
  assert.match(layout, /buildThemeInitScript\(\)/)
  assert.match(layout, /<head>[\s\S]*buildThemeInitScript\(\)[\s\S]*<\/head>/)

  const providers = readFileSync(new URL('../components/Providers.tsx', import.meta.url), 'utf8')
  assert.match(providers, /<ThemeSync \/>/)

  const navbar = readFileSync(new URL('../components/Navbar.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(navbar, /router\.prefetch|onTouchStart=\{|\.prefetch\(/)

  const settings = readFileSync(new URL('../components/Settings.tsx', import.meta.url), 'utf8')
  assert.match(settings, /useThemePreference\(\)/)
  assert.match(settings, /useColorPalette\(\)/)
  assert.match(settings, /nextThemePreference\(themePreference\)/)
  assert.match(settings, /nextColorPalette\(colorPalette\)/)
  assert.match(settings, /浅色[\s\S]*暗色[\s\S]*跟随系统/)
  assert.match(settings, /账户信息[\s\S]*aria-label=\{`配色主题[\s\S]*aria-label=\{`外观主题/)
  assert.match(settings, /<Palette size=\{18\} \/>[\s\S]*<ActiveThemeIcon size=\{18\} \/>/)
  assert.doesNotMatch(settings, /role="radiogroup"/)

  const client = readFileSync(new URL('../lib/theme-client.ts', import.meta.url), 'utf8')
  assert.match(client, /localStorage\.setItem\(THEME_STORAGE_KEY/)
  assert.match(client, /localStorage\.getItem\(THEME_STORAGE_KEY/)
  assert.match(client, /localStorage\.setItem\(PALETTE_STORAGE_KEY/)
  assert.match(client, /localStorage\.getItem\(PALETTE_STORAGE_KEY/)
  assert.match(client, /syncFavicon\(palette\)/)
  assert.match(client, /link\[rel="icon"\]/)
  assert.ok(THEME_COLORS.light && THEME_COLORS.dark)
  const layoutSource = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8')
  assert.match(layoutSource, /src="\/icon\.svg\?v=10"/)
  assert.match(layoutSource, /src="\/icon-warm\.svg\?v=1"/)
  const globalsSource = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.match(globalsSource, /:root\[data-palette="warm"\] \.palette-icon-warm/)
})
