# Ruang Lingkup Produk — Amora AI

Dokumen ini mencatat keputusan ruang lingkup final (*product scope*) berdasarkan implementasi aktual pada repositori Amora AI.

## Posisi Produk

> *"Platform preservasi bukti digital pra-forensik yang membantu korban KBGO mengamankan bukti secara lokal, membagikannya secara aman kepada pihak berwenang, memverifikasi integritas bukti, dan mengelola tindak lanjut pelaporan melalui alur kerja yang terstruktur dan sadar privasi."*

**Kategori & Keterkaitan SDG:**
- Sub-Tema 1: *Smart Governance & Public Service Web Innovation for Efficient and Transparent Public Services*
- SDG 16: *Peace, Justice, and Strong Institutions*

**Yang BUKAN Merupakan Amora AI:**
- Bukan chatbot AI generik atau konselor kesehatan mental.
- Bukan alat prediksi putusan pengadilan atau nasihat hukum resmi.
- Bukan sistem pelaporan resmi kepolisian dan tidak terintegrasi langsung dengan basis data pemerintah/platform.

---

## 1. Fitur yang Dipertahankan (Core MVP)

| Modul | Implementasi Aktual |
|---|---|
| **Evidence Vault (`/app/brankas`)** | Pemilihan & drag-and-drop lokal, SHA-256, tanda tangan ECDSA P-256 non-extractable di IndexedDB (`amora_keystore_v1`), rotasi kunci, Manifes JSON, Laporan PDF (`jsPDF`), pemberitahuan privasi sebelum penyegelan. |
| **OpenTimestamps (`.ots`)** | Pengiriman hanya digest 32-byte SHA-256 ke calendar OTS, penyimpanan `.ots`, pembedaan status `PENDING` vs `CONFIRMED` (blok Bitcoin `#N`), pencatatan event `OTS_ANCHORED`. |
| **E2EE Case Sharing (`/app/kasus-saya` & `/app/kasus-masuk`)** | Enkripsi AES-256-GCM di peramban, kunci hanya di fragmen `#k=...`, pengaturan masa berlaku (*expiration*), pencabutan seketika (`revoked_at`), batas buka internal aman (`DEFAULT_INTERNAL_MAX_OPENS = 25`), peringatan penyerahan berkas asli terpisah. |
| **Verifikator 4 Lapisan (`/verifikasi` & `/app/verifikator`)** | Satu komponen deterministik bersama (`src/pages/Verifier.jsx`), dapat digunakan publik tanpa login. Memeriksa SHA-256, ECDSA P-256 + fingerprint, status `user_keys`, dan `.ots` (opsional) dengan status `PASS` / `FAIL` / `PENDING` / `UNAVAILABLE`. |
| **Chain of Custody (`custody_log`)** | Append-only SHA-256 hash chain untuk 5 event inti (`EVIDENCE_SEALED`, `OTS_ANCHORED`, `PACKAGE_SHARED_E2EE`, `PACKAGE_OPENED`, `PACKAGE_REVOKED`), proteksi database terhadap `UPDATE`/`DELETE`, dan verifikasi integritas rantai. |
| **Takedown Tracking (`/app/takedown`)** | Alur 4 langkah, siklus status `DISUSUN → DILAPOR → DITANGGAPI → SELESAI / DIEKSKALASI`, pemisahan sumber status (`Dicatat Pengguna` vs `Dikonfirmasi Lembaga`), pengingat tindak lanjut pribadi, nomor tiket, dan tautan kanal resmi. |
| **AI Case Preparation Assistant** | Satu fitur AI pendukung opsional di `/app/kasus-saya` untuk merapikan kronologi, menyusun draf laporan yang dapat diedit, dan daftar periksa persiapan, dengan redaksi PII dan pelabelan `AI` / `SIMULASI`. |
| **Keamanan, RBAC, & Privasi** | 4 peran berbasis server (`korban`, `pendamping`, `penyidik`, `admin`) + Mode Tamu lokal (`MODE TAMU`), RLS Supabase, trigger proteksi peran, undangan lembaga sekali pakai, `consent_log`, dan penghapusan akun/data permanen berkonfirmasi. |

---

## 2. Fitur yang Disederhanakan

1. **Dashboard (`/app`)**: Menampilkan data riil dari penyimpanan pengguna (jumlah bukti, bukti ber-OTS, paket E2EE aktif, catatan takedown, dan 5 aktivitas terbaru) tanpa statistik buatan.
2. **Undangan Lembaga (`/app/admin`)**: Difokuskan pada penerbitan, pencabutan, dan penukaran kode sekali pakai.
3. **Rujukan Hukum (`/app/hukum`)**: Pencarian deterministik langsung pada tabel `legal_corpus` resmi tanpa chatbot generatif.
4. **PWA (`public/sw.js`)**: Menyimpan *shell* statis minimal untuk dukungan offline & hashing lokal tanpa sinkronisasi latar belakang yang kompleks.
5. **Sinkronisasi Data (`src/lib/store.js`)**: Menggunakan pemuatan ulang data langsung (`realtime.enabled: false`) tanpa kompleksitas *multi-tab realtime sync*.
6. **Pengaturan Keamanan (`/app/keamanan`)**: Difokuskan pada status & rotasi kunci ECDSA, keamanan sesi, bahasa antarmuka, penukaran kode undangan, dan keluar aman.
7. **Quick Exit (`src/components/QuickExit.jsx`)**: Keluar cepat non-destruktif ke halaman netral (`window.location.replace`) dan membersihkan `sessionStorage` tanpa menghapus bukti atau kunci IndexedDB pengguna secara tidak terduga.
8. **Berbagi Kasus (`/app/kasus-saya`)**: Antarmuka terpandu 6 langkah dengan pengaturan kedaluwarsa dan pencabutan akses tanpa konfigurasi *max-opens* atau alur permintaan perpanjangan.

---

## 3. Fitur yang Dihapus / Dinonaktifkan dari MVP

Modul berikut telah dihapus dari antarmuka, rute, dan pipeline aktif:

1. AI Safeguard klasifikasi krisis paralel (`/app/hud`, `Hud.jsx`).
2. Draf 3 balasan pengulur waktu untuk pelaku.
3. Generasi skrip audit forensik Python berbasis AI & perbandingan Merkle Root (`/app/sandbox`, `Sandbox.jsx`).
4. Simulasi sidang AI dengan skor kesiapan 0–100% (`/app/uji-sidang`, `Trial.jsx`).
5. Alur pengguna RFC 3161 (`.tsq`/`.tsr`) di antarmuka Brankas dan Verifikator.
6. Alur permintaan dan persetujuan perpanjangan akses paket kasus.
7. Pengaturan batas maksimal pembukaan paket (*max_opens*) oleh pengguna.
8. Mode penyamaran kalkulator/catatan harian (`DisguiseOverlay.jsx`).
9. *Panic Wipe* destruktif otomatis pada tombol Keluar Cepat.
10. Sinkronisasi *realtime* multi-tab yang tidak diperlukan alur inti.
11. Dashboard statistik transparansi publik (`/transparansi`, `Transparency.jsx`, `src/lib/transparency.js`).
12. Fungsi Edge AI legacy tanpa autentikasi (`supabase/functions/ai/index.ts`).

> **Catatan Database:** Tabel, migrasi, dan kebijakan RLS historis pada `supabase/migrations/202612070001_amora_security_full.sql` dipertahankan utuh agar tidak merusak integritas skema produksi tanpa tinjauan migrasi terpisah.

---

## 4. Fitur yang Ditunda ke Roadmap Masa Depan

Lihat [docs/ROADMAP.md](ROADMAP.md) untuk daftar fitur yang ditunda (Audit Forensik Merkle Tree, Simulasi Sidang, Analitik Transparansi Terkelola, Cadangan Terenkripsi, Mode Penyamaran Lanjutan, Sinkronisasi Lintas Perangkat).
