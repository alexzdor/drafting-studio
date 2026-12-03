import { test, expect } from '@playwright/test'
test('places and edits a label; marks and measurements follow a changed angle', async ({ page }) => {
  await page.goto('/')
  const canvas = page.getByLabel('Рабочая область', { exact: true })
  await page.getByRole('button', { name: 'Угол', exact: true }).click()
  for (const [x, y] of [
    [120, 160],
    [180, 160],
    [180, 100],
  ])
    await canvas.click({ position: { x, y } })
  await page.getByLabel('Текст подписи').fill('α')
  await page.getByRole('button', { name: 'Записать подпись' }).click()
  await expect(canvas.locator('text')).toHaveText('α')
  await page.getByLabel('Текст подписи').fill('∞')
  await page.getByRole('button', { name: 'Записать подпись' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(canvas.locator('text')).toHaveText('α')
  await page.getByLabel('Элемент', { exact: true }).selectOption('angle:1')
  await page.getByRole('button', { name: 'Отметить прямой угол' }).click()
  await page.getByRole('button', { name: 'Показать значение' }).click()
  await expect(canvas.locator('[data-element-id] path')).toHaveCount(1)
  await page.getByLabel('Величина угла').fill('80')
  await page.getByRole('button', { name: 'Применить', exact: true }).click()
  await expect(canvas.locator('[data-element-id] path')).toHaveCount(0)
  await expect(canvas.locator('text')).toHaveText(['α', '80.00°'])
  await page.getByRole('button', { name: 'Удалить обозначение Подпись' }).click()
  await expect(canvas.locator('text')).toHaveText('80.00°')
})
