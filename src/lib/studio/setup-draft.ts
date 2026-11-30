import type { MusicService } from './model'

// Setup answers kept on this device, so a phone reloading the tab doesn't start people over.
// IndexedDB because it can hold the photo itself. Every call fails quietly: this is a convenience.
export type SetupDraft = {
  step: number
  name: string
  type: string
  hometown: string
  preset: string
  accent: string
  focus: string
  links: Partial<Record<MusicService, string>>
  link: string
  file: File | null
}

const dayInMs = 24 * 60 * 60 * 1000

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('touraligner-setup', 2)
    open.onupgradeneeded = (event) => {
      if (event.oldVersion === 0) open.result.createObjectStore('drafts')
      // The original record has no owner, so it cannot be restored to an account.
      else open.transaction!.objectStore('drafts').delete('artist')
    }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const transaction = open.result.transaction('drafts', mode)
      const request = work(transaction.objectStore('drafts'))
      transaction.oncomplete = () => {
        open.result.close()
        resolve(request.result)
      }
      transaction.onerror = () => reject(transaction.error)
    }
  })
}

export async function loadSetupDraft(userId: string): Promise<SetupDraft | null> {
  try {
    const found = await run<{ at: number; draft: SetupDraft } | undefined>('readonly', (s) => s.get(userId))
    return found && Date.now() - found.at < dayInMs ? found.draft : null
  } catch {
    return null
  }
}

export async function saveSetupDraft(userId: string, draft: SetupDraft) {
  try {
    await run('readwrite', (s) => s.put({ at: Date.now(), draft }, userId))
  } catch {}
}

export async function clearSetupDraft(userId: string) {
  try {
    await run('readwrite', (s) => s.delete(userId))
  } catch {}
}
