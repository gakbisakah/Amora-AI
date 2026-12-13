import { test, expect } from '@playwright/test'

test.describe('Amora AI — E2E Functional & Security Suite', () => {
  test('TEST 12: Halaman publik /, /verifikasi, /bantuan, /masuk, /daftar dapat diakses tanpa login dan tanpa /transparansi', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: /Jembatan bukti digital yang utuh antara warga dan layanan hukum\./i })
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /Masuk Akun/i }).first()).toBeVisible()

    await page.goto('/verifikasi')
    await expect(page.getByRole('heading', { name: /Verifikator Bukti Digital/i })).toBeVisible()

    await page.goto('/bantuan')
    await expect(page.getByRole('heading', { name: /Bantuan & Dukungan Darurat/i })).toBeVisible()

    // Rute yang dihapus dari MVP (/transparansi) dialihkan aman ke /
    await page.goto('/transparansi')
    await expect(page).toHaveURL(/\/$/)

    // Halaman daftar tidak mengekspos pilihan peran bebas
    await page.goto('/daftar')
    await expect(page.getByRole('heading', { name: /Buat Akun Baru/i })).toBeVisible()
    await expect(page.locator('select')).toHaveCount(0)
  })

  test('TEST 1 & 12: Zero Raw File Upload saat penyegelan Brankas & E2EE sharing, serta Quick Exit tidak menghapus bukti', async ({ page }) => {
    const SECRET_SENTINEL = 'RAHASIA_BERKAS_ASLI_KORBAN_TIDAK_BOLEH_TERKIRIM_998877'
    const leakedRequests = []
    const storageUploads = []

    page.on('request', (req) => {
      const url = req.url()
      const postData = req.postData() || ''
      if (postData.includes(SECRET_SENTINEL)) {
        leakedRequests.push(url)
      }
      if (url.includes('/storage/v1/object')) {
        storageUploads.push(url)
      }
    })

    await page.goto('/masuk')
    await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
    await expect(page).toHaveURL(/\/app$/, { timeout: 15000 })

    // Brankas Bukti — Langkah 1 -> 2 -> 3
    await page.goto('/app/brankas')
    await expect(
      page.getByText(/Berkas asli diproses di perangkat Anda dan tidak diunggah ke penyimpanan Amora\./i)
    ).toBeVisible()

    const fileInput = page.locator('input[type="file"]').first()
    await fileInput.setInputFiles({
      name: 'bukti-rahasia.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(SECRET_SENTINEL, 'utf8'),
    })

    await expect(page.locator('td', { hasText: 'bukti-rahasia.txt' }).first()).toBeVisible({ timeout: 10000 })
    expect(leakedRequests).toHaveLength(0)
    expect(storageUploads).toHaveLength(0)

    // Kasus Saya & Berbagi E2EE (6 langkah) + AI Case Preparation Assistant
    await page.goto('/app/kasus-saya')
    await page.getByPlaceholder(/Dokumentasi Ancaman/i).fill('Kasus Uji E2E')
    await page.getByPlaceholder(/Tuliskan urutan kejadian/i).fill('Pelaku menghubungi saya di budi@example.com nomor 081234567890.')
    await page.locator('input[type="checkbox"]').first().check()
    await page.locator('input[type="checkbox"]').last().check()
    await page.getByRole('button', { name: /Enkripsi & Bagikan Paket/i }).click()
    await expect(page.locator('.share-url-code')).toBeVisible()
    expect(leakedRequests).toHaveLength(0)
    expect(storageUploads).toHaveLength(0)

    // Takedown tracking
    await page.goto('/app/takedown')
    await page.getByRole('button', { name: /Buat Daftar Periksa & Pelacak/i }).click()
    await expect(page.getByText(/Dicatat Pengguna/i).first()).toBeVisible()

    // Rujukan Hukum resmi (korpus kosong deterministik -> pesan tepat)
    await page.route('**/rest/v1/legal_corpus*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    )
    await page.goto('/app/hukum')
    await page.getByPlaceholder(/kekerasan seksual berbasis elektronik/i).fill('pemerasan')
    await page.getByRole('button', { name: /Cari Rujukan Resmi/i }).click()
    await expect(page.getByText('Tidak ditemukan rujukan resmi yang sesuai.')).toBeVisible()

    // Privasi: Modal konfirmasi penghapusan akun
    await page.goto('/app/privasi')
    await page.getByRole('button', { name: /Hapus Data & Akun Permanen/i }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'Batal' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // Verifikasi bukti masih utuh di Brankas (tersimpan di akun)
    await page.goto('/app/brankas')
    await expect(page.locator('td', { hasText: 'bukti-rahasia.txt' }).first()).toBeVisible({ timeout: 10000 })
  })

  test('TEST 7: Verifikator 4 Lapisan Publik membedakan berkas utuh (PASS) vs berkas dimodifikasi 1 byte (FAIL)', async ({ page }) => {
    // Segel bukti dulu dengan akun Pelapor untuk mendapatkan Manifes JSON asli yang valid
    await page.goto('/masuk')
    await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
    await expect(page).toHaveURL(/\/app$/, { timeout: 15000 })
    await page.goto('/app/brankas')

    const originalContent = 'ISI_BUKTI_ASLI_UNTUK_VERIFIKATOR_4_LAPISAN'
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'bukti-verifikasi.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(originalContent, 'utf8'),
    })
    await expect(page.getByText('bukti-verifikasi.txt').first()).toBeVisible()

    // Unduh manifes JSON asli langsung dari tombol JSON di Brankas Bukti
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('tr', { hasText: 'bukti-verifikasi.txt' }).first().getByRole('button', { name: 'JSON' }).click(),
    ])
    const downloadPath = await download.path()
    const fs = await import('node:fs')
    const manifestJson = fs.readFileSync(downloadPath, 'utf8')

    // Buka Verifikator publik tanpa login
    await page.goto('/verifikasi')
    const inputs = page.locator('input[type="file"]')
    await inputs.nth(0).setInputFiles({
      name: 'bukti-verifikasi.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(originalContent, 'utf8'),
    })
    await inputs.nth(1).setInputFiles({
      name: 'bukti-verifikasi.txt.manifest.json',
      mimeType: 'application/json',
      buffer: Buffer.from(manifestJson, 'utf8'),
    })

    await expect(page.getByText(/INTEGRITAS WAJIB TERVERIFIKASI/i)).toBeVisible()
    await expect(page.getByText('Bukti Waktu Tidak Disertakan')).toBeVisible()

    // Modifikasi 1 byte pada berkas asli -> WAJIB FAIL dan tidak pernah menampilkan VALID
    await inputs.nth(0).setInputFiles({
      name: 'bukti-verifikasi.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(`${originalContent}!`, 'utf8'),
    })
    await expect(page.getByText(/VERIFIKASI GAGAL/i)).toBeVisible()
    await expect(page.getByText('Hash Berkas Tidak Cocok')).toBeVisible()
  })

  test('TEST 5, 10, 11 & 12: Route guard RBAC, AI Case Prep SIMULASI, consent_log, mobile drawer & logout aman', async ({ page }) => {
    // 1. Pengunjung belum login diarahkan dari /app ke /masuk
    await page.goto('/app')
    await expect(page).toHaveURL(/\/masuk$/)

    // 2. Masuk cepat menggunakan card akun Pelapor / Korban dari database
    await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
    await expect(page).toHaveURL(/\/app$/, { timeout: 15000 })

    // 3. Rute tidak berwenang (/app/admin & /app/kasus-masuk) diblokir untuk peran korban
    await page.goto('/app/admin')
    await expect(page).toHaveURL(/\/app$/)
    await page.goto('/app/kasus-masuk')
    await expect(page).toHaveURL(/\/app$/)

    // 4. AI Case Preparation Assistant menampilkan label SIMULASI & menyamarkan PII saat server AI tidak aktif
    await page.goto('/app/brankas')
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'bukti-ai-test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('BUKTI_AI_TEST', 'utf8'),
    })
    await expect(page.getByText('bukti-ai-test.txt').first()).toBeVisible()

    await page.goto('/app/kasus-saya')
    await page.getByPlaceholder(/Tuliskan urutan kejadian/i).fill('Ancaman dikirim ke email saya rahasia@contoh.id dan WA 081299998888.')
    await page.getByRole('button', { name: /Buka Asisten AI/i }).click()
    await page.getByRole('button', { name: /Rapikan Kronologi & Buat Draf/i }).click()
    await expect(page.getByText(/Label Keluaran: SIMULASI/i)).toBeVisible()
    const draftVal = await page.locator('.ai-output-card textarea').inputValue()
    expect(draftVal).not.toContain('rahasia@contoh.id')
    expect(draftVal).not.toContain('081299998888')

    // 5. Privasi: Perubahan persetujuan dicatat di consent_log
    await page.goto('/app/privasi')
    await page.getByRole('button', { name: /(Tidak Aktif \(Setujui\)|Aktif \(Cabut\))/i }).first().click()
    await expect(page.getByText(/dicatat dalam riwayat persetujuan/i)).toBeVisible()

    // 6. Mobile drawer (390px) & logout aman
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: /Buka menu navigasi/i }).click()
    await expect(page.locator('.mobile-drawer.open')).toBeVisible()
    await page.getByRole('button', { name: /Tutup menu/i }).click()
    await expect(page.locator('.mobile-drawer.open')).toHaveCount(0)

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.getByRole('button', { name: /Keluar akun/i }).click()
    await expect(page).toHaveURL(/\/$/, { timeout: 15000 })
    await expect(
      page.getByRole('heading', { name: /Jembatan bukti digital yang utuh antara warga dan layanan hukum\./i })
    ).toBeVisible()
  })
})
