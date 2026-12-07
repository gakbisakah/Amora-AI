# Penilaian Dampak Pelindungan Data Pribadi / DPIA (`docs/DPIA.md`)

Disusun mengacu pada prinsip **UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)**.

## 1. Deskripsi Pemrosesan Data
- **Tujuan**: Preservasi bukti digital pra-forensik bagi korban KBGO, penyaluran bukti terenkripsi ke Pendamping/Penyidik atas persetujuan korban, pelacakan takedown & SLA, serta statistik transparansi agregat anonim.
- **Minimisasi Data (Zero-Upload)**: Berkas foto, video, dan tangkapan layar asli **tidak pernah diunggah atau disimpan** di server Amora AI.

## 2. Kategori Data
| Kategori | Lokasi Penyimpanan | Keterangan |
|---|---|---|
| Berkas bukti asli | Hanya perangkat korban | Tidak pernah dikirim ke jaringan |
| Kunci privat ECDSA P-256 | IndexedDB lokal (non-extractable) | Tidak dapat diekspor; terhapus pada Panic Wipe |
| Metadata bukti (hash, manifes, cap waktu) | Lokal / Supabase (RLS milik sendiri) | Tidak memuat konten berkas asli |
| Paket berbagi kasus | Supabase `case_packages` (ciphertext saja) | Kunci dekripsi hanya di fragmen `#k=...` |
| Log persetujuan | Supabase `consent_log` / lokal | Mencatat persetujuan eksplisit per tujuan |
| Agregat transparansi | Supabase `transparency_optin` (opt-in) | Hanya ditampilkan jika kelompok ≥ 5 kasus |

## 3. Hak Subjek Data (UU PDP)
- **Hak Informasi & Persetujuan**: Dikelola di halaman `/app/privasi` dan dicatat di `consent_log`.
- **Hak Pencabutan Akses**: Korban dapat mencabut akses paket E2EE kapan saja (`revoked_at`).
- **Hak Penghapusan**: Fungsi `delete_my_account_and_data()` + `panicWipe()` menghapus seluruh data server dan lokal secara permanen.
- **Nol Pelacak Pihak Ketiga**: Tidak ada Google Analytics, Meta Pixel, atau SDK pelacakan pihak ketiga.
