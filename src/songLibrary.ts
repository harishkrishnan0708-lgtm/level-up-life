import type { SongAnalysis } from './rhythmAnalysis'

/**
 * The player's own songs for the rhythm game, kept on this device only (in the browser's IndexedDB): the song file as
 * they added it, and its analysis, so it plays again instantly and offline. Nothing here is ever uploaded.
 */

const DATABASE = 'level-up-life-songs'
const STORE = 'songs'

export interface LibrarySong {
  id: string
  name: string
  addedAt: number
  /** The song file exactly as it was added. */
  file: Blob
  analysis: SongAnalysis
}

/** What the library list shows, without loading every song's file. */
export type LibraryEntry = Pick<LibrarySong, 'id' | 'name' | 'addedAt'> & { bpm: number; duration: number }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Runs one request against the store and closes the database afterwards. */
async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(database.transaction(STORE, mode).objectStore(STORE))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    database.close()
  }
}

/** Asks the browser to keep the library even when the device is short of space. */
function keepStorage() {
  void navigator.storage?.persist?.()
}

export async function addSong(name: string, file: Blob, analysis: SongAnalysis): Promise<LibrarySong> {
  const song: LibrarySong = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name, addedAt: Date.now(), file, analysis }
  await withStore('readwrite', (store) => store.put(song))
  keepStorage()
  return song
}

export async function listSongs(): Promise<LibraryEntry[]> {
  const songs = await withStore<LibrarySong[]>('readonly', (store) => store.getAll())
  return songs
    .map(({ id, name, addedAt, analysis }) => ({ id, name, addedAt, bpm: analysis.bpm, duration: analysis.duration }))
    .sort((a, b) => b.addedAt - a.addedAt)
}

export async function loadSong(id: string): Promise<LibrarySong | undefined> {
  return withStore<LibrarySong | undefined>('readonly', (store) => store.get(id))
}

export async function removeSong(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id))
}

/** A song's length as minutes and seconds, like 3:07. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
