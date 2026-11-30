'use client'
import { useEffect, useState } from 'react'
import { buttonBaseClass } from '@/components/ui/primitives'
import { applyChanges, initialDocument } from '@/lib/studio/model'
import { PREVIEW_DATA, PREVIEW_READY, type SetupPreviewData } from '@/lib/studio/preview'
import { StudioPage } from './StudioPage'
import { ChatLabel, FollowLabel } from './ArtistActionLabels'

export type { SetupPreviewData }

const empty = initialDocument('artist', {})

/** The real artist page, fed by the setup form. Shown inside the phone frame. */
export function SetupPreviewPage() {
  const [data, setData] = useState<SetupPreviewData>({ name: '', changes: {} })
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin === location.origin && event.data?.type === PREVIEW_DATA)
        setData(event.data.data as SetupPreviewData)
    }
    window.addEventListener('message', receive)
    window.parent.postMessage({ type: PREVIEW_READY }, location.origin)
    return () => window.removeEventListener('message', receive)
  }, [])
  const changes = applyChanges(empty, data.changes)
  // A stand-in until there is a hometown, like "Your Band Name".
  const doc = data.page
    ? data.page.doc
    : changes.fields.location_city
    ? changes
    : { ...changes, fields: { ...changes.fields, location_city: 'Somewhere loud' } }
  return (
    <StudioPage
      // The page keeps its own copy of the document, so remount when the setup changes.
      key={JSON.stringify(data)}
      kind="artist"
      id="setup-preview"
      name={data.name.trim() || 'Your Band Name'}
      href={data.page?.href ?? '#'}
      base={doc}
      genres={data.page?.genres ?? []}
      dates={data.page?.dates}
      location={data.page?.location}
      owner={false}
      // What a signed-in visitor sees. The preview is not clickable.
      actions={
        <>
          <button className={buttonBaseClass('secondary')}>
            <ChatLabel />
          </button>
          <button className={buttonBaseClass('secondary')} aria-label="Follow">
            <FollowLabel />
          </button>
        </>
      }
      published
      inquiry={{ signedIn: true, profiles: [], active: '', open: false, date: '' }}
    />
  )
}
