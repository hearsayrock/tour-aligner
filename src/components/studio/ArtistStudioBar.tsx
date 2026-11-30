/**
 * FLUTTER HANDOFF: ArtistStudioBar
 * Widget: StatefulWidget (the tip stays dismissed, saved on the device)
 * Tokens: cocoa theme --tads-page, --tads-surface, --tads-ink, --tads-border, --tads-brand,
 *   --tads-on-brand, --tads-radius-full, --tads-space-*
 */
import { useState, useSyncExternalStore } from 'react'
import { Eye, LogOut, Monitor, MoreHorizontal, Pencil, Settings, Smartphone, Trash2, X } from 'lucide-react'
import { buttonBaseClass } from '@/components/ui/primitives'

const tipKey = 'touraligner-studio-tip'
const menuId = 'artist-bar-menu'
const never = () => () => {}
function tipSeen() {
  try {
    return localStorage.getItem(tipKey) === 'seen'
  } catch {
    return false
  }
}

export function ArtistStudioBar({
  preview,
  setPreview,
  phone,
  setPhone,
  changed,
  busy,
  status,
  onSettings,
  onPublish,
  onClose,
  onDiscard,
}: {
  preview: boolean
  setPreview: (preview: boolean) => void
  phone: boolean
  setPhone: (phone: boolean) => void
  /** There is something visitors can't see yet. */
  changed: boolean
  busy: boolean
  status: string
  onSettings: () => void
  onPublish: () => void
  /** Saves the draft and leaves the editor. */
  onClose: () => void
  /** Asks before throwing the draft away. Left out when there is no draft to discard. */
  onDiscard?: () => void
}) {
  const seen = useSyncExternalStore(never, tipSeen, () => true)
  const [dismissed, setDismissed] = useState(false)
  return (
    <div className="artist-bar" data-theme="cocoa">
      <div className="artist-bar-row">
        <div className="artist-bar-switch" role="group" aria-label="Editor mode">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
            <Pencil size={15} aria-hidden /> Edit
          </button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
            <Eye size={15} aria-hidden /> Preview
          </button>
        </div>
        <span role="status" className="sr-only">
          {status || 'Private draft'}
        </span>
        {preview && (
          <button
            type="button"
            className="artist-bar-round artist-bar-device"
            aria-label={phone ? 'Desktop preview' : 'Phone preview'}
            onClick={() => setPhone(!phone)}
          >
            {phone ? <Monitor size={18} aria-hidden /> : <Smartphone size={18} aria-hidden />}
          </button>
        )}
        <button
          type="button"
          className="artist-bar-settings motion-safe:transition-[transform,box-shadow] motion-safe:hover:-translate-x-0.5 motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-hard-sm"
          onClick={onSettings}
          aria-label="Settings"
        >
          <Settings size={16} aria-hidden /> <span>Settings</span>
        </button>
        {changed && (
          <>
            <button type="button" className="artist-bar-round" aria-label="More options" popoverTarget={menuId}>
              <MoreHorizontal size={20} aria-hidden />
            </button>
            {/* A native popover: it closes on Escape or a tap anywhere else. */}
            <div id={menuId} popover="auto" className="artist-bar-menu">
              <button type="button" popoverTarget={menuId} popoverTargetAction="hide" disabled={busy} onClick={onClose}>
                <LogOut size={16} aria-hidden /> Save and finish later
              </button>
              {onDiscard && (
                <button
                  type="button"
                  className="artist-bar-danger"
                  popoverTarget={menuId}
                  popoverTargetAction="hide"
                  disabled={busy}
                  onClick={onDiscard}
                >
                  <Trash2 size={16} aria-hidden /> Discard changes
                </button>
              )}
            </div>
          </>
        )}
        <button
          type="button"
          className={buttonBaseClass() + ' artist-bar-main'}
          disabled={busy}
          onClick={changed ? onPublish : onClose}
        >
          {changed ? 'Publish' : 'Done'}
        </button>
      </div>
      {!preview && !seen && !dismissed && (
        <div className="artist-bar-tip">
          <Pencil size={16} aria-hidden />
          <p>
            <strong>Here&apos;s your page.</strong> Tap anything with a dashed outline to make it yours.
          </p>
          <button
            type="button"
            className="artist-bar-round"
            aria-label="Dismiss tip"
            onClick={() => {
              setDismissed(true)
              try {
                localStorage.setItem(tipKey, 'seen')
              } catch {}
            }}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
