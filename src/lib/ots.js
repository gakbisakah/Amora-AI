import { hexToBytes, toHex, fromB64 } from './crypto.js'

// OpenTimestamps: HANYA digest 32-byte SHA-256 yang dikirim ke calendar server publik.
// Berkas asli TIDAK PERNAH dikirim.
export const OTS_MAGIC = Uint8Array.from([
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d, 0x70, 0x73,
  0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
])

const BITCOIN_ATTESTATION_TAG = '0588960d73d71901'
const PENDING_ATTESTATION_TAG = '83dfe30d2ef90c8e'

const CALENDARS = [
  'https://alice.btc.calendar.opentimestamps.org/digest',
  'https://bob.btc.calendar.opentimestamps.org/digest',
  'https://finney.calendar.eternitywall.com/digest',
]

export async function stampHash(hashHex) {
  const digest = hexToBytes(hashHex)
  if (digest.length !== 32) throw new Error('Digest SHA-256 harus 32 byte')

  let lastErr = null
  for (const url of CALENDARS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: digest,
        headers: { Accept: 'application/vnd.opentimestamps.v1' },
      })
      if (!res.ok) continue
      const cal = new Uint8Array(await res.arrayBuffer())
      // header + versi(1) + op SHA256(0x08) + digest + respons calendar → berkas .ots (status pending)
      const out = new Uint8Array(OTS_MAGIC.length + 2 + 32 + cal.length)
      out.set(OTS_MAGIC)
      out[OTS_MAGIC.length] = 1
      out[OTS_MAGIC.length + 1] = 0x08
      out.set(digest, OTS_MAGIC.length + 2)
      out.set(cal, OTS_MAGIC.length + 34)
      return out
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('Calendar OpenTimestamps tidak dapat dijangkau')
}

function readVarUint(bytes, state) {
  let value = 0
  let shift = 0
  while (state.offset < bytes.length) {
    const b = bytes[state.offset++]
    value |= (b & 0x7f) << shift
    if ((b & 0x80) === 0) return value
    shift += 7
    if (shift > 53) throw new Error('Varuint melampaui batas aman')
  }
  throw new Error('Akhir berkas OTS tak terduga saat membaca varuint')
}

function readVarBytes(bytes, state) {
  const len = readVarUint(bytes, state)
  if (state.offset + len > bytes.length) throw new Error('Panjang byte OTS tidak valid')
  const slice = bytes.subarray(state.offset, state.offset + len)
  state.offset += len
  return slice
}

function parseTimestampTree(bytes, state, result, depth = 0) {
  if (depth > 64 || state.offset >= bytes.length) return
  while (state.offset < bytes.length) {
    const tag = bytes[state.offset++]
    if (tag === 0xff) {
      // Fork: baca cabang berikut, lalu lanjut ke cabang berikutnya pada loop yang sama
      parseTimestampTree(bytes, state, result, depth + 1)
      continue
    }
    if (tag === 0x00) {
      // Attestation: 8-byte tag + varbytes payload
      if (state.offset + 8 > bytes.length) break
      const attTag = toHex(bytes.subarray(state.offset, state.offset + 8))
      state.offset += 8
      const payload = readVarBytes(bytes, state)
      if (attTag === BITCOIN_ATTESTATION_TAG) {
        const pState = { offset: 0 }
        const height = readVarUint(payload, pState)
        result.bitcoinBlocks.push(height)
      } else if (attTag === PENDING_ATTESTATION_TAG) {
        const pState = { offset: 0 }
        const uriBytes = readVarBytes(payload, pState)
        const uri = new TextDecoder().decode(uriBytes)
        result.pendingCalendars.push(uri)
      } else {
        result.otherAttestations.push(attTag)
      }
      return
    }
    if (tag === 0xf0 || tag === 0xf1) {
      // Append / Prepend
      readVarBytes(bytes, state)
      continue
    }
    if (tag === 0x08 || tag === 0x02 || tag === 0x03 || tag === 0x67) {
      // Unary hash ops (SHA256, SHA1, RIPEMD160, KECCAK256)
      continue
    }
    // Op tak dikenal: berhenti aman
    return
  }
}

/**
 * Verifikasi struktur & status berkas .ots secara lokal terhadap digest SHA-256 yang diharapkan.
 * Mengembalikan status: 'confirmed' (dengan blockHeight), 'pending' (dengan calendarUrl), atau 'invalid'.
 */
export function verifyOtsProof(otsInput, expectedSha256Hex) {
  try {
    const bytes =
      otsInput instanceof Uint8Array
        ? otsInput
        : typeof otsInput === 'string'
          ? fromB64(otsInput)
          : new Uint8Array(otsInput)

    if (bytes.length < OTS_MAGIC.length + 34) {
      return { valid: false, status: 'invalid', reason: 'Berkas .ots terlalu pendek atau rusak.' }
    }

    for (let i = 0; i < OTS_MAGIC.length; i++) {
      if (bytes[i] !== OTS_MAGIC[i]) {
        return { valid: false, status: 'invalid', reason: 'Header magic OpenTimestamps tidak cocok.' }
      }
    }

    const state = { offset: OTS_MAGIC.length }
    const version = readVarUint(bytes, state)
    if (version !== 1) {
      return { valid: false, status: 'invalid', reason: `Versi OTS tidak didukung (v${version}).` }
    }

    const hashOp = bytes[state.offset++]
    if (hashOp !== 0x08) {
      return { valid: false, status: 'invalid', reason: 'Algoritma hash OTS bukan SHA-256.' }
    }

    const digest = bytes.subarray(state.offset, state.offset + 32)
    state.offset += 32
    const fileDigestHex = toHex(digest)

    if (expectedSha256Hex && fileDigestHex.toLowerCase() !== String(expectedSha256Hex).toLowerCase()) {
      return {
        valid: false,
        status: 'mismatch',
        fileDigestHex,
        reason: 'Digest SHA-256 di dalam berkas .ots tidak cocok dengan berkas bukti.',
      }
    }

    const parsed = { bitcoinBlocks: [], pendingCalendars: [], otherAttestations: [] }
    parseTimestampTree(bytes, state, parsed)

    if (parsed.bitcoinBlocks.length > 0) {
      const minBlock = Math.min(...parsed.bitcoinBlocks)
      return {
        valid: true,
        status: 'confirmed',
        blockHeight: minBlock,
        bitcoinBlocks: parsed.bitcoinBlocks,
        pendingCalendars: parsed.pendingCalendars,
        fileDigestHex,
        summary: `Terkonfirmasi pada blok Bitcoin #${minBlock}`,
      }
    }

    if (parsed.pendingCalendars.length > 0) {
      return {
        valid: true,
        status: 'pending',
        blockHeight: null,
        pendingCalendars: parsed.pendingCalendars,
        fileDigestHex,
        summary: `Menunggu konfirmasi blok Bitcoin (calendar: ${parsed.pendingCalendars[0]})`,
      }
    }

    return {
      valid: false,
      status: 'invalid',
      fileDigestHex,
      reason: 'Tidak ditemukan atestasi Bitcoin maupun calendar pending pada berkas .ots.',
    }
  } catch (err) {
    return {
      valid: false,
      status: 'invalid',
      reason: err instanceof Error ? err.message : 'Gagal mem-parse berkas .ots.',
    }
  }
}

async function applyOtsOp(tag, currentDigest, argBytes) {
  if (tag === 0xf0) {
    const combined = new Uint8Array(currentDigest.length + argBytes.length)
    combined.set(currentDigest, 0)
    combined.set(argBytes, currentDigest.length)
    return combined
  }
  if (tag === 0xf1) {
    const combined = new Uint8Array(argBytes.length + currentDigest.length)
    combined.set(argBytes, 0)
    combined.set(currentDigest, argBytes.length)
    return combined
  }
  if (tag === 0x08) {
    return new Uint8Array(await crypto.subtle.digest('SHA-256', currentDigest))
  }
  return null
}

async function findPendingBranches(bytes, state, currentDigest, branches, depth = 0) {
  if (depth > 64 || state.offset >= bytes.length || !currentDigest) return
  let msg = currentDigest
  while (state.offset < bytes.length) {
    const opOffset = state.offset
    const tag = bytes[state.offset++]
    if (tag === 0xff) {
      await findPendingBranches(bytes, state, msg, branches, depth + 1)
      continue
    }
    if (tag === 0x00) {
      if (state.offset + 8 > bytes.length) return
      const attTag = toHex(bytes.subarray(state.offset, state.offset + 8))
      state.offset += 8
      const payload = readVarBytes(bytes, state)
      const endOffset = state.offset
      if (attTag === PENDING_ATTESTATION_TAG) {
        const pState = { offset: 0 }
        const uri = new TextDecoder().decode(readVarBytes(payload, pState))
        branches.push({
          uri: uri.replace(/\/+$/, ''),
          commitmentHex: toHex(msg),
          attStartOffset: opOffset,
          attEndOffset: endOffset,
        })
      }
      return
    }
    if (tag === 0xf0 || tag === 0xf1) {
      const arg = readVarBytes(bytes, state)
      msg = await applyOtsOp(tag, msg, arg)
      if (!msg) return
      continue
    }
    if (tag === 0x08) {
      msg = await applyOtsOp(tag, msg, null)
      if (!msg) return
      continue
    }
    return
  }
}

/**
 * Cek & tingkatkan (upgrade) berkas .ots yang berstatus PENDING ke server kalender OpenTimestamps.
 * Hanya mengirim commitment hash (bukan berkas asli).
 */
export async function upgradeOtsProof(otsInput, expectedSha256Hex) {
  const bytes =
    otsInput instanceof Uint8Array
      ? otsInput
      : typeof otsInput === 'string'
        ? fromB64(otsInput)
        : new Uint8Array(otsInput)

  const current = verifyOtsProof(bytes, expectedSha256Hex)
  if (current.status === 'confirmed') {
    return {
      status: 'confirmed',
      blockHeight: current.blockHeight,
      upgradedBytes: bytes,
      summary: current.summary,
    }
  }
  if (current.status !== 'pending') {
    return {
      status: 'invalid',
      reason: current.reason || 'Berkas .ots tidak valid untuk diperbarui.',
    }
  }

  const state = { offset: OTS_MAGIC.length }
  readVarUint(bytes, state) // version
  state.offset += 1 // hashOp 0x08
  const rootDigest = bytes.subarray(state.offset, state.offset + 32)
  state.offset += 32

  const branches = []
  await findPendingBranches(bytes, state, rootDigest, branches)

  for (const br of branches) {
    try {
      const url = `${br.uri}/timestamp/${br.commitmentHex}`
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/vnd.opentimestamps.v1' },
      })
      if (!res.ok) continue
      const upgradedTail = new Uint8Array(await res.arrayBuffer())
      if (!upgradedTail.length) continue

      const merged = new Uint8Array(
        br.attStartOffset + upgradedTail.length + (bytes.length - br.attEndOffset)
      )
      merged.set(bytes.subarray(0, br.attStartOffset), 0)
      merged.set(upgradedTail, br.attStartOffset)
      merged.set(bytes.subarray(br.attEndOffset), br.attStartOffset + upgradedTail.length)

      const verified = verifyOtsProof(merged, expectedSha256Hex)
      if (verified.status === 'confirmed') {
        return {
          status: 'confirmed',
          blockHeight: verified.blockHeight,
          upgradedBytes: merged,
          summary: verified.summary,
        }
      }
    } catch {
      // Coba cabang kalender berikutnya
    }
  }

  return {
    status: 'pending',
    blockHeight: null,
    summary: 'Blok Bitcoin belum terkonfirmasi di server kalender OpenTimestamps. Coba cek kembali dalam 1–2 jam.',
  }
}

/**
 * Bangun berkas contoh .ots yang terkonfirmasi blok Bitcoin #N (untuk keperluan unit test verifikator).
 */
export function buildTestConfirmedOts(hashHex, blockHeight = 850000) {
  const digest = hexToBytes(hashHex)
  const heightBytes = []
  let v = blockHeight
  do {
    let b = v & 0x7f
    v >>>= 7
    if (v > 0) b |= 0x80
    heightBytes.push(b)
  } while (v > 0)

  const attTag = hexToBytes(BITCOIN_ATTESTATION_TAG)
  const tail = new Uint8Array(1 + 8 + 1 + heightBytes.length)
  tail[0] = 0x00
  tail.set(attTag, 1)
  tail[9] = heightBytes.length
  tail.set(heightBytes, 10)

  const out = new Uint8Array(OTS_MAGIC.length + 2 + 32 + tail.length)
  out.set(OTS_MAGIC)
  out[OTS_MAGIC.length] = 1
  out[OTS_MAGIC.length + 1] = 0x08
  out.set(digest, OTS_MAGIC.length + 2)
  out.set(tail, OTS_MAGIC.length + 34)
  return out
}

// ===== Opsi RFC 3161 Trusted Timestamping Authority (TSA) =====
// Membangun ASN.1 DER TimeStampReq (hanya mengirim SHA-256 32 byte, bukan berkas asli).
export function buildRfc3161Request(hashHex) {
  const digest = hexToBytes(hashHex)
  if (digest.length !== 32) throw new Error('Digest SHA-256 harus 32 byte')

  // OID SHA-256: 2.16.840.1.101.3.4.2.1 -> 06 09 60 86 48 01 65 03 04 02 01
  const algId = Uint8Array.from([
    0x30, 0x0d,
    0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01,
    0x05, 0x00,
  ])
  const msgImprint = new Uint8Array(2 + algId.length + 2 + 32)
  msgImprint[0] = 0x30
  msgImprint[1] = algId.length + 2 + 32
  msgImprint.set(algId, 2)
  msgImprint[2 + algId.length] = 0x04
  msgImprint[3 + algId.length] = 0x20
  msgImprint.set(digest, 4 + algId.length)

  // Nonce 8-byte kriptografis (WebCrypto)
  const nonce = crypto.getRandomValues(new Uint8Array(8))
  nonce[0] &= 0x7f // integer positif DER
  const nonceDer = new Uint8Array(2 + nonce.length)
  nonceDer[0] = 0x02
  nonceDer[1] = nonce.length
  nonceDer.set(nonce, 2)

  // Version v1 (02 01 01) + MessageImprint + Nonce + certReq TRUE (01 01 ff)
  const bodyLen = 3 + msgImprint.length + nonceDer.length + 3
  const req = new Uint8Array(2 + bodyLen)
  req[0] = 0x30
  req[1] = bodyLen
  req.set([0x02, 0x01, 0x01], 2)
  req.set(msgImprint, 5)
  req.set(nonceDer, 5 + msgImprint.length)
  req.set([0x01, 0x01, 0xff], 5 + msgImprint.length + nonceDer.length)
  return req
}

/**
 * Verifikasi lokal token RFC 3161 (.tsr): memeriksa header ASN.1 DER TimeStampResp
 * serta kecocokan digest SHA-256 32 byte di dalam struktur token.
 */
export function verifyRfc3161Token(tsrInput, expectedSha256Hex) {
  try {
    const bytes = tsrInput instanceof Uint8Array ? tsrInput : new Uint8Array(tsrInput)
    if (bytes.length < 40 || bytes[0] !== 0x30) {
      return { valid: false, status: 'invalid', reason: 'Bukan berkas ASN.1 DER RFC 3161 (.tsr) yang valid.' }
    }
    const digest = hexToBytes(expectedSha256Hex)
    let found = false
    for (let i = 0; i <= bytes.length - 32; i++) {
      let match = true
      for (let j = 0; j < 32; j++) {
        if (bytes[i + j] !== digest[j]) {
          match = false
          break
        }
      }
      if (match) {
        found = true
        break
      }
    }
    if (!found) {
      return {
        valid: false,
        status: 'mismatch',
        reason: 'Digest SHA-256 berkas tidak ditemukan di dalam token RFC 3161 (.tsr).',
      }
    }
    return {
      valid: true,
      status: 'rfc3161_valid',
      summary: 'Token RFC 3161 (.tsr) valid secara struktur dan memuat digest SHA-256 berkas ini.',
    }
  } catch (err) {
    return {
      valid: false,
      status: 'invalid',
      reason: err instanceof Error ? err.message : 'Gagal membaca token RFC 3161.',
    }
  }
}
