# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: amora.spec.js >> Amora AI — E2E Functional & Security Suite >> TEST 1 & 12: Zero Raw File Upload saat penyegelan Brankas & E2EE sharing, serta Quick Exit tidak menghapus bukti
- Location: tests\e2e\amora.spec.js:27:3

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/app$/
Received string:  "http://127.0.0.1:4173/masuk"
Timeout: 5000ms

Call log:
  - Expect "toHaveURL" with timeout 5000ms
    13 × locator resolved to <html lang="id">…</html>
       - unexpected value "http://127.0.0.1:4173/masuk"

```

```yaml
- complementary:
  - text: Amora AI
  - heading "Amankan Bukti Digital. Tetap Utuh di Perangkat Anda." [level=2]
  - paragraph: Sidik jari SHA-256, tanda tangan ECDSA non-extractable, enkripsi E2EE, dan laporan pra-forensik diproses 100% lokal tanpa mengunggah berkas asli.
  - text: 100% Lokal • Tanpa Unggah Berkas •
  - link "Verifikasi Publik →":
    - /url: /verifikasi
- main:
  - link "Kembali ke beranda":
    - /url: /
  - text: SESI MASUK AKUN
  - heading "Masuk ke Amora AI" [level=1]
  - paragraph: Masukkan email dan kata sandi Anda. Sandi salah akan ditolak demi keamanan data.
  - tablist "Pilih mode autentikasi":
    - tab "Masuk" [selected]
    - tab "Daftar Akun Baru"
  - text: Alamat Email
  - textbox "Alamat Email":
    - /placeholder: nama@email.com
  - text: Kata Sandi
  - textbox "Kata Sandi Lihat kata sandi":
    - /placeholder: Masukkan kata sandi
  - button "Lihat kata sandi": Lihat
  - button "Memproses…" [disabled]
  - text: "Masuk cepat dengan akun terverifikasi per peran:"
  - group "Masuk cepat per peran":
    - button "Korban Pelapor / Korban Memproses sesi…" [disabled]:
      - text: Korban
      - strong: Pelapor / Korban
      - text: Memproses sesi…
    - button "Pendamping Pendamping Hukum / LBH uji.amora.1796552414530@example.com" [disabled]:
      - text: Pendamping
      - strong: Pendamping Hukum / LBH
      - text: uji.amora.1796552414530@example.com
    - button "Penyidik Petugas / Penyidik Siber penyidik@amora.id" [disabled]:
      - text: Penyidik
      - strong: Petugas / Penyidik Siber
      - text: penyidik@amora.id
    - button "Admin Administrator Lembaga admin@amora.id" [disabled]:
      - text: Admin
      - strong: Administrator Lembaga
      - text: admin@amora.id
  - link "Verifikator Publik (Tanpa Login)":
    - /url: /verifikasi
  - text: ·
  - link "Bantuan Darurat":
    - /url: /bantuan
- status:
  - text: AUTENTIKASI AMORA AI
  - strong: Membuka Ruang Kerja…
  - paragraph: Memverifikasi kredensial dan menyelaraskan peran keamanan Anda.
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test'
  2   | 
  3   | test.describe('Amora AI — E2E Functional & Security Suite', () => {
  4   |   test('TEST 12: Halaman publik /, /verifikasi, /bantuan, /masuk, /daftar dapat diakses tanpa login dan tanpa /transparansi', async ({ page }) => {
  5   |     await page.goto('/')
  6   |     await expect(
  7   |       page.getByRole('heading', { name: /Jembatan bukti digital yang utuh antara warga dan layanan hukum\./i })
  8   |     ).toBeVisible()
  9   |     await expect(page.getByRole('button', { name: /Masuk Akun/i }).first()).toBeVisible()
  10  | 
  11  |     await page.goto('/verifikasi')
  12  |     await expect(page.getByRole('heading', { name: /Verifikator Bukti Digital/i })).toBeVisible()
  13  | 
  14  |     await page.goto('/bantuan')
  15  |     await expect(page.getByRole('heading', { name: /Bantuan & Dukungan Darurat/i })).toBeVisible()
  16  | 
  17  |     // Rute yang dihapus dari MVP (/transparansi) dialihkan aman ke /
  18  |     await page.goto('/transparansi')
  19  |     await expect(page).toHaveURL(/\/$/)
  20  | 
  21  |     // Halaman daftar tidak mengekspos pilihan peran bebas
  22  |     await page.goto('/daftar')
  23  |     await expect(page.getByRole('heading', { name: /Buat Akun Baru/i })).toBeVisible()
  24  |     await expect(page.locator('select')).toHaveCount(0)
  25  |   })
  26  | 
  27  |   test('TEST 1 & 12: Zero Raw File Upload saat penyegelan Brankas & E2EE sharing, serta Quick Exit tidak menghapus bukti', async ({ page }) => {
  28  |     const SECRET_SENTINEL = 'RAHASIA_BERKAS_ASLI_KORBAN_TIDAK_BOLEH_TERKIRIM_998877'
  29  |     const leakedRequests = []
  30  |     const storageUploads = []
  31  | 
  32  |     page.on('request', (req) => {
  33  |       const url = req.url()
  34  |       const postData = req.postData() || ''
  35  |       if (postData.includes(SECRET_SENTINEL)) {
  36  |         leakedRequests.push(url)
  37  |       }
  38  |       if (url.includes('/storage/v1/object')) {
  39  |         storageUploads.push(url)
  40  |       }
  41  |     })
  42  | 
  43  |     await page.goto('/masuk')
  44  |     await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
> 45  |     await expect(page).toHaveURL(/\/app$/)
      |                        ^ Error: expect(page).toHaveURL(expected) failed
  46  | 
  47  |     // Brankas Bukti — Langkah 1 -> 2 -> 3
  48  |     await page.goto('/app/brankas')
  49  |     await expect(
  50  |       page.getByText(/Berkas asli diproses di perangkat Anda dan tidak diunggah ke penyimpanan Amora\./i)
  51  |     ).toBeVisible()
  52  | 
  53  |     const fileInput = page.locator('input[type="file"]').first()
  54  |     await fileInput.setInputFiles({
  55  |       name: 'bukti-rahasia.txt',
  56  |       mimeType: 'text/plain',
  57  |       buffer: Buffer.from(SECRET_SENTINEL, 'utf8'),
  58  |     })
  59  | 
  60  |     await expect(page.locator('td', { hasText: 'bukti-rahasia.txt' }).first()).toBeVisible({ timeout: 10000 })
  61  |     expect(leakedRequests).toHaveLength(0)
  62  |     expect(storageUploads).toHaveLength(0)
  63  | 
  64  |     // Kasus Saya & Berbagi E2EE (6 langkah) + AI Case Preparation Assistant
  65  |     await page.goto('/app/kasus-saya')
  66  |     await page.getByPlaceholder(/Dokumentasi Ancaman/i).fill('Kasus Uji E2E')
  67  |     await page.getByPlaceholder(/Tuliskan urutan kejadian/i).fill('Pelaku menghubungi saya di budi@example.com nomor 081234567890.')
  68  |     await page.locator('input[type="checkbox"]').first().check()
  69  |     await page.locator('input[type="checkbox"]').last().check()
  70  |     await page.getByRole('button', { name: /Enkripsi & Bagikan Paket/i }).click()
  71  |     await expect(page.locator('.share-url-code')).toBeVisible()
  72  |     expect(leakedRequests).toHaveLength(0)
  73  |     expect(storageUploads).toHaveLength(0)
  74  | 
  75  |     // Takedown tracking
  76  |     await page.goto('/app/takedown')
  77  |     await page.getByRole('button', { name: /Buat Daftar Periksa & Pelacak/i }).click()
  78  |     await expect(page.getByText(/Dicatat Pengguna/i).first()).toBeVisible()
  79  | 
  80  |     // Rujukan Hukum resmi (korpus kosong deterministik -> pesan tepat)
  81  |     await page.route('**/rest/v1/legal_corpus*', (route) =>
  82  |       route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  83  |     )
  84  |     await page.goto('/app/hukum')
  85  |     await page.getByPlaceholder(/kekerasan seksual berbasis elektronik/i).fill('pemerasan')
  86  |     await page.getByRole('button', { name: /Cari Rujukan Resmi/i }).click()
  87  |     await expect(page.getByText('Tidak ditemukan rujukan resmi yang sesuai.')).toBeVisible()
  88  | 
  89  |     // Privasi: Modal konfirmasi penghapusan akun
  90  |     await page.goto('/app/privasi')
  91  |     await page.getByRole('button', { name: /Hapus Data & Akun Permanen/i }).click()
  92  |     await expect(page.getByRole('dialog')).toBeVisible()
  93  |     await page.getByRole('button', { name: 'Batal' }).click()
  94  |     await expect(page.getByRole('dialog')).toHaveCount(0)
  95  | 
  96  |     // Verifikasi bukti masih utuh di Brankas (tersimpan di akun)
  97  |     await page.goto('/app/brankas')
  98  |     await expect(page.locator('td', { hasText: 'bukti-rahasia.txt' }).first()).toBeVisible({ timeout: 10000 })
  99  |   })
  100 | 
  101 |   test('TEST 7: Verifikator 4 Lapisan Publik membedakan berkas utuh (PASS) vs berkas dimodifikasi 1 byte (FAIL)', async ({ page }) => {
  102 |     // Segel bukti dulu dengan akun Pelapor untuk mendapatkan Manifes JSON asli yang valid
  103 |     await page.goto('/masuk')
  104 |     await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
  105 |     await expect(page).toHaveURL(/\/app$/)
  106 |     await page.goto('/app/brankas')
  107 | 
  108 |     const originalContent = 'ISI_BUKTI_ASLI_UNTUK_VERIFIKATOR_4_LAPISAN'
  109 |     await page.locator('input[type="file"]').first().setInputFiles({
  110 |       name: 'bukti-verifikasi.txt',
  111 |       mimeType: 'text/plain',
  112 |       buffer: Buffer.from(originalContent, 'utf8'),
  113 |     })
  114 |     await expect(page.getByText('bukti-verifikasi.txt').first()).toBeVisible()
  115 | 
  116 |     // Unduh manifes JSON asli langsung dari tombol JSON di Brankas Bukti
  117 |     const [download] = await Promise.all([
  118 |       page.waitForEvent('download'),
  119 |       page.locator('tr', { hasText: 'bukti-verifikasi.txt' }).first().getByRole('button', { name: 'JSON' }).click(),
  120 |     ])
  121 |     const downloadPath = await download.path()
  122 |     const fs = await import('node:fs')
  123 |     const manifestJson = fs.readFileSync(downloadPath, 'utf8')
  124 | 
  125 |     // Buka Verifikator publik tanpa login
  126 |     await page.goto('/verifikasi')
  127 |     const inputs = page.locator('input[type="file"]')
  128 |     await inputs.nth(0).setInputFiles({
  129 |       name: 'bukti-verifikasi.txt',
  130 |       mimeType: 'text/plain',
  131 |       buffer: Buffer.from(originalContent, 'utf8'),
  132 |     })
  133 |     await inputs.nth(1).setInputFiles({
  134 |       name: 'bukti-verifikasi.txt.manifest.json',
  135 |       mimeType: 'application/json',
  136 |       buffer: Buffer.from(manifestJson, 'utf8'),
  137 |     })
  138 | 
  139 |     await expect(page.getByText(/INTEGRITAS WAJIB TERVERIFIKASI/i)).toBeVisible()
  140 |     await expect(page.getByText('Bukti Waktu Tidak Disertakan')).toBeVisible()
  141 | 
  142 |     // Modifikasi 1 byte pada berkas asli -> WAJIB FAIL dan tidak pernah menampilkan VALID
  143 |     await inputs.nth(0).setInputFiles({
  144 |       name: 'bukti-verifikasi.txt',
  145 |       mimeType: 'text/plain',
```