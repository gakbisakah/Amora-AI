# Model Keamanan, Aliran Data & Batasan Privasi — Amora AI

Dokumen ini menjelaskan arsitektur keamanan, aliran data aktual, kontrol kriptografi, mekanisme otorisasi, serta batasan privasi dan AI pada Amora AI.

---

## 1. Aliran Data Aktual

| Jenis Data | Lokasi Pemrosesan & Penyimpanan | Apakah Diunggah ke Server Amora? |
|---|---|---|
| **Berkas Bukti Asli** (foto, video, audio, dokumen) | 100% lokal di peramban pengguna (Web Crypto API) | **TIDAK PERNAH** |
| **Kunci Privat ECDSA P-256** | IndexedDB lokal (`amora_keystore_v1`), `extractable: false` | **TIDAK PERNAH** |
| **Kunci Dekripsi E2EE (`#k=...`)** | Fragmen URL sisi klien (tidak dikirim pada permintaan HTTP) | **TIDAK PERNAH** |
| **Metadata Bukti** (nama, ukuran, MIME, SHA-256, tanda tangan, manifes, `.ots`) | `localStorage` (Mode Tamu) atau tabel `evidence` Supabase (akun terdaftar) | **Ya** (hanya metadata, saat akun terdaftar aktif) |
| **Paket Kasus E2EE** (`ciphertext_b64`, `iv_b64`, `expires_at`, `revoked_at`) | `localStorage` (Mode Tamu) atau tabel `case_packages` Supabase | **Ya** (hanya ciphertext terenkripsi AES-256-GCM) |
| **Chain of Custody** (`custody_log`) | `localStorage` (Mode Tamu) atau tabel `custody_log` PostgreSQL via RPC `append_custody_log` | **Ya** (saat akun terdaftar aktif) |
| **Digest 32-byte SHA-256 untuk `.ots`** | Dikirim ke server calendar OpenTimestamps hanya saat pengguna menekan tombol cap waktu | Hanya 32-byte digest ke calendar OTS |
| **Kronologi Terredaksi PII untuk AI** | Redaksi PII di klien (`src/lib/security.js`) & server (`ai-proxy` / `/api/ai`) sebelum ke penyedia LLM | Hanya teks terredaksi, hanya atas aksi eksplisit pengguna |

---

## 2. Kontrol Kriptografi

1. **Integritas Berkas (`SHA-256`)**: Dihitung lokal via `crypto.subtle.digest('SHA-256', ...)`. Perubahan 1 byte menghasilkan digest yang berbeda total.
2. **Tanda Tangan Digital (`ECDSA P-256`)**: Kunci dibuat dengan `extractable: false` sehingga kunci privat tidak dapat diekspor oleh JavaScript. Payload tanda tangan mengikat versi, digest SHA-256, waktu ISO-8601, dan sidik jari kunci (`2|<sha256>|<ts>|<fingerprint>`).
3. **Enkripsi Berbagi Kasus (`AES-256-GCM`)**: Kunci acak 256-bit dan IV acak 96-bit dihasilkan via `crypto.getRandomValues` untuk setiap paket. Perubahan 1 karakter pada ciphertext akan gagal autentikasi GCM.
4. **Higiene Log**: Kode `src/lib/cases.js` dan `src/lib/crypto.js` tidak mencatat fragmen kunci `#k=...` ataupun isi plaintext kasus ke `console`.
5. **Pembersihan Address Bar**: Halaman `/app/kasus-masuk` segera memanggil `window.history.replaceState(null, '', '/app/kasus-masuk')` setelah membaca `#k=...` agar kunci tidak tertinggal di bilah alamat.

---

## 3. Otorisasi & Keamanan Server (Supabase)

- **Role Server-Authoritative**: Peran pengguna (`korban`, `pendamping`, `penyidik`, `admin`) dibaca dari tabel `profiles` di server. Pendaftaran publik selalu memaksa peran awal `korban` melalui trigger `handle_new_user`.
- **Proteksi Eskalasi Peran**: Trigger `trg_guard_profile_role_change` menolak perubahan langsung kolom `profiles.role` dari klien. Perubahan peran lembaga hanya dapat terjadi melalui fungsi `SECURITY DEFINER` `redeem_invite(p_code)` dengan kode undangan sekali pakai.
- **Row Level Security (RLS)**: Diaktifkan pada seluruh tabel aplikasi (`profiles`, `evidence`, `takedown_cases`, `case_packages`, `custody_log`, `user_keys`, `institution_invites`, `legal_corpus`, `consent_log`).
- **Chain of Custody Append-Only**: Trigger `trg_block_custody_mutation` menolak `UPDATE` dan `DELETE` pada `custody_log`. Log lokal pada Mode Tamu diberi label eksplisit tidak setara ketahanan anti-ubah server.
- **Otorisasi Pembukaan Paket**: RPC `open_case_package` memeriksa peran penerima, status pencabutan (`revoked_at`), kedaluwarsa (`expires_at`), dan batas internal (`max_opens`) secara atomik di server pada setiap pembukaan.
- **Kunci API AI Server-Side**: `GROQ_API_KEY` hanya dibaca di `supabase/functions/ai-proxy/index.ts` (Deno.env) atau `api/ai.js` (process.env), tidak pernah menggunakan prefiks `VITE_` atau masuk ke bundle frontend.

---

## 4. Batasan Privasi, Kriptografi, dan AI (Transparansi Jujur)

1. **Bukan 100% Lokal untuk Akun Terdaftar**: Berkas asli tidak pernah diunggah, namun metadata kriptografis, ciphertext paket, dan catatan takedown disinkronkan ke Supabase saat pengguna masuk akun terdaftar.
2. **Kebocoran Tautan `#k=...` di Sisi Klien**: Meski fragmen `#k=...` tidak dikirim pada permintaan HTTP, tautan lengkap tetap dapat terekspos melalui clipboard, tangkapan layar, ekstensi peramban, atau aplikasi pesan jika disebarkan sembarangan. Pengguna diberi peringatan eksplisit sebelum menyalin tautan.
3. **Batasan Pencabutan Akses & Penghapusan Akun**: Pencabutan akses memblokir pembukaan baru di server dan penghapusan akun menghapus data milik akun dari server serta perangkat lokal, tetapi **tidak dapat menghapus** salinan yang telah diunduh atau didekripsi sebelumnya oleh penerima.
4. **Batasan Cap Waktu & Verifikasi**: Cap waktu OpenTimestamps membuktikan keberadaan berkas pada/sebelum waktu penyegelan, bukan tanggal terjadinya tindak pidana. Verifikasi 4 lapisan membuktikan keutuhan berkas sejak disegel, bukan jaminan otomatis kelayakan pembuktian di pengadilan.
5. **Batasan AI Case Preparation Assistant**:
   - Hanya berfungsi merapikan kronologi, menyusun draf laporan yang dapat diedit, dan daftar periksa persiapan.
   - Dilarang mendiagnosis kondisi mental, menentukan kesalahan hukum, menjamin keberhasilan takedown, membuat balasan untuk pelaku, atau mengarang pasal hukum di luar `legal_corpus`.
   - Jika layanan AI server tidak tersedia, sistem menampilkan simulasi lokal dengan label eksplisit `SIMULASI`.
