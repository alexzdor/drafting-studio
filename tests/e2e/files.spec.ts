import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
test('saves and reopens a JSON download, blocks malformed files and manages the catalog', async ({
  page,
}) => {
  await page.goto('/')
  const canvas = page.getByLabel('Рабочая область', { exact: true })
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Точка').click()
  await canvas.click({ position: { x: 90, y: 100 } })
  await btn('Новый').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await btn('Закрыть').click()
  await btn('Сохранить').click()
  await page.getByLabel('Название чертежа').fill('Опыт')
  const download = page.waitForEvent('download')
  await btn('Скачать JSON').click()
  const file = await download,
    bytes = await readFile((await file.path())!)
  expect(file.suggestedFilename()).toBe('Опыт.chm.json')
  expect(JSON.parse(bytes.toString()).elements).toHaveLength(1)
  await btn('Новый').click()
  await expect(canvas.locator('[data-element-id]')).toHaveCount(0)
  await page
    .getByLabel('Файл проекта')
    .setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: bytes })
  await expect(canvas.locator('[data-element-id]')).toHaveCount(1)
  for (const [json, error] of [
    ['{', 'Повреждённый'],
    ['{"version":999}', 'версия'],
  ]) {
    await page
      .getByLabel('Файл проекта')
      .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(json) })
    await expect(page.getByRole('alert')).toContainText(error)
    await expect(canvas.locator('[data-element-id]')).toHaveCount(1)
  }
  await btn('Мои чертежи').click()
  await btn('Переименовать').click()
  await page.getByLabel('Новое название').fill('Чертёж 2')
  await btn('Применить имя').click()
  await expect(page.getByRole('dialog').locator('strong')).toHaveText('Чертёж 2')
  await btn('Удалить из списка').click()
  await btn('Продолжить').click()
  await expect(page.getByRole('dialog')).toContainText('Пока нет')
})
test('warns before unloading dirty work and clears the warning after saving', async ({ page }) => {
  await page.goto('/')
  const warning = () =>
    page.evaluate(() => {
      const e = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(e)
      return e.defaultPrevented
    })
  expect(await warning()).toBe(false)
  await page.getByRole('button', { name: 'Точка', exact: true }).click()
  await page.getByLabel('Рабочая область', { exact: true }).click({ position: { x: 120, y: 120 } })
  expect(await warning()).toBe(true)
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByRole('button', { name: 'Скачать JSON' }).click()
  expect(await warning()).toBe(false)
})

test('expires the load notice and restarts its timer for a second load', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  const file = page.getByLabel('Файл проекта')
  const notice = page.getByText('Чертёж открыт.', { exact: true })
  await file.setInputFiles('tests/fixtures/demo.chm.json')
  await expect(notice).toBeVisible()
  // A second import is asynchronous. Wait for the new model before advancing time.
  const shapes = page.locator('[data-element-id]')
  await expect(shapes).not.toHaveCount(99)
  await page.clock.fastForward(2000)
  await file.setInputFiles('tests/fixtures/limit-99.chm.json')
  await expect(shapes).toHaveCount(99)
  await expect(notice).toBeVisible()
  await page.clock.fastForward(1500)
  await expect(notice).toBeVisible()
  await page.clock.fastForward(1500)
  await expect(notice).toHaveCount(0)
})
