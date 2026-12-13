# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: amora.spec.js >> Amora AI — E2E Functional & Security Suite >> TEST 5, 10, 11 & 12: Route guard RBAC, AI Case Prep SIMULASI, consent_log, mobile drawer & logout aman
- Location: tests\e2e\amora.spec.js:152:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /Keluar Akun dengan Aman/i })

```

# Page snapshot

```yaml
- status [ref=f6e3]: Memuat ruang kerja…
```

# Test source

```ts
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
  146 |       buffer: Buffer.from(`${originalContent}!`, 'utf8'),
  147 |     })
  148 |     await expect(page.getByText(/VERIFIKASI GAGAL/i)).toBeVisible()
  149 |     await expect(page.getByText('Hash Berkas Tidak Cocok')).toBeVisible()
  150 |   })
  151 | 
  152 |   test('TEST 5, 10, 11 & 12: Route guard RBAC, AI Case Prep SIMULASI, consent_log, mobile drawer & logout aman', async ({ page }) => {
  153 |     // 1. Pengunjung belum login diarahkan dari /app ke /masuk
  154 |     await page.goto('/app')
  155 |     await expect(page).toHaveURL(/\/masuk$/)
  156 | 
  157 |     // 2. Masuk cepat menggunakan card akun Pelapor / Korban dari database
  158 |     await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
  159 |     await expect(page).toHaveURL(/\/app$/)
  160 | 
  161 |     // 3. Rute tidak berwenang (/app/admin & /app/kasus-masuk) diblokir untuk peran korban
  162 |     await page.goto('/app/admin')
  163 |     await expect(page).toHaveURL(/\/app$/)
  164 |     await page.goto('/app/kasus-masuk')
  165 |     await expect(page).toHaveURL(/\/app$/)
  166 | 
  167 |     // 4. AI Case Preparation Assistant menampilkan label SIMULASI & menyamarkan PII saat server AI tidak aktif
  168 |     await page.goto('/app/brankas')
  169 |     await page.locator('input[type="file"]').first().setInputFiles({
  170 |       name: 'bukti-ai-test.txt',
  171 |       mimeType: 'text/plain',
  172 |       buffer: Buffer.from('BUKTI_AI_TEST', 'utf8'),
  173 |     })
  174 |     await expect(page.getByText('bukti-ai-test.txt').first()).toBeVisible()
  175 | 
  176 |     await page.goto('/app/kasus-saya')
  177 |     await page.getByPlaceholder(/Tuliskan urutan kejadian/i).fill('Ancaman dikirim ke email saya rahasia@contoh.id dan WA 081299998888.')
  178 |     await page.getByRole('button', { name: /Buka Asisten AI/i }).click()
  179 |     await page.getByRole('button', { name: /Rapikan Kronologi & Buat Draf/i }).click()
  180 |     await expect(page.getByText(/Label Keluaran: SIMULASI/i)).toBeVisible()
  181 |     const draftVal = await page.locator('.ai-output-card textarea').inputValue()
  182 |     expect(draftVal).not.toContain('rahasia@contoh.id')
  183 |     expect(draftVal).not.toContain('081299998888')
  184 | 
  185 |     // 5. Privasi: Perubahan persetujuan dicatat di consent_log
  186 |     await page.goto('/app/privasi')
  187 |     await page.getByRole('button', { name: /(Tidak Aktif \(Setujui\)|Aktif \(Cabut\))/i }).first().click()
  188 |     await expect(page.getByText(/dicatat dalam riwayat persetujuan/i)).toBeVisible()
  189 | 
  190 |     // 6. Mobile drawer (390px) & logout aman
  191 |     await page.setViewportSize({ width: 390, height: 844 })
  192 |     await page.getByRole('button', { name: /Buka menu navigasi/i }).click()
  193 |     await expect(page.locator('.mobile-drawer.open')).toBeVisible()
  194 |     await page.getByRole('button', { name: /Tutup menu/i }).click()
  195 |     await expect(page.locator('.mobile-drawer.open')).toHaveCount(0)
  196 | 
  197 |     await page.goto('/app/keamanan')
> 198 |     await page.getByRole('button', { name: /Keluar Akun dengan Aman/i }).click()
      |                                                                          ^ Error: locator.click: Test timeout of 30000ms exceeded.
  199 |     await expect(page).toHaveURL(/\/$/)
  200 |     await expect(
  201 |       page.getByRole('heading', { name: /Jembatan bukti digital yang utuh antara warga dan layanan hukum\./i })
  202 |     ).toBeVisible()
  203 |   })
  204 | })
  205 | 
```