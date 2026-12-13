import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const VIEWPORTS = [
  { name: '360px-mobile', width: 360, height: 800 },
  { name: '390px-mobile', width: 390, height: 844 },
  { name: '768px-tablet', width: 768, height: 1024 },
  { name: '1024px-laptop', width: 1024, height: 768 },
  { name: '1440px-desktop', width: 1440, height: 900 },
]

const PUBLIC_ROUTES = ['/', '/verifikasi', '/bantuan', '/masuk']
const APP_ROUTES = ['/app', '/app/brankas', '/app/kasus-saya', '/app/takedown']

test.describe('TEST 13 — Responsive Layout (360px–1440px) & WCAG 2.2 AA Accessibility', () => {
  for (const vp of VIEWPORTS) {
    test(`Tanpa horizontal overflow pada viewport ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })

      for (const route of PUBLIC_ROUTES) {
        await page.goto(route)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, `Overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(1)
      }

      // Masuk cepat via card akun Pelapor lalu cek rute aplikasi
      await page.goto('/masuk')
      await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
      await expect(page).toHaveURL(/\/app$/, { timeout: 15000 })

      for (const route of APP_ROUTES) {
        await page.goto(route)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, `Overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(1)
      }
    })
  }

  test('Audit aksesibilitas axe-core (WCAG 2.0/2.1 AA) tanpa pelanggaran critical/serious', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    for (const route of PUBLIC_ROUTES) {
      await page.goto(route)
      if (route === '/' || route === '/masuk') await page.waitForTimeout(850)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
      expect(severe, `Axe violations on ${route}: ${JSON.stringify(severe.map((v) => v.id))}`).toHaveLength(0)
    }

    await page.goto('/masuk')
    await page.getByRole('button', { name: /Pelapor \/ Korban/i }).click()
    await expect(page).toHaveURL(/\/app$/, { timeout: 15000 })

    for (const route of APP_ROUTES) {
      await page.goto(route)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
      expect(severe, `Axe violations on ${route}: ${JSON.stringify(severe.map((v) => v.id))}`).toHaveLength(0)
    }
  })
})
