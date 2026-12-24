import { defineConfig } from '@tarojs/cli'
import { config as loadEnv } from 'dotenv'
import path from 'node:path'
import type { Plugin } from 'vite'
import devConfig from './dev'
import prodConfig from './prod'

loadEnv({ path: path.resolve(__dirname, '../.env.local') })

/**
 * Web 端通过 html[data-theme] 手动/跟随系统切换主题；小程序没有对应的头部脚本，
 * 将暗色 token 块还原成系统深色媒体查询，并保留页面级选择器。
 */
function transformThemeCss(source: string) {
  const withoutSchemeOverrides = source.replace(
    /:root\[data-theme="(?:light|dark)"\]\s*\{\s*color-scheme:\s*\w+;\s*\}\n?/g,
    '',
  )
  const withDarkMedia = withoutSchemeOverrides.replace(
    /:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/,
    (_, body: string) => `@media (prefers-color-scheme: dark) {\n  page {${body}\n  }\n}`,
  )
  return withDarkMedia.replace(/:root/g, 'page')
}
if (process.env.WX_APPID?.trim()) process.env.TARO_APP_ID = process.env.WX_APPID.trim()

export default defineConfig<'vite'>((merge, { mode }) => {
  const apiBaseUrl = (process.env.TARO_APP_API_BASE_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '')
  const url = new URL(apiBaseUrl)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('TARO_APP_API_BASE_URL 必须是无凭据、查询参数和片段的 HTTP(S) 地址')
  }

  const buildInfo: Plugin = {
    name: 'baby-feed-build-info',
    config() {
      return { resolve: { dedupe: ['react'] } }
    },
    transform(source, id) {
      if (id.endsWith('/lib/ui/theme.css')) return transformThemeCss(source)
      if (id.endsWith('/lib/ui/shared.css')) {
        return source.replace(/(\d*\.?\d+)rem\b/g, (_, value) => `${Number(value) * 32}px`)
      }
    },
    enforce: 'pre',
    generateBundle(_, bundle) {
      const runtimes = new Set<string>()
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        for (const id of Object.keys(chunk.modules)) {
          const modulePath = id.replace(/\\/g, '/')
          const reactRoot = modulePath.match(/^(.*\/node_modules\/react)\/cjs\/react\.[^/]+\.js$/)
          if (reactRoot) runtimes.add(reactRoot[1].replace(/^\0/, ''))
          if (/\/(?:app\/generated\/prisma|node_modules\/(?:@prisma|better-sqlite3|next)|lib\/prisma\.ts)(?:\/|$)/.test(modulePath)) {
            this.error(`小程序引用了服务端模块 ${modulePath}`)
          }
        }
      }
      if (runtimes.size > 1) this.error('小程序构建包含多份 React，请检查共享组件的依赖解析')
      this.emitFile({ type: 'asset', fileName: 'build-info.json', source: JSON.stringify({ apiBaseUrl }) })
    },
  }

  return merge({
    projectName: 'baby-feed-miniprogram',
    designWidth: 750,
    sourceRoot: 'src',
    outputRoot: 'dist',
    copy: { patterns: [
      { from: 'src/assets/brand.png', to: 'dist/assets/brand.png' },
      { from: 'src/assets/ui', to: 'dist/assets/ui' },
    ] },
    framework: 'react',
    compiler: { type: 'vite', vitePlugins: [buildInfo] },
    alias: {
      '@platform/ui': path.resolve(__dirname, '../src/components/platform-ui.tsx'),
      '@': path.resolve(__dirname, '../src'),
      '@shared': path.resolve(__dirname, '../../lib'),
    },
    defineConstants: {
      __API_BASE_URL__: JSON.stringify(apiBaseUrl),
    },
    mini: {
      postcss: {
        pxtransform: { enable: true },
        cssModules: { enable: false },
      },
    },
  }, mode === 'development' ? devConfig : prodConfig)
})
