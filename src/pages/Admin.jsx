import { useEffect, useState } from 'react'
import { Copy, Check, Users } from 'lucide-react'
import config from '../../config.json'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { generateSecureToken } from '../lib/security.js'

const LOCAL_INVITES_KEY = config.storageKeys.invitesLocal

function loadLocalInvites() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_INVITES_KEY) || '[]')
  } catch {
    return []
  }
}

export default function Admin() {
  const { user, isGuest } = useAuth()
  const [invites, setInvites] = useState([])
  const [targetRole, setTargetRole] = useState('pendamping')
  const [institution, setInstitution] = useState('')
  const [expiresDays, setExpiresDays] = useState(7)
  const [createdCode, setCreatedCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const loadInvites = async () => {
    if (supabase && !isGuest) {
      const { data, error } = await supabase
        .from(config.supabase.tables.institutionInvites)
        .select('*')
        .order('created_at', { ascending: false })
      if (!error && data) {
        setInvites(data)
        return
      }
    }
    setInvites(loadLocalInvites())
  }

  useEffect(() => {
    loadInvites()
  }, [])

  const createInvite = async (e) => {
    e.preventDefault()
    setErr('')
    setCreatedCode('')
    if (!institution.trim()) {
      setErr('Nama lembaga wajib diisi.')
      return
    }
    setBusy(true)
    try {
      const code = `AMR-${targetRole.slice(0, 3).toUpperCase()}-${generateSecureToken(9).toUpperCase()}`
      const expiresAt = new Date(Date.now() + Number(expiresDays) * 86400000).toISOString()

      if (supabase && !isGuest) {
        const { error } = await supabase.from(config.supabase.tables.institutionInvites).insert({
          code,
          role: targetRole,
          institution_name: institution.trim(),
          created_by: user.id,
          expires_at: expiresAt,
        })
        if (error) throw error
      } else {
        const next = [
          {
            id: crypto.randomUUID(),
            code,
            role: targetRole,
            institution_name: institution.trim(),
            expires_at: expiresAt,
            used_at: null,
            revoked_at: null,
            created_at: new Date().toISOString(),
          },
          ...loadLocalInvites(),
        ]
        localStorage.setItem(LOCAL_INVITES_KEY, JSON.stringify(next))
      }
      setCreatedCode(code)
      setInstitution('')
      await loadInvites()
    } catch (x) {
      setErr(x.message || 'Gagal menerbitkan undangan.')
    } finally {
      setBusy(false)
    }
  }

  const revokeInvite = async (id) => {
    const now = new Date().toISOString()
    if (supabase && !isGuest) {
      await supabase
        .from(config.supabase.tables.institutionInvites)
        .update({ revoked_at: now })
        .eq('id', id)
    } else {
      const next = loadLocalInvites().map((i) => (i.id === id ? { ...i, revoked_at: now } : i))
      localStorage.setItem(LOCAL_INVITES_KEY, JSON.stringify(next))
    }
    await loadInvites()
  }

  const copyCode = () => {
    if (!createdCode) return
    navigator.clipboard?.writeText(createdCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Administrasi Akses Kelembagaan</span>
          <h1>Undangan Lembaga</h1>
          <p className="sub">
            Terbitkan dan cabut kode undangan sekali pakai untuk peran Pendamping Hukum (LBH/UPTD PPA) atau Penyidik Siber terverifikasi.
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {createdCode && (
        <div className="ok" role="status">
          <div className="hash-copy-row">
            <span>
              Kode undangan sekali pakai berhasil dibuat: <code>{createdCode}</code>
            </span>
            <button type="button" className="btn-secondary sm" onClick={copyCode}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Tersalin' : 'Salin Kode'}
            </button>
          </div>
        </div>
      )}

      <form className="card panel-form" onSubmit={createInvite}>
        <div className="grid3">
          <label>
            Peran yang Diundang
            <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
              <option value="pendamping">Pendamping Hukum / LBH</option>
              <option value="penyidik">Petugas / Penyidik Siber</option>
            </select>
          </label>
          <label>
            Nama Lembaga Resmi
            <input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Contoh: LBH APIK Jakarta / Unit Siber Polda"
              required
            />
          </label>
          <label>
            Masa Berlaku (hari)
            <input
              type="number"
              min={1}
              max={30}
              value={expiresDays}
              onChange={(e) => setExpiresDays(e.target.value)}
            />
          </label>
        </div>
        <div className="form-actions-end">
          <button type="submit" className="btn-primary" disabled={busy}>
            <Users size={16} aria-hidden="true" />
            {busy ? 'Menerbitkan…' : 'Terbitkan Kode Undangan'}
          </button>
        </div>
      </form>

      <section style={{ marginTop: '1.75rem' }}>
        <h2>Daftar Undangan ({invites.length})</h2>
        {invites.length === 0 ? (
          <div className="empty">Belum ada kode undangan diterbitkan.</div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Peran</th>
                  <th>Lembaga</th>
                  <th>Status</th>
                  <th>Kedaluwarsa</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((inv) => {
                  const status = inv.revoked_at
                    ? 'Dicabut'
                    : inv.used_at
                      ? 'Terpakai'
                      : new Date(inv.expires_at) < new Date()
                        ? 'Kedaluwarsa'
                        : 'Aktif'
                  return (
                    <tr key={inv.id}>
                      <td data-label="Kode"><code>{inv.code}</code></td>
                      <td data-label="Peran">{inv.role}</td>
                      <td data-label="Lembaga">{inv.institution_name}</td>
                      <td data-label="Status">
                        <span className={`status-pill ${status === 'Aktif' ? 'good' : status === 'Dicabut' ? 'bad' : 'neutral'}`}>
                          {status}
                        </span>
                      </td>
                      <td data-label="Kedaluwarsa">{new Date(inv.expires_at).toLocaleDateString('id-ID')}</td>
                      <td data-label="Aksi">
                        {status === 'Aktif' && (
                          <button type="button" className="btn-danger sm" onClick={() => revokeInvite(inv.id)}>
                            Cabut
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
