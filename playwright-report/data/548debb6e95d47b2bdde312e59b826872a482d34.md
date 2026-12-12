# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: amora.spec.js >> Amora AI — E2E Functional & Security Suite >> TEST 7: Verifikator 4 Lapisan Publik membedakan berkas utuh (PASS) vs berkas dimodifikasi 1 byte (FAIL)
- Location: tests\e2e\amora.spec.js:101:3

# Error details

```
Error: page.evaluate: TypeError: Cannot read properties of undefined (reading 'manifest')
    at eval (eval at evaluate (:370:30), <anonymous>:3:37)
    at UtilityScript.evaluate (<anonymous>:372:16)
    at UtilityScript.<anonymous> (<anonymous>:1:44)
```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - link "Langsung ke konten utama" [ref=f1e4] [cursor=pointer]:
    - /url: "#main-content"
  - complementary "Navigasi ruang kerja" [ref=f1e5]:
    - generic [ref=f1e6]:
      - generic [ref=f1e12]:
        - generic [ref=f1e13]: Amora
        - generic [ref=f1e14]: AI
      - button "Ciutkan sidebar" [ref=f1e15] [cursor=pointer]
    - navigation "Menu utama" [ref=f1e19]:
      - generic [ref=f1e20]:
        - generic [ref=f1e21]: GENERAL
        - link "Ringkasan" [ref=f1e22] [cursor=pointer]:
          - /url: /app
      - generic [ref=f1e29]:
        - generic [ref=f1e30]: BUKTI DIGITAL
        - link "Brankas Bukti" [ref=f1e31] [cursor=pointer]:
          - /url: /app/brankas
        - link "Kasus Saya" [ref=f1e37] [cursor=pointer]:
          - /url: /app/kasus-saya
        - link "Verifikator" [ref=f1e45] [cursor=pointer]:
          - /url: /app/verifikator
      - generic [ref=f1e52]:
        - generic [ref=f1e53]: PENANGANAN
        - link "Takedown & Pelaporan" [ref=f1e54] [cursor=pointer]:
          - /url: /app/takedown
        - link "Rujukan Hukum" [ref=f1e59] [cursor=pointer]:
          - /url: /app/hukum
        - link "Bantuan Darurat" [ref=f1e63] [cursor=pointer]:
          - /url: /app/bantuan
    - generic [ref=f1e72]:
      - generic [ref=f1e73]:
        - generic [ref=f1e74]: PRIVASI & KEAMANAN
        - link "Keamanan" [ref=f1e75] [cursor=pointer]:
          - /url: /app/keamanan
        - link "Privasi" [ref=f1e80] [cursor=pointer]:
          - /url: /app/privasi
      - generic [ref=f1e84]:
        - generic [ref=f1e85]:
          - strong [ref=f1e86]: Pelapor Demo
          - generic [ref=f1e87]: Korban
        - button "Keluar akun" [ref=f1e89] [cursor=pointer]:
          - generic [ref=f1e93]: Keluar
  - generic [ref=f1e94]:
    - banner [ref=f1e95]:
      - generic [ref=f1e97]:
        - generic [ref=f1e98]: BUKTI DIGITAL
        - generic [aria-hidden] [ref=f1e99]: /
        - generic [ref=f1e100]: Brankas Bukti
      - generic [ref=f1e101]: Pelapor / Korban
    - main [ref=f1e103]:
      - generic [ref=f1e104]:
        - generic [ref=f1e105]:
          - generic [ref=f1e106]:
            - generic [ref=f1e107]: Preservasi Bukti Digital Lokal
            - heading "Brankas Bukti" [level=1] [ref=f1e108]
            - paragraph [ref=f1e109]: Segel tangkapan layar, video, audio, atau dokumen secara kriptografis di perangkat Anda menggunakan SHA-256 dan tanda tangan ECDSA P-256.
          - generic [ref=f1e110]: Pemrosesan Lokal
        - note [ref=f1e114]:
          - generic [ref=f1e118]:
            - strong [ref=f1e119]: Berkas asli diproses di perangkat Anda dan tidak diunggah ke penyimpanan Amora.
            - paragraph [ref=f1e120]: Saat masuk dengan akun terdaftar, hanya metadata kriptografis (nama berkas, ukuran, hash SHA-256, tanda tangan ECDSA, dan manifes) yang disinkronkan ke akun Anda sesuai pengaturan privasi. Berkas asli tidak pernah diunggah.
        - generic "Tahapan penyegelan bukti" [ref=f1e121]:
          - generic [ref=f1e122]:
            - generic [ref=f1e123]: "1"
            - generic [ref=f1e124]:
              - strong [ref=f1e125]: Pilih Bukti
              - generic [ref=f1e126]: Seret atau pilih berkas
          - generic [ref=f1e127]:
            - generic [ref=f1e128]: "2"
            - generic [ref=f1e129]:
              - strong [ref=f1e130]: Proses Kriptografi
              - generic [ref=f1e131]: SHA-256 & ECDSA P-256
          - generic [ref=f1e132]:
            - generic [ref=f1e133]: "3"
            - generic [ref=f1e134]:
              - strong [ref=f1e135]: Selesai & Unduh
              - generic [ref=f1e136]: Manifes JSON & PDF
        - generic [ref=f1e137]:
          - generic [ref=f1e138]:
            - generic [ref=f1e139]:
              - generic [ref=f1e140]: Langkah 1 — Pilih Bukti
              - heading "Pilih atau Letakkan Berkas Bukti" [level=2] [ref=f1e141]
            - generic [ref=f1e142]: "Format didukung: Gambar, Video, Audio, PDF, Teks"
          - button "Seret & letakkan berkas bukti di sini, atau klik untuk memilih Mendukung PNG, JPG, MP4, MP3, PDF, TXT, dan format berkas digital lainnya. Diproses 100% di peramban." [ref=f1e143] [cursor=pointer]:
            - strong [ref=f1e144]: Seret & letakkan berkas bukti di sini, atau klik untuk memilih
            - generic [ref=f1e145]: Mendukung PNG, JPG, MP4, MP3, PDF, TXT, dan format berkas digital lainnya. Diproses 100% di peramban.
          - generic [ref=f1e146]:
            - generic [ref=f1e151]:
              - text: "Kunci penandatangan aktif (ECDSA P-256 Non-Extractable):"
              - code [ref=f1e152]: fb42caa991e8e932e041…
              - text: (1 versi)
            - button "Rotasi Kunci" [ref=f1e153] [cursor=pointer]
        - generic [ref=f1e154]:
          - generic [ref=f1e155]: Langkah 2 — Memproses Bukti
          - heading "Menjalankan Penghitungan Kriptografi Lokal" [level=3] [ref=f1e156]
          - paragraph [ref=f1e157]: Menandatangani ECDSA P-256 untuk bukti-verifikasi.txt…
          - progressbar [ref=f1e158]
        - generic [ref=f1e160]:
          - heading "Daftar Bukti Tersegel (0)" [level=2] [ref=f1e162]
          - generic [ref=f1e163]: Belum ada bukti yang diamankan. Pilih satu atau lebih berkas pada Langkah 1 di atas untuk memulai.
        - generic [ref=f1e164]: Amora AI adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.
```