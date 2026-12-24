import type { Metadata, Viewport } from "next";
import { headers } from 'next/headers'
import { NextRequest } from 'next/server'
import Image from 'next/image'
import localFont from "next/font/local";
import "./globals.css";
import "@/lib/ui/theme.css";
import "@/lib/ui/shared.css";
import { Providers } from "@/components/Providers";
import { auth } from '@/lib/auth'
import { buildThemeInitScript } from '@/lib/theme'

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Baby Feed - 婴儿科学喂养与成长记录",
  description: "记录婴儿喂养、睡眠与成长数据，帮助家庭更科学地了解宝宝的日常状态",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Baby Feed",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

async function getServerSession() {
  const headerStore = await headers()
  const protocol = headerStore.get('x-forwarded-proto') ?? 'http'
  const host = headerStore.get('x-forwarded-host') ?? headerStore.get('host') ?? 'localhost:3000'

  return auth(new NextRequest(`${protocol}://${host}`, { headers: headerStore }))
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession()

  return (
    <html lang="zh-CN" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        {/* theme-color 与 favicon 由脚本按明暗/配色更新属性；节点由 React 固定渲染，脚本绝不增删节点 */}
        <meta name="theme-color" content="#f0f9ff" data-bf-theme-color suppressHydrationWarning />
        <link rel="icon" type="image/svg+xml" href="/icon.svg?v=10" data-bf-icon="svg" suppressHydrationWarning />
        <link rel="icon" sizes="any" href="/favicon.ico?v=10" data-bf-icon="ico" suppressHydrationWarning />
        <link rel="apple-touch-icon" href="/apple-icon.png?v=10" />
        <script dangerouslySetInnerHTML={{ __html: buildThemeInitScript() }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* Browser splash; installed PWAs use the platform launch screen only. */}
        <div id="splash" className="splash-screen" suppressHydrationWarning>
          <div className="splash-brand">
            <Image className="splash-mark palette-icon-cool" src="/icon.svg?v=10" alt="" width={76} height={76} priority />
            <Image className="splash-mark palette-icon-warm" src="/icon-warm.svg?v=1" alt="" width={76} height={76} priority />
            <p className="splash-name">Baby Feed</p>
          </div>
          <span className="splash-progress" aria-hidden="true" />
        </div>
        <Providers session={session}>
          {children}
        </Providers>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
                navigator.serviceWorker.getRegistrations().then(function(registrations) {
                  registrations.forEach(function(registration) { registration.unregister(); });
                });
                if ('caches' in window) {
                  caches.keys().then(function(names) {
                    names.forEach(function(name) { caches.delete(name); });
                  });
                }
              } else if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(
                    function(registration) {
                      console.log('SW registered: ', registration.scope);
                    },
                    function(err) {
                      console.log('SW registration failed: ', err);
                    }
                  );
                });
              }
              // Dismiss splash screen after hydration
              requestAnimationFrame(function() {
                setTimeout(function() {
                  var splash = document.getElementById('splash');
                  if (splash) splash.classList.add('hidden');
                }, 300);
              });
            `,
          }}
        />
      </body>
    </html>
  );
}
