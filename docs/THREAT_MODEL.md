# Model Ancaman (`docs/THREAT_MODEL.md`)

## Aktor & Aset Kritis
- **Aset**: Berkas bukti intim/sensitif korban (tidak pernah diunggah), metadata kasus, kunci penandatangan ECDSA, kunci dekripsi paket E2EE, identitas pelapor.
- **Ancaman utama**:
  1. **Pelaku memeriksa perangkat korban secara fisik** → Mitigasi: Panic Wipe penuh (`Keluar cepat` / `Esc` 2x, < 1 detik), Mode Penyamaran (Kalkulator/Catatan berfungsi nyata) + PIN + auto-lock.
  2. **Eskalasi hak akses (pelaku mendaftar sebagai Penyidik/Pendamping)** → Mitigasi: Pendaftaran publik dipaksa `korban` oleh trigger `handle_new_user`; perubahan `profiles.role` oleh klien diblokir trigger `trg_guard_profile_role_change`; peran lembaga hanya lewat kode undangan sekali pakai (`redeem_invite`).
  3. **Kompromi server / kebocoran basis data** → Mitigasi: Berkas asli tidak pernah diunggah; paket kasus dienkripsi E2EE AES-256-GCM dengan kunci hanya di fragmen URL `#k=...`; statistik transparansi menerapkan k-anonymity ≥ 5 kasus.
  4. **Manipulasi riwayat bukti (tampering)** → Mitigasi: SHA-256 + ECDSA P-256 non-extractable + OpenTimestamps/RFC 3161 + `custody_log` append-only dengan hash berantai + pembandingan Merkle root lokal vs AI.
  5. **Kebocoran PII ke penyedia AI pihak ketiga** → Mitigasi: Redaksi PII di klien dan server (`ai-proxy`), autentikasi JWT, rate limiting, validasi JSON ketat, tanpa log isi pesan, serta semua alur inti berjalan tanpa AI.
  6. **Halusinasi pasal hukum** → Mitigasi: Asisten Hukum hanya mengutip dari `legal_corpus` resmi dan wajib menjawab "tidak ditemukan" bila korpus kosong/tidak cocok.
