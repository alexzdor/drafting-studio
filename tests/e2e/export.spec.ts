import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
test('downloads vector SVG and a decoded 1920 × 1080 PNG showing the drawing', async ({ page }) => {
  await page.goto('/')
  const canvas = page.getByLabel('Рабочая область', { exact: true })
  await page.getByRole('button', { name: 'Отрезок', exact: true }).click()
  await canvas.click({ position: { x: 100, y: 100 } })
  await canvas.click({ position: { x: 200, y: 160 } })
  await page.getByLabel('Текст подписи').fill('А')
  await page.getByRole('button', { name: 'Записать подпись' }).click()
  for (const format of ['SVG', 'PNG']) {
    const dl = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Экспорт ' + format }).click()
    const bytes = await readFile((await (await dl).path())!)
    if (format === 'SVG') {
      expect(bytes.toString()).toContain('>А</text>')
      expect(bytes.toString()).toContain('<line')
      expect(bytes.toString()).not.toContain('data-vertex')
    } else {
      const data = await page.evaluate(async (png) => {
        const i = new Image()
        i.src = 'data:image/png;base64,' + png
        await i.decode()
        const c = document.createElement('canvas')
        c.width = i.width
        c.height = i.height
        const ctx = c.getContext('2d')!
        ctx.drawImage(i, 0, 0)
        const rgba = ctx.getImageData(0, 0, c.width, c.height).data
        let ink = 0
        for (let j = 0; j < rgba.length; j += 4) if (rgba[j] < 200) ink++
        return [i.width, i.height, ink]
      }, bytes.toString('base64'))
      expect(data.slice(0, 2)).toEqual([1920, 1080])
      expect(data[2]).toBeGreaterThan(100)
    }
  }
})
test('restores a timed autosave after reloading the editor', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  await page.getByRole('button', { name: 'Точка', exact: true }).click()
  const canvas = page.getByLabel('Рабочая область', { exact: true })
  await canvas.click({ position: { x: 150, y: 150 } })
  await page.clock.fastForward(60000)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('chm.autosave'))).toContain('"point"')
  page.on('dialog', (d) => d.accept())
  await page.reload()
  await page.getByRole('button', { name: 'Восстановить', exact: true }).click()
  await expect(canvas.locator('[data-element-id]')).toHaveCount(1)
})
test('reports rasterization failure and keeps the editor usable', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      callback(null)
    }
  })
  await page.getByRole('button', { name: 'Экспорт PNG' }).click()
  await expect(page.getByRole('alert')).toContainText('PNG')
  await page.getByRole('button', { name: 'Точка', exact: true }).click()
  await page.getByLabel('Рабочая область', { exact: true }).click({ position: { x: 130, y: 130 } })
  await expect(page.locator('[data-element-id]')).toHaveCount(1)
})
