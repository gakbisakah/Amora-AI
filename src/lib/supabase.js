import { createClient } from '@supabase/supabase-js'
import config from '../../config.json'

const url = import.meta.env.VITE_SUPABASE_URL || config.supabase.url
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Konfigurasi URL diambil dari config.json; secret/anon key hanya dari .env
export const supabase =
  url && key
    ? createClient(url, key, {
        realtime: {
          params: { eventsPerSecond: 10 },
        },
      })
    : null
