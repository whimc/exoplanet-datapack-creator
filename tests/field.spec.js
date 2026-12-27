import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { expeditions } from '../src/expeditions.js'
import { makePlanet } from '../src/pack.js'

test('all field photographs, commands and matching exports work offline', async ({ page, context }) => {
  await context.setOffline(true)
  await page.goto(pathToFileURL('docs/field/index.html').href)
  await expect(page.locator('article')).toHaveCount(10)
  await expect(page.locator('img')).toHaveCount(20)
  for (const [key, planet] of expeditions) {
    const story = page.locator('article#' + key)
    await expect(story.locator('h2')).toHaveText(planet.name)
    await expect(story.locator('button')).toHaveCount(2)
    const sizes = await story.locator('img').evaluateAll((images) =>
      Promise.all(
        images.map(async (image) => {
          image.loading = 'eager'
          await image.decode()
          return [image.naturalWidth, image.naturalHeight]
        }),
      ),
    )
    expect(sizes).toEqual([
      [1600, 900],
      [1600, 900],
    ])
    for (const code of await story.locator('code').allTextContents())
      expect(code).toMatch(/^\/tp @s (-?\d+(\.\d+)? ){4}-?\d+(\.\d+)?$/)
    const pending = page.waitForEvent('download')
    await story.locator('a.pack').click()
    const zip = await pending
    expect(readFileSync(await zip.path()).equals(makePlanet(planet))).toBeTruthy()
  }
  await page.setViewportSize({ width: 320, height: 650 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
