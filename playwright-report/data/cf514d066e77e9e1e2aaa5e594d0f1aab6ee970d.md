# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: amora.spec.js >> Amora AI — E2E Functional & Security Suite >> TEST 5, 10, 11 & 12: Route guard RBAC, AI Case Prep SIMULASI, consent_log, mobile drawer & logout aman
- Location: tests\e2e\amora.spec.js:148:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByPlaceholder(/Tuliskan urutan kejadian/i)

```

# Page snapshot

```yaml
- generic [ref=f4e3]:
  - link "Langsung ke konten utama" [ref=f4e4] [cursor=pointer]:
    - /url: "#main-content"
  - complementary "Navigasi ruang kerja" [ref=f4e5]:
    - generic [ref=f4e6]:
      - generic [ref=f4e12]:
        - generic [ref=f4e13]: Amora
        - generic [ref=f4e14]: AI
      - button "Ciutkan sidebar" [ref=f4e15] [cursor=pointer]
    - navigation "Menu utama" [ref=f4e19]:
      - generic [ref=f4e20]:
        - generic [ref=f4e21]: GENERAL
        - link "Ringkasan" [ref=f4e22] [cursor=pointer]:
          - /url: /app
      - generic [ref=f4e29]:
        - generic [ref=f4e30]: BUKTI DIGITAL
        - link "Brankas Bukti" [ref=f4e31] [cursor=pointer]:
          - /url: /app/brankas
        - link "Kasus Saya" [ref=f4e37] [cursor=pointer]:
          - /url: /app/kasus-saya
        - link "Verifikator" [ref=f4e45] [cursor=pointer]:
          - /url: /app/verifikator
      - generic [ref=f4e52]:
        - generic [ref=f4e53]: PENANGANAN
        - link "Takedown & Pelaporan" [ref=f4e54] [cursor=pointer]:
          - /url: /app/takedown
        - link "Rujukan Hukum" [ref=f4e59] [cursor=pointer]:
          - /url: /app/hukum
        - link "Bantuan Darurat" [ref=f4e63] [cursor=pointer]:
          - /url: /app/bantuan
    - generic [ref=f4e72]:
      - generic [ref=f4e73]:
        - generic [ref=f4e74]: PRIVASI & KEAMANAN
        - link "Keamanan" [ref=f4e75] [cursor=pointer]:
          - /url: /app/keamanan
        - link "Privasi" [ref=f4e80] [cursor=pointer]:
          - /url: /app/privasi
      - generic [ref=f4e84]:
        - generic [ref=f4e85]:
          - strong [ref=f4e86]: Pelapor Demo
          - generic [ref=f4e87]: Korban
        - button "Keluar akun" [ref=f4e89] [cursor=pointer]:
          - generic [ref=f4e93]: Keluar
  - generic [ref=f4e94]:
    - banner [ref=f4e95]:
      - generic [ref=f4e97]:
        - generic [ref=f4e98]: BUKTI DIGITAL
        - generic [aria-hidden] [ref=f4e99]: /
        - generic [ref=f4e100]: Kasus Saya
      - generic [ref=f4e101]: Pelapor / Korban
    - main [ref=f4e103]:
      - generic [ref=f4e104]:
        - generic [ref=f4e106]:
          - generic [ref=f4e107]: Berbagi Kasus Terenkripsi (AES-256-GCM)
          - heading "Kasus Saya & Berbagi E2EE" [level=1] [ref=f4e108]
          - paragraph [ref=f4e109]: Susun paket metadata bukti terenkripsi untuk Pendamping Hukum atau Penyidik Siber. Enkripsi dilakukan di peramban Anda; kunci dekripsi hanya berada pada fragmen tautan (#k=...).
        - generic [ref=f4e110]:
          - generic [ref=f4e111]:
            - generic [ref=f4e112]:
              - generic [ref=f4e113]: Formulir Terpandu
              - heading "Buat Paket Kasus Terenkripsi" [level=2] [ref=f4e114]
            - generic [ref=f4e115]: AES-256-GCM
          - generic [ref=f4e119]:
            - text: Belum ada bukti tersegel di Brankas.
            - link "Amankan bukti terlebih dahulu →" [ref=f4e120] [cursor=pointer]:
              - /url: /app/brankas
        - generic [ref=f4e121]:
          - heading "Paket yang Dibagikan (0)" [level=2] [ref=f4e122]
          - generic [ref=f4e123]: Belum ada paket kasus yang dibagikan.
        - generic [ref=f4e124]:
          - generic [ref=f4e125]:
            - heading "Chain of Custody (0 aktivitas)" [level=2] [ref=f4e126]
            - generic [ref=f4e127]: Append-Only Server (PostgreSQL)
          - generic [ref=f4e128]:
            - strong [ref=f4e129]: Rantai Custody Utuh
            - paragraph [ref=f4e130]: Belum ada entri rantai custody.
        - generic [ref=f4e131]: Amora AI adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.
```

# Test source

```ts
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
  167 |       mimeType: 'text/plain',
  168 |       buffer: Buffer.from('BUKTI_AI_TEST', 'utf8'),
  169 |     })
  170 |     await expect(page.getByText('bukti-ai-test.txt').first()).toBeVisible()
  171 | 
  172 |     await page.goto('/app/kasus-saya')
> 173 |     await page.getByPlaceholder(/Tuliskan urutan kejadian/i).fill('Ancaman dikirim ke email saya rahasia@contoh.id dan WA 081299998888.')
      |                                                              ^ Error: locator.fill: Test timeout of 30000ms exceeded.
  174 |     await page.getByRole('button', { name: /Buka Asisten AI/i }).click()
  175 |     await page.getByRole('button', { name: /Rapikan Kronologi & Buat Draf/i }).click()
  176 |     await expect(page.getByText(/Label Keluaran: SIMULASI/i)).toBeVisible()
  177 |     const draftVal = await page.locator('.ai-output-card textarea').inputValue()
  178 |     expect(draftVal).not.toContain('rahasia@contoh.id')
  179 |     expect(draftVal).not.toContain('081299998888')
  180 | 
  181 |     // 5. Privasi: Perubahan persetujuan dicatat di consent_log
  182 |     await page.goto('/app/privasi')
  183 |     await page.getByRole('button', { name: /Tidak Aktif \(Setujui\)/i }).first().click()
  184 |     await expect(page.getByText(/dicatat dalam riwayat persetujuan/i)).toBeVisible()
  185 |     const consentLog = await page.evaluate(() => localStorage.getItem('amora_ai_consent_log'))
  186 |     expect(consentLog).toContain('ai_redacted_analysis')
  187 | 
  188 |     // 6. Mobile drawer (390px) & logout aman
  189 |     await page.setViewportSize({ width: 390, height: 844 })
  190 |     await page.getByRole('button', { name: /Buka menu navigasi/i }).click()
  191 |     await expect(page.locator('.mobile-drawer.open')).toBeVisible()
  192 |     await page.getByRole('button', { name: /Tutup menu/i }).click()
  193 |     await expect(page.locator('.mobile-drawer.open')).toHaveCount(0)
  194 | 
  195 |     await page.goto('/app/keamanan')
  196 |     await page.getByRole('button', { name: /Keluar Akun dengan Aman/i }).click()
  197 |     await expect(page).toHaveURL(/\/$/)
  198 |     await expect(
  199 |       page.getByRole('heading', { name: /Jembatan bukti digital yang utuh antara warga dan layanan hukum\./i })
  200 |     ).toBeVisible()
  201 |   })
  202 | })
  203 | 
```