import { test, expect } from '@playwright/test'
import { readFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()

test('Exoplanet Lab previews and exports edits offline', async ({ page, context }) => {
  const path = 'docs/index.html'
  test.skip(!existsSync(path), 'Run npm run build first')
  await context.setOffline(true)
  await page.goto(pathToFileURL(path).href)
  await expect(button(page, 'Glass Tide')).toHaveAttribute('aria-pressed', 'true')
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 300)
  const sample = () => page.locator('canvas').evaluate((c) => c.toDataURL())
  const first = await sample()
  await click(page, 'Reveal reef')
  await expect.poll(async () => first !== (await sample())).toBe(true)
  await click(page, 'Show water')
  await expect.poll(async () => first === (await sample())).toBe(true)
  await click(page, 'Rotate right')
  await expect.poll(async () => first !== (await sample())).toBe(true)
  await click(page, 'Ember Dunes')
  const name = page.getByRole('textbox', { name: 'World name' })
  await expect(name).toHaveValue('Ember Dunes')
  await name.fill('Two Suns')
  await click(page, 'Ice')
  await click(page, 'Spires')
  await click(page, 'Veil tree')
  await page.getByLabel('Formation frequency').selectOption('frequent')
  await click(page, 'Lime')
  await page.locator('.density button').last().click()
  await page.getByLabel('sky color').fill('#102030')
  await click(page, 'Randomize')
  await click(page, 'Undo')
  await expect(name).toHaveValue('Two Suns')
  await page.reload()
  await expect(name).toHaveValue('Two Suns')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
  await page.locator('header .primary').click()
  const waiting = page.waitForEvent('download')
  await click(page, 'Download datapack')
  const download = await waiting
  expect(download.suggestedFilename()).toBe('Two-Suns-26.4.zip')
  const zip = unzipSync(readFileSync(await download.path()))
  const json = (path) => JSON.parse(strFromU8(zip[path]))
  const reef = 'data/glass_tide/worldgen/'
  const biome = json(reef + 'biome/littoral.json')
  expect(biome.attributes['minecraft:visual/sky_color']).toBe('#102030')
  expect(biome.effects.water_color).toBe('#be5d6d')
  expect(strFromU8(zip['data/minecraft/worldgen/material_rule/overworld/surface.json'])).toContain(
    'minecraft:packed_ice',
  )
  expect(strFromU8(zip[reef + 'feature/glass_reed.json'])).toContain('minecraft:lime_stained_glass')
  expect(strFromU8(zip[reef + 'feature/veil_tree.json'])).toContain('minecraft:warped_stem')
  expect(json(reef + 'placed_feature/spires.json').placement[0].count).toBe(1)
  expect(json(reef + 'placed_feature/veil_tree.json').placement[0].count).toBe(2)
})
