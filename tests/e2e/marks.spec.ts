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

test('shows vertices and places labels clear of diagonal edges and angle rays', async ({ page }) => {
  await page.goto('/')
  const canvas = page.getByLabel('Рабочая область', { exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const anchor = page.getByLabel('Элемент', { exact: true })
  const addLabel = async (target: string, value: string) => {
    await anchor.selectOption(target)
    await page.getByLabel('Текст подписи').fill(value)
    await button('Записать подпись').click()
  }

  await button('Отрезок').click()
  await canvas.click({ position: { x: 120, y: 210 } })
  await canvas.click({ position: { x: 240, y: 90 } })
  await expect(canvas.locator('[data-element-id] > circle')).toHaveCount(2)
  await addLabel('vertex:0', 'Начало отрезка')
  await addLabel('side:0', 'Сторона')
  await button('Показать значение').click()

  await button('Угол').click()
  for (const [x, y] of [[350, 240], [360, 140], [440, 150]])
    await canvas.click({ position: { x, y } })
  await expect(canvas.locator('[data-element-id] > circle')).toHaveCount(5)
  await addLabel('angle:1', 'Вершина угла')
  await button('Показать значение').click()
  await page.getByLabel('Число засечек').fill('4')
  await button('Установить засечки').click()
  const arcs = canvas.locator('[data-element-id] path')
  await expect(arcs).toHaveCount(4)
  await expect(arcs.first()).toHaveAttribute('d', /A16,16 /)
  await expect(arcs.last()).toHaveAttribute('d', /A31,31 /)

  const overlap = () => canvas.evaluate(svg => {
    const labels = [...svg.querySelectorAll('text')].map(text => text.getBoundingClientRect())
    const edges = [...svg.querySelectorAll<SVGGeometryElement>('[data-element-id] > line, [data-element-id] > polyline')]
    const hits = (box: DOMRect, point: DOMPoint) =>
      point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
    for (const edge of edges) {
      const matrix = edge.getScreenCTM()!
      for (let i = 0; i <= 160; i++) {
        const point = edge.getPointAtLength(edge.getTotalLength() * i / 160).matrixTransform(matrix)
        if (labels.some(box => hits(box, point))) return true
      }
    }
    return labels.some((a, i) => labels.slice(i + 1).some(b =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
    ))
  })
  await expect(canvas.locator('text')).toHaveCount(5)
  expect(await overlap()).toBe(false)
  const scale = page.getByLabel('Текущий масштаб')
  await scale.fill('137.5')
  await scale.press('Enter')
  expect(await overlap()).toBe(false)
})
