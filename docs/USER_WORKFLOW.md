# Alur Pengguna & Pemetaan Rute — Amora AI

Dokumen ini mendokumentasikan struktur rute final, hak akses peran (RBAC), serta alur kerja pengguna dari ujung ke ujung (*end-to-end*) sesuai implementasi aktual di `src/App.jsx` dan `config.json`.

---

## 1. Struktur Rute & Matriks Hak Akses (RBAC)

### Halaman Publik (Tanpa Login)

| Rute | Halaman | Keterangan |
|---|---|---|
| `/` | Landing Page (`Landing.jsx`) | 7 bagian: Hero, Penjelasan Masalah, Cara Kerja, Prinsip Privasi & Keamanan, Fitur Inti, Bantuan Resmi, CTA Akhir, serta widget uji SHA-256 lokal. |
| `/masuk` | Login (`Auth.jsx`) | Masuk akun terdaftar atau pilih eksplisit **Mode Tamu** lokal. |
| `/daftar` | Pendaftaran (`Auth.jsx`) | Pendaftaran publik selalu menetapkan peran `korban` dari server (tanpa dropdown peran). Opsional memasukkan kode undangan lembaga. |
| `/verifikasi` | Verifikator 4 Lapisan (`Verifier.jsx`) | Verifikasi publik tanpa login untuk berkas asli + Manifes JSON + `.ots` (opsional). |
| `/bantuan` | Bantuan Darurat (`Support.jsx`) | Direktori layanan darurat & resmi (Darurat, Pendampingan Korban, Pelaporan Konten, Bantuan Hukum, Keamanan Digital). |

### Halaman Ruang Kerja Terautentikasi (`/app/*`)

| Rute | Halaman | `korban` / `guest` | `pendamping` | `penyidik` | `admin` |
|---|---|:---:|:---:|:---:|:---:|
| `/app` | Dashboard Ringkasan | Ya | Ya | Ya | Ya |
| `/app/brankas` | Brankas Bukti Lokal | **Ya** | — | — | — |
| `/app/kasus-saya` | Kasus Saya & Berbagi E2EE + AI Case Prep | **Ya** | — | — | — |
| `/app/kasus-masuk` | Kasus Masuk (Dekripsi E2EE) | — | **Ya** | **Ya** | — |
| `/app/verifikator` | Verifikator 4 Lapisan (komponen sama dgn `/verifikasi`) | Ya | Ya | Ya | Ya |
| `/app/takedown` | Takedown & Pelaporan | **Ya** | **Ya** | — | — |
| `/app/hukum` | Pencarian Rujukan Hukum Resmi | Ya | Ya | Ya | Ya |
| `/app/bantuan` | Bantuan Darurat | Ya | Ya | Ya | Ya |
| `/app/admin` | Undangan Lembaga | — | — | — | **Ya** |
| `/app/keamanan` | Pengaturan Keamanan | Ya | Ya | Ya | Ya |
| `/app/privasi` | Privasi & Persetujuan | Ya | Ya | Ya | Ya |

> **Catatan:** Mode Tamu (`guest`) menampilkan indikator permanen `MODE TAMU` di header, sidebar, dan spanduk konten, serta menyimpan data secara lokal di peramban.

---

## 2. Alur Kerja Inti

### Alur A — Preservasi Bukti Lokal (`/app/brankas`)
1. **Langkah 1 — Pilih Bukti**: Korban membaca pemberitahuan privasi, lalu menyeret atau memilih berkas asli (gambar, video, audio, PDF, teks).
2. **Langkah 2 — Proses Kriptografi**: Peramban menghitung digest `SHA-256`, menandatangani payload dengan kunci privat `ECDSA P-256` non-extractable di IndexedDB, menyusun Manifes JSON, dan mencatat event `EVIDENCE_SEALED` ke Chain of Custody. Berkas asli **tidak diunggah**.
3. **Langkah 3 — Selesai & Unduh**: Korban melihat nomor referensi (`AMR-...`), menyalin hash SHA-256, mengunduh **Laporan PDF** dan **Manifes JSON**, serta opsional membuat cap waktu **OpenTimestamps (`.ots`)** yang mencatat `OTS_ANCHORED` dengan status jelas (`PENDING` / `CONFIRMED`).

### Alur B — Berbagi Kasus E2EE & Penyerahan Berkas Asli (`/app/kasus-saya` → `/app/kasus-masuk`)
1. Korban memilih metadata bukti tersegel, mengisi judul & kronologi (opsional merapikan draf melalui **AI Case Preparation Assistant** yang menyamarkan PII).
2. Korban memilih peran penerima (`pendamping` atau `penyidik`), mengatur masa berlaku (1–720 jam), dan menyetujui peringatan privasi.
3. Peramban mengenkripsi payload metadata dengan `AES-256-GCM` dan hanya mengirim `ciphertext_b64` + `iv_b64` ke database. Tautan berbagi `/app/kasus-masuk?pkg=<id>#k=<kunci>` dibuat dan event `PACKAGE_SHARED_E2EE` dicatat.
4. Korban mengirimkan tautan lewat saluran aman **serta menyerahkan berkas bukti asli secara terpisah** melalui saluran aman yang disepakati.
5. Penerima membuka tautan di `/app/kasus-masuk`. Address bar langsung dibersihkan dari `#k=...`, server memvalidasi peran/kedaluwarsa/pencabutan via RPC `open_case_package`, peramban mendekripsi lokal, mencatat `PACKAGE_OPENED`, dan menampilkan rantai custody serta pintasan ke Verifikator.
6. Korban dapat mencabut akses sewaktu-waktu (`PACKAGE_REVOKED`), yang memblokir pembukaan baru di server (tidak dapat menghapus salinan yang sudah diunduh penerima).

### Alur C — Verifikasi 4 Lapisan (`/verifikasi` & `/app/verifikator`)
1. Pengunjung atau petugas memasukkan berkas bukti asli, Manifes JSON, dan opsional berkas `.ots`.
2. Peramban mengevaluasi secara lokal:
   - Lapisan 1: SHA-256 berkas asli vs manifes (`PASS` / `FAIL`).
   - Lapisan 2: Tanda tangan ECDSA P-256, keterikatan hash, dan fingerprint (`PASS` / `FAIL`).
   - Lapisan 3: Status kunci di registri `user_keys` (`PASS` aktif / `PENDING` dirotasi / `UNAVAILABLE`).
   - Lapisan 4: Atestasi OpenTimestamps (`PASS` terkonfirmasi blok Bitcoin / `PENDING` / `FAIL` / `UNAVAILABLE`).
3. Kesimpulan keseluruhan hanya `PASS` apabila lapisan wajib lulus dan tidak ada lapisan gagal.

### Alur D — Takedown & Tindak Lanjut (`/app/takedown`)
1. Korban atau Pendamping memilih kategori insiden, platform tujuan, dan pengingat pribadi (jam).
2. Sistem menyajikan daftar periksa terstruktur dan tautan pelaporan resmi platform serta kanal RI (Komdigi, SAPA 129, Patroli Siber, StopNCII).
3. Status bergerak sesuai aturan transisi (`DISUSUN → DILAPOR → DITANGGAPI → SELESAI / DIEKSKALASI`) dengan label sumber status yang jelas (**Dicatat Pengguna** vs **Dikonfirmasi Lembaga**). Korban tidak dapat memalsukan status konfirmasi lembaga.
