# Peta Jalan Pengembangan (Roadmap) — Amora AI

Fitur berikut secara sadar **ditunda dari MVP saat ini** agar Amora AI tetap terfokus, stabil, mudah dipahami korban, dan dapat diverifikasi secara menyeluruh. Fitur-fitur di bawah ini **tidak ditampilkan sebagai fitur aktif** di antarmuka aplikasi.

| No | Fitur yang Ditunda | Alasan Penundaan & Prasyarat Sebelum Rilis |
|---|---|---|
| 1 | **Audit Forensik Merkle Tree** | Memerlukan standar verifikasi forensik lintas alat dan validasi bersama praktisi laboratorium forensik digital tanpa bergantung pada skrip generatif AI. |
| 2 | **Simulasi Sidang / Evaluasi Kesiapan Pembuktian** | Skor probabilistik berbasis AI (0–100%) berisiko disalahartikan sebagai prediksi hukum. Memerlukan tinjauan etika hukum dan ahli acara pidana. |
| 3 | **Analitik Transparansi Publik Data Riil** | Memerlukan tata kelola data resmi, ambang *k-anonymity* teraudit, dan mekanisme validasi sumber laporan agar tidak menampilkan data belum terverifikasi. |
| 4 | **Cadangan Terenkripsi & Pemulihan (Backup & Restore)** | Memerlukan desain pemulihan frasa sandi dan migrasi kunci non-extractable yang jelas agar pengguna tidak mengalami kehilangan data permanen. |
| 5 | **Mode Penyamaran Lanjutan (Disguise Mode)** | Memerlukan pengujian aksesibilitas dan skenario darurat pengguna agar tidak membingungkan korban saat membutuhkan akses cepat ke bukti. |
| 6 | **Sinkronisasi Multi-Tab & Lintas Perangkat Lanjutan** | Tidak esensial untuk alur inti preservasi lokal; memerlukan penyelesaian konflik status dan jaminan keamanan sesi lintas perangkat. |

> **Kebijakan Skema Database:** Struktur tabel dan kebijakan RLS historis pada migrasi Supabase yang terkait dengan kapabilitas yang ditunda dipertahankan utuh hingga dilakukan tinjauan migrasi basis data secara terpisah.
