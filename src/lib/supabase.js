import { createClient } from '@supabase/supabase-js'
import config from '../../config.json'

const url = import.meta.env.VITE_SUPABASE_URL || config.supabase.url
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Bound stalled API requests so a slow connection cannot leave a workspace
// action in an indefinite loading state. Any caller-provided abort is preserved.
function fetchWithTimeout(input, init = {}) {
  const controller = new AbortController()
  const externalSignal = init.signal
  const forwardAbort = () => controller.abort(externalSignal?.reason)

  if (externalSignal?.aborted) forwardAbort()
  else externalSignal?.addEventListener('abort', forwardAbort, { once: true })

  const timer = setTimeout(() => {
    controller.abort(new Error('Permintaan server melewati batas waktu 15 detik.'))
  }, 15000)

  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timer)
    externalSignal?.removeEventListener('abort', forwardAbort)
  })
}

// Konfigurasi URL diambil dari config.json; secret/anon key hanya dari .env
export const supabase =
  url && key
    ? createClient(url, key, {
        global: { fetch: fetchWithTimeout },
        realtime: {
          params: { eventsPerSecond: 10 },
        },
      })
    : null
