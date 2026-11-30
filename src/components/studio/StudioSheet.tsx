'use client'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function StudioSheet({
  title,
  close,
  children,
  tone,
}: {
  title: string
  close: () => void
  children: ReactNode
  /** The artist's own colours instead of the light app sheet. */
  tone?: 'artist'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    const prior = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      data-theme={tone ? undefined : 'light'}
      className={tone ? 'studio-sheet artist-sheet' : 'studio-sheet'}
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close()
        }
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button className="studio-icon" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <div className="studio-sheet-body">{children}</div>
    </dialog>
  )
}
