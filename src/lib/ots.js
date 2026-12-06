import { hexToBytes } from './crypto.js'
// OpenTimestamps: hanya digest 32-byte yang dikirim ke calendar server publik.
const MAGIC = Uint8Array.from([0x00,0x4f,0x70,0x65,0x6e,0x54,0x69,0x6d,0x65,0x73,0x74,0x61,0x6d,0x70,0x73,0x00,0x00,0x50,0x72,0x6f,0x6f,0x66,0x00,0xbf,0x89,0xe2,0xe8,0x84,0xe8,0x92,0x94])
export async function stampHash(hashHex) {
  const digest = hexToBytes(hashHex)
  const res = await fetch('https://alice.btc.calendar.opentimestamps.org/digest', {
    method: 'POST', body: digest, headers: { Accept: 'application/vnd.opentimestamps.v1' },
  })
  if (!res.ok) throw new Error('Calendar OpenTimestamps tidak dapat dijangkau')
  const cal = new Uint8Array(await res.arrayBuffer())
  // header + versi(1) + op SHA256(0x08) + digest + respons calendar → berkas .ots (status pending)
  const out = new Uint8Array(MAGIC.length + 2 + 32 + cal.length)
  out.set(MAGIC); out[MAGIC.length] = 1; out[MAGIC.length + 1] = 0x08
  out.set(digest, MAGIC.length + 2); out.set(cal, MAGIC.length + 34)
  return out
}
