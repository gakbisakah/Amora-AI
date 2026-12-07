import { test, expect } from '@playwright/test'

// Tes E2E Alur Korban -> Pendamping/Penyidik + Pemantauan Jaringan (berkas asli TIDAK PERNAH dikirim)
// + Pemeriksaan Aksesibilitas dasar & halaman publik tanpa login.
test.describe('Alur E2E Amora AI & Nol-Unggahan Berkas Asli', () => {
  test('halaman publik /verifikasi, /transparansi, dan /bantuan dapat diakses tanpa login', async ({ page }) => {
    await page.goto('/verifikasi')
    await expect(page.getByRole('heading', { name: /Verifikator Integritas/i })).toBeVisible()

    await page.goto('/transparansi')
    await expect(page.getByRole('heading', { name: /Dashboard Transparansi/i })).toBeVisible()

    await page.goto('/bantuan')
    await expect(page.getByRole('heading', { name: /Bantuan & Dukungan/i })).toBeVisible()
  })

  test('Mode Tamu menyegel bukti lokal tanpa mengirim isi berkas asli ke jaringan', async ({ page }) => {
    const SECRET_SENTINEL = 'RAHASIA_BERKAS_ASLI_KORBAN_TIDAK_BOLEH_TERKIRIM_998877'
    const leakedRequests = []

    page.on('request', (req) => {
      const postData = req.postData() || ''
      if (postData.includes(SECRET_SENTINEL)) {
        leakedRequests.push(req.url())
      }
    })

    await page.goto('/masuk')
    await page.getByRole('button', { name: /Masuk Mode Tamu/i }).click()
    await expect(page.getByText(/MODE TAMU/i)).toBeVisible()

    await page.goto('/app/brankas')
    const fileInput = page.locator('input[type="file"]').first()
    await fileInput.setInputFiles({
      name: 'bukti-rahasia.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(SECRET_SENTINEL, 'utf8'),
    })

    await expect(page.getByText('bukti-rahasia.txt')).toBeVisible()
    expect(leakedRequests).toHaveLength(0)

    // Buat paket E2EE di Kasus Saya & Berbagi
    await page.goto('/app/kasus-saya')
    await page.getByPlaceholder(/Pelaporan Pemerasan/i).fill('Kasus Uji E2E')
    await page.locator('input[type="checkbox"]').first().check()
    await page.getByRole('button', { name: /Enkripsi & Buat Tautan Berbagi/i }).click()
    await expect(page.locator('.share-url-code')).toBeVisible()
    expect(leakedRequests).toHaveLength(0)
  })
})
