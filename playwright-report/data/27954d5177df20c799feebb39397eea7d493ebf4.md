# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: amora.spec.js >> Amora AI — E2E Functional & Security Suite >> TEST 1 & 12: Zero Raw File Upload saat penyegelan Brankas & E2EE sharing, serta Quick Exit tidak menghapus bukti
- Location: tests\e2e\amora.spec.js:27:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByPlaceholder(/Dokumentasi Ancaman/i)

```

# Page snapshot

```yaml
- generic [ref=f2e3]:
  - link "Langsung ke konten utama" [ref=f2e4] [cursor=pointer]:
    - /url: "#main-content"
  - complementary "Navigasi ruang kerja" [ref=f2e5]:
    - generic [ref=f2e6]:
      - generic [ref=f2e12]:
        - generic [ref=f2e13]: Amora
        - generic [ref=f2e14]: AI
      - button "Ciutkan sidebar" [ref=f2e15] [cursor=pointer]
    - navigation "Menu utama" [ref=f2e19]:
      - generic [ref=f2e20]:
        - generic [ref=f2e21]: GENERAL
        - link "Ringkasan" [ref=f2e22] [cursor=pointer]:
          - /url: /app
      - generic [ref=f2e29]:
        - generic [ref=f2e30]: BUKTI DIGITAL
        - link "Brankas Bukti" [ref=f2e31] [cursor=pointer]:
          - /url: /app/brankas
        - link "Kasus Saya" [ref=f2e37] [cursor=pointer]:
          - /url: /app/kasus-saya
        - link "Verifikator" [ref=f2e45] [cursor=pointer]:
          - /url: /app/verifikator
      - generic [ref=f2e52]:
        - generic [ref=f2e53]: PENANGANAN
        - link "Takedown & Pelaporan" [ref=f2e54] [cursor=pointer]:
          - /url: /app/takedown
        - link "Rujukan Hukum" [ref=f2e59] [cursor=pointer]:
          - /url: /app/hukum
        - link "Bantuan Darurat" [ref=f2e63] [cursor=pointer]:
          - /url: /app/bantuan
    - generic [ref=f2e72]:
      - generic [ref=f2e73]:
        - generic [ref=f2e74]: PRIVASI & KEAMANAN
        - link "Keamanan" [ref=f2e75] [cursor=pointer]:
          - /url: /app/keamanan
        - link "Privasi" [ref=f2e80] [cursor=pointer]:
          - /url: /app/privasi
      - generic [ref=f2e84]:
        - generic [ref=f2e85]:
          - strong [ref=f2e86]: Pelapor Demo
          - generic [ref=f2e87]: Korban
        - button "Keluar akun" [ref=f2e89] [cursor=pointer]:
          - generic [ref=f2e93]: Keluar
  - generic [ref=f2e94]:
    - banner [ref=f2e95]:
      - generic [ref=f2e97]:
        - generic [ref=f2e98]: BUKTI DIGITAL
        - generic [aria-hidden] [ref=f2e99]: /
        - generic [ref=f2e100]: Kasus Saya
      - generic [ref=f2e101]: Pelapor / Korban
    - main [ref=f2e103]:
      - generic [ref=f2e104]:
        - generic [ref=f2e106]:
          - generic [ref=f2e107]: Berbagi Kasus Terenkripsi (AES-256-GCM)
          - heading "Kasus Saya & Berbagi E2EE" [level=1] [ref=f2e108]
          - paragraph [ref=f2e109]: Susun paket metadata bukti terenkripsi untuk Pendamping Hukum atau Penyidik Siber. Enkripsi dilakukan di peramban Anda; kunci dekripsi hanya berada pada fragmen tautan (#k=...).
        - generic [ref=f2e110]:
          - generic [ref=f2e111]:
            - generic [ref=f2e112]:
              - generic [ref=f2e113]: Formulir Terpandu
              - heading "Buat Paket Kasus Terenkripsi" [level=2] [ref=f2e114]
            - generic [ref=f2e115]: AES-256-GCM
          - generic [ref=f2e119]:
            - text: Belum ada bukti tersegel di Brankas.
            - link "Amankan bukti terlebih dahulu →" [ref=f2e120] [cursor=pointer]:
              - /url: /app/brankas
        - generic [ref=f2e121]:
          - heading "Paket yang Dibagikan (0)" [level=2] [ref=f2e122]
          - generic [ref=f2e123]: Belum ada paket kasus yang dibagikan.
        - generic [ref=f2e124]:
          - generic [ref=f2e125]:
            - heading "Chain of Custody (0 aktivitas)" [level=2] [ref=f2e126]
            - generic [ref=f2e127]: Append-Only Server (PostgreSQL)
          - generic [ref=f2e128]:
            - strong [ref=f2e129]: Rantai Custody Utuh
            - paragraph [ref=f2e130]: Belum ada entri rantai custody.
        - generic [ref=f2e131]: Amora AI adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.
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
  45  |     await expect(page).toHaveURL(/\/app$/)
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
  60  |     await expect(page.getByText('bukti-rahasia.txt').first()).toBeVisible()
  61  |     expect(leakedRequests).toHaveLength(0)
  62  |     expect(storageUploads).toHaveLength(0)
  63  | 
  64  |     // Kasus Saya & Berbagi E2EE (6 langkah) + AI Case Preparation Assistant
  65  |     await page.goto('/app/kasus-saya')
> 66  |     await page.getByPlaceholder(/Dokumentasi Ancaman/i).fill('Kasus Uji E2E')
      |                                                         ^ Error: locator.fill: Test timeout of 30000ms exceeded.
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
  96  |     // Verifikasi bukti masih utuh di localStorage
  97  |     const evidenceBeforeExit = await page.evaluate(() => localStorage.getItem('amora_ai_evidence'))
  98  |     expect(evidenceBeforeExit).toContain('bukti-rahasia.txt')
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
  116 |     const manifestJson = await page.evaluate(() => {
  117 |       const list = JSON.parse(localStorage.getItem('amora_ai_evidence') || '[]')
  118 |       return JSON.stringify(list[0].manifest)
  119 |     })
  120 | 
  121 |     // Buka Verifikator publik tanpa login
  122 |     await page.goto('/verifikasi')
  123 |     const inputs = page.locator('input[type="file"]')
  124 |     await inputs.nth(0).setInputFiles({
  125 |       name: 'bukti-verifikasi.txt',
  126 |       mimeType: 'text/plain',
  127 |       buffer: Buffer.from(originalContent, 'utf8'),
  128 |     })
  129 |     await inputs.nth(1).setInputFiles({
  130 |       name: 'bukti-verifikasi.txt.manifest.json',
  131 |       mimeType: 'application/json',
  132 |       buffer: Buffer.from(manifestJson, 'utf8'),
  133 |     })
  134 | 
  135 |     await expect(page.getByText(/INTEGRITAS WAJIB TERVERIFIKASI/i)).toBeVisible()
  136 |     await expect(page.getByText('Bukti Waktu Tidak Disertakan')).toBeVisible()
  137 | 
  138 |     // Modifikasi 1 byte pada berkas asli -> WAJIB FAIL dan tidak pernah menampilkan VALID
  139 |     await inputs.nth(0).setInputFiles({
  140 |       name: 'bukti-verifikasi.txt',
  141 |       mimeType: 'text/plain',
  142 |       buffer: Buffer.from(`${originalContent}!`, 'utf8'),
  143 |     })
  144 |     await expect(page.getByText(/VERIFIKASI GAGAL/i)).toBeVisible()
  145 |     await expect(page.getByText('Hash Berkas Tidak Cocok')).toBeVisible()
  146 |   })
  147 | 
  148 |   test('TEST 5, 10, 11 & 12: Route guard RBAC, AI Case Prep SIMULASI, consent_log, mobile drawer & logout aman', async ({ page }) => {
  149 |     // 1. Pengunjung belum login diarahkan dari /app ke /masuk
  150 |     await page.goto('/app')
  151 |     await expect(page).toHaveURL(/\/masuk$/)
  152 | 
  153 |     // 2. Masuk cepat menggunakan card akun Pelapor / Korban dari database
  154 |     await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
  155 |     await expect(page).toHaveURL(/\/app$/)
  156 | 
  157 |     // 3. Rute tidak berwenang (/app/admin & /app/kasus-masuk) diblokir untuk peran korban
  158 |     await page.goto('/app/admin')
  159 |     await expect(page).toHaveURL(/\/app$/)
  160 |     await page.goto('/app/kasus-masuk')
  161 |     await expect(page).toHaveURL(/\/app$/)
  162 | 
  163 |     // 4. AI Case Preparation Assistant menampilkan label SIMULASI & menyamarkan PII saat server AI tidak aktif
  164 |     await page.goto('/app/brankas')
  165 |     await page.locator('input[type="file"]').first().setInputFiles({
  166 |       name: 'bukti-ai-test.txt',
```