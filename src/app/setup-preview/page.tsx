import type { Metadata } from 'next'
import { SetupPreviewPage } from '@/components/studio/SetupPreviewPage'

export const metadata: Metadata = { title: 'Page preview', robots: { index: false } }

export default function Page() {
  return <SetupPreviewPage />
}
