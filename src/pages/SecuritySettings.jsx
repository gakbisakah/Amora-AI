import { useEffect, useState } from 'react'
import { getSecurityPrefs, saveSecurityPrefs } from '../components/DisguiseOverlay.jsx'
import { sha256Text, encryptBackup, decryptBackup, download } from '../lib/crypto.js'
import { generateSecureHex, validatePassword } from '../lib/security.js'
import { listEvidence, listTakedownCases, addEvidence } from '../lib/store.js'
import { listCustodyEvents } from '../lib/custody.js'
import { listLocalSigningKeys, rotateSigningKey } from '../lib/keystore.js'
import { useAuth } from '../lib/auth.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { supabase } from '../lib/supabase.js'

export default function SecuritySettings() {
  const { user, isGuest, role, redeemInviteCode } = useAuth()
  const { locale, setLocale, dataSaver, setDataSaver } = useI18n()

  const [prefs, setPrefs] = useState(getSecurityPrefs)
  const [pin, setPin] = useState('')
  const [disguiseMode, setDisguiseMode] = useState(prefs.disguiseMode || 'calculator')
  const [autoLockMinutes, setAutoLockMinutes] = useState(prefs.autoLockMinutes || 5)

  const [backupPass, setBackupPass] = useState('')
  const [restorePass, setRestorePass] = useState('')
  const [restoreFile, setRestoreFile] = useState(null)

  const [inviteCode, setInviteCode] = useState('')
  const [keys, setKeys] = useState([])
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    listLocalSigningKeys().then(setKeys).catch(() => {})
  }, [])

  const handleSaveDisguise = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    let nextPatch = {
      disguiseEnabled: true,
      disguiseMode,
      autoLockMinutes: Math.max(1, Number(autoLockMinutes) || 5),
    }
    if (pin.trim()) {
      if (!/^\d{4,12}$/.test(pin.trim())) {
        setErr('PIN harus berupa 4–12 digit angka agar dapat dibuka lewat kalkulator maupun catatan.')
        return
      }
      const pinSalt = generateSecureHex(16)
      const pinHash = await sha256Text(`${pinSalt}|${pin.trim()}`)
      nextPatch = { ...nextPatch, pinSalt, pinHash }
    } else if (!prefs.pinHash) {
      setErr('Tetapkan PIN minimal 4 digit terlebih dahulu untuk mengaktifkan Mode Penyamaran.')
      return
    }
    const updated = saveSecurityPrefs(nextPatch)
    setPrefs(updated)
    setPin('')
    setMsg('Pengaturan Mode Penyamaran & Auto-Lock disimpan.')
  }

  const handleDisableDisguise = () => {
    const updated = saveSecurityPrefs({ disguiseEnabled: false })
    setPrefs(updated)
    setMsg('Mode Penyamaran dinonaktifkan.')
  }

  const handleLockNow = () => {
    if (!prefs.pinHash) {
      setErr('Tetapkan PIN terlebih dahulu sebelum mengunci layar.')
      return
    }
    window.dispatchEvent(new Event('amora-lock-now'))
  }

  const handleExportBackup = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    const pw = validatePassword(backupPass)
    if (!pw.valid) {
      setErr(`Frasa sandi cadangan: ${pw.reason}`)
      return
    }
    const [ev, td, custody] = await Promise.all([listEvidence(), listTakedownCases(), listCustodyEvents()])
    const envelope = await encryptBackup(
      { version: 1, exportedAt: new Date().toISOString(), evidence: ev, takedownCases: td, custodyLog: custody },
      backupPass
    )
    download(JSON.stringify(envelope, null, 2), `amora-cadangan-terenkripsi-${new Date().toISOString().slice(0, 10)}.json`)
    setBackupPass('')
    setMsg('Cadangan terenkripsi (PBKDF2 SHA-256 + AES-256-GCM) berhasil diunduh.')
  }

  const handleRestoreBackup = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    if (!restoreFile || !restorePass) {
      setErr('Pilih berkas cadangan dan masukkan frasa sandi dekripsi.')
      return
    }
    try {
      const env = JSON.parse(await restoreFile.text())
      const data = await decryptBackup(env, restorePass)
      let restored = 0
      for (const item of data.evidence || []) {
        await addEvidence({
          name: item.name,
          size: item.size,
          mime: item.mime,
          sha256: item.sha256,
          captured_at: item.captured_at,
          signature: item.signature,
          signer_fingerprint: item.signer_fingerprint || null,
          manifest: item.manifest,
          ots: item.ots || null,
        })
        restored += 1
      }
      setRestorePass('')
      setRestoreFile(null)
      setMsg(`Cadangan berhasil dipulihkan: ${restored} metadata bukti ditambahkan.`)
    } catch {
      setErr('Gagal mendekripsi cadangan. Pastikan frasa sandi benar dan berkas tidak rusak.')
    }
  }

  const handleRedeemInvite = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    try {
      const res = await redeemInviteCode(inviteCode)
      setInviteCode('')
      setMsg(`Kode undangan diterima! Peran Anda kini diperbarui menjadi: ${res?.role || 'terverifikasi'}.`)
    } catch (x) {
      setErr(x.message || 'Gagal menukar kode undangan.')
    }
  }

  const handleRotate = async () => {
    const fresh = await rotateSigningKey(isGuest ? null : supabase, isGuest ? null : user?.id)
    setKeys(await listLocalSigningKeys())
    setMsg(`Kunci ECDSA P-256 berhasil dirotasi. Sidik jari baru: ${fresh.fingerprint.slice(0, 16)}…`)
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">Keamanan Perangkat, Cadangan &amp; Aksesibilitas</span>
        <h1>Pengaturan Keamanan</h1>
        <p className="sub">
          Kelola Mode Penyamaran (kalkulator/catatan berfungsi nyata), PIN auto-lock, cadangan terenkripsi PBKDF2 + AES-GCM, bahasa, serta mode hemat data.
        </p>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {/* 1. Mode Penyamaran & Auto-Lock */}
      <form className="card panel-form" onSubmit={handleSaveDisguise}>
        <h3>Mode Penyamaran &amp; Auto-Lock</h3>
        <p className="sub">
          Saat terkunci, layar berubah menjadi aplikasi Kalkulator atau Catatan yang berfungsi nyata. Ketik PIN lalu tekan <code>=</code> (Kalkulator) atau Cari (Catatan) untuk membuka kembali Amora AI.
        </p>
        <div className="grid3">
          <label>
            Tampilan Penyamaran
            <select value={disguiseMode} onChange={(e) => setDisguiseMode(e.target.value)}>
              <option value="calculator">Kalkulator Berfungsi Nyata</option>
              <option value="notes">Catatan Harian Berfungsi Nyata</option>
            </select>
          </label>
          <label>
            PIN Rahasia (4–12 digit angka)
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={prefs.pinHash ? 'Kosongkan jika tetap PIN lama' : 'Contoh: 246810'}
            />
          </label>
          <label>
            Auto-Lock Setelah Diam (menit)
            <input
              type="number"
              min={1}
              max={60}
              value={autoLockMinutes}
              onChange={(e) => setAutoLockMinutes(e.target.value)}
            />
          </label>
        </div>
        <div className="btns">
          <button type="submit" className="btn sm">Simpan &amp; Aktifkan</button>
          {prefs.disguiseEnabled && (
            <>
              <button type="button" className="ghost sm" onClick={handleLockNow}>Kunci Layar Sekarang</button>
              <button type="button" className="danger sm" onClick={handleDisableDisguise}>Nonaktifkan</button>
            </>
          )}
        </div>
      </form>

      {/* 2. Cadangan Terenkripsi (PBKDF2 + AES-GCM) */}
      <div className="grid2" style={{ marginTop: '1.25rem' }}>
        <form className="card panel-form" onSubmit={handleExportBackup}>
          <h3>Ekspor Cadangan Terenkripsi</h3>
          <p className="sub">Enkripsi lokal memakai PBKDF2 (310.000 iterasi SHA-256) + AES-256-GCM. Hanya metadata, bukan berkas asli.</p>
          <label>
            Frasa Sandi Cadangan (min. 8 karakter)
            <input
              type="password"
              value={backupPass}
              onChange={(e) => setBackupPass(e.target.value)}
              placeholder="Gunakan frasa sandi kuat"
              required
            />
          </label>
          <button type="submit" className="btn sm">Unduh Cadangan Terenkripsi</button>
        </form>

        <form className="card panel-form" onSubmit={handleRestoreBackup}>
          <h3>Pulihkan Cadangan Terenkripsi</h3>
          <p className="sub">Dekripsi berkas <code>.json</code> cadangan secara lokal di peramban Anda.</p>
          <label>
            Pilih Berkas Cadangan (.json)
            <input type="file" accept=".json,application/json" onChange={(e) => setRestoreFile(e.target.files?.[0] || null)} required />
          </label>
          <label>
            Frasa Sandi Dekripsi
            <input type="password" value={restorePass} onChange={(e) => setRestorePass(e.target.value)} required />
          </label>
          <button type="submit" className="ghost sm">Pulihkan Metadata</button>
        </form>
      </div>

      {/* 3. Bahasa, Bahasa Sederhana & Mode Hemat Data */}
      <section className="card panel-form" style={{ marginTop: '1.25rem' }}>
        <h3>Bahasa &amp; Mode Hemat Data (Inklusi)</h3>
        <div className="grid2">
          <label>
            Pilihan Bahasa / Gaya Bahasa
            <select value={locale} onChange={(e) => setLocale(e.target.value)}>
              <option value="id">Bahasa Indonesia (Standar)</option>
              <option value="id-simple">Bahasa Indonesia Sederhana (Ramah Trauma)</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="td-step" style={{ cursor: 'pointer', alignSelf: 'end' }}>
            <input type="checkbox" checked={dataSaver} onChange={(e) => setDataSaver(e.target.checked)} />
            <span>
              <strong>Mode Hemat Data:</strong> kurangi animasi dan muatan aset untuk koneksi lambat.
            </span>
          </label>
        </div>
      </section>

      {/* 4. Penukaran Kode Undangan Lembaga (jika masih peran korban) */}
      {!isGuest && role === 'korban' && (
        <form className="card panel-form" style={{ marginTop: '1.25rem' }} onSubmit={handleRedeemInvite}>
          <h3>Tukar Kode Undangan Lembaga</h3>
          <p className="sub">Khusus petugas Pendamping Hukum (LBH/UPTD PPA) atau Penyidik Siber yang memiliki kode undangan sekali pakai dari Admin.</p>
          <label>
            Kode Undangan Sekali Pakai
            <input value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="AMR-PEN-..." required />
          </label>
          <button type="submit" className="ghost sm">Tukar Kode Undangan</button>
        </form>
      )}

      {/* 5. Kunci ECDSA Non-Extractable */}
      <section className="card" style={{ marginTop: '1.25rem' }}>
        <div className="item-head">
          <div>
            <h3>Kunci Penandatangan ECDSA P-256 (IndexedDB Non-Extractable)</h3>
            <p className="sub">Total {keys.length} versi kunci tercatat di perangkat ini.</p>
          </div>
          <button type="button" className="ghost sm" onClick={handleRotate}>Rotasi Kunci Sekarang</button>
        </div>
      </section>
    </>
  )
}
