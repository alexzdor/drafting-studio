import { test, expect, type Page } from '@playwright/test'
const canvas = (p: Page) => p.getByLabel('Рабочая область', { exact: true })
async function segment(page: Page) {
  await page.getByRole('button', { name: 'Отрезок', exact: true }).click()
  await canvas(page).click({ position: { x: 120, y: 160 } })
  await canvas(page).click({ position: { x: 230, y: 160 } })
}
test('selects by frame, groups, transforms and restores a deletion', async ({ page }) => {
  await page.goto('/')
  await segment(page)
  await page.getByRole('button', { name: 'Точка', exact: true }).click()
  await canvas(page).click({ position: { x: 170, y: 100 } })
  await page.getByRole('button', { name: 'Рамка', exact: true }).click()
  const b = (await canvas(page).boundingBox())!
  await page.mouse.move(b.x + 80, b.y + 80)
  await page.mouse.down()
  await page.mouse.move(b.x + 260, b.y + 190)
  await page.mouse.up()
  await page.getByRole('button', { name: 'Группировать', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Разгруппировать' })).toBeEnabled()
  await page.getByText('Преобразование', { exact: true }).click()
  const line = canvas(page).locator('[data-element-id] line')
  const initial = Number(await line.getAttribute('x1'))
  await page.getByLabel('Сдвиг X').fill('10')
  await page.getByRole('button', { name: 'Преобразовать' }).click()
  await expect.poll(async () => Number(await line.getAttribute('x1')) - initial).toBeCloseTo(10, 8)
  await page.getByRole('button', { name: 'Удалить фигуры' }).click()
  await page.getByRole('button', { name: 'Подтвердить удаление' }).click()
  await expect(canvas(page).locator('[data-element-id]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Отменить действие' }).click()
  await expect(canvas(page).locator('[data-element-id]')).toHaveCount(2)
})
test('previews copied geometry and commits only after confirmation', async ({ page }) => {
  await page.goto('/')
  await segment(page)
  await page.getByRole('button', { name: 'Копировать' }).click()
  await page.getByRole('button', { name: 'Вставить', exact: true }).click()
  await canvas(page).click({ position: { x: 180, y: 200 } })
  await expect(canvas(page).locator('[data-element-id]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Подтвердить вставку' }).click()
  await expect(canvas(page).locator('[data-element-id]')).toHaveCount(2)
})

test('rotates and scales an offset segment around its center by default', async ({ page }) => {
  await page.goto('/')
  await segment(page)
  await page.getByText('Преобразование', { exact: true }).click()
  const line = canvas(page).locator('[data-element-id] line')
  const endpoints = () => line.evaluate(el =>
    ['x1', 'y1', 'x2', 'y2'].map(key => Number(el.getAttribute(key))),
  )
  const [x1, y1, x2, y2] = await endpoints()
  const centerX = (x1 + x2) / 2
  const centerY = (y1 + y2) / 2
  const half = (x2 - x1) / 2
  const submit = page.getByRole('button', { name: 'Преобразовать' })
  await page.getByLabel('Поворот, °').fill('90')
  const factor = page.getByLabel('Коэффициент')
  await factor.fill('0')
  await submit.click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await endpoints()).toEqual([x1, y1, x2, y2])
  await factor.fill('0,5')
  await submit.click()
  await expect.poll(async () => (await endpoints()).map(value => Math.round(value * 1000))).toEqual(
    [centerX, centerY - half / 2, centerX, centerY + half / 2].map(value => Math.round(value * 1000)),
  )
})
