'use client'

import type { Session } from 'next-auth'
import { SessionProvider } from 'next-auth/react'
import Navbar from './Navbar'
import { CopyToastProvider } from './CopyToast'
import { RecordComposerProvider } from './RecordComposerProvider'
import ThemeSync from './ThemeSync'

export function Providers({
  children,
  session,
}: {
  children: React.ReactNode
  session: Session | null
}) {
  return (
    <SessionProvider session={session}>
      <ThemeSync />
      <CopyToastProvider>
        <RecordComposerProvider>
          <Navbar />
          <main className="min-h-screen bg-surface-muted pb-safe-tabbar md:pb-0">
            {children}
          </main>
        </RecordComposerProvider>
      </CopyToastProvider>
    </SessionProvider>
  )
}
