'use client'

const styles = `
  :root {
    --ge-bg: #f0f9ff;
    --ge-surface: #ffffff;
    --ge-fg: #0f172a;
    --ge-muted: #64748b;
    --ge-brand: #3b82f6;
    --ge-brand-fg: #ffffff;
    --ge-border: #bfdbfe;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --ge-bg: #0b1220;
      --ge-surface: #111c2e;
      --ge-fg: #e2e8f0;
      --ge-muted: #94a3b8;
      --ge-brand: #60a5fa;
      --ge-brand-fg: #0b1220;
      --ge-border: #2b4166;
    }
  }
  html, body {
    margin: 0;
    background: var(--ge-bg);
    color: var(--ge-fg);
    color-scheme: light dark;
  }
  .ge-wrap {
    display: flex;
    min-height: 100vh;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 1.5rem;
    font-family: system-ui, -apple-system, sans-serif;
    text-align: center;
  }
  .ge-card {
    width: 100%;
    max-width: 22rem;
    border: 1px solid var(--ge-border);
    border-radius: 22px;
    background: var(--ge-surface);
    padding: 1.75rem 1.5rem;
  }
  .ge-title { margin: 0; font-size: 1.125rem; font-weight: 700; color: var(--ge-fg); }
  .ge-text { margin: 0.5rem 0 0; font-size: 0.875rem; line-height: 1.5; color: var(--ge-muted); }
  .ge-button {
    margin-top: 1.25rem;
    padding: 0.625rem 1.5rem;
    border: none;
    border-radius: 9999px;
    background: var(--ge-brand);
    color: var(--ge-brand-fg);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }
  .ge-button:focus-visible { outline: 2px solid var(--ge-fg); outline-offset: 2px; }
`

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="zh-CN">
      <head>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>
        <div className="ge-wrap">
          <div className="ge-card">
            <h2 className="ge-title">应用发生了严重错误</h2>
            <p className="ge-text">请刷新页面重试，若仍然失败可以稍后再打开。</p>
            <button className="ge-button" onClick={reset}>
              刷新重试
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
