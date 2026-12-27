import { test, expect } from '@playwright/test'
import { readFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { makePlanet, worlds } from '../src/pack.js'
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
  await page.getByLabel('Formation frequency').selectOption('frequent')
  await click(page, 'Life')
  await click(page, 'Veil tree')
  await click(page, 'Lime')
  await page.locator('.density button').last().click()
  await click(page, 'Sky')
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

async function exported(page) {
  await page.locator('header .primary').click()
  const waiting = page.waitForEvent('download')
  await click(page, 'Download datapack')
  const result = readFileSync(await (await waiting).path())
  await click(page, 'Close')
  return result
}

test('combine landscape relief and formation variants, inspect overhead and export', async ({ page, context }) => {
  await context.setOffline(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(pathToFileURL('docs/index.html').href)
  const field = page.getByRole('link', { name: 'In Minecraft' })
  await expect(field).toHaveAttribute('href', 'https://whimc.github.io/exoplanet-datapack-creator/field/')
  await expect(field).toHaveAttribute('rel', 'noopener')
  await expect(field).toHaveAttribute('target', '_blank')
  await click(page, 'How to use')
  const fieldUrl = await field.getAttribute('href')
  await expect(page.getByRole('link', { name: 'Minecraft gallery' })).toHaveAttribute('href', fieldUrl)
  await click(page, 'Close')

  // Worlds saved before the landscape selector retain the original relief.
  const original = { ...worlds[0] }
  delete original.relief
  await page.evaluate((w) => localStorage.setItem('planet.lab', JSON.stringify(w)), original)
  await page.reload()
  await expect(button(page, 'Natural relief')).toHaveAttribute('aria-pressed', 'true')
  await click(page, 'Ember Dunes')
  await expect(button(page, 'Book cliffs')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Arches')).toHaveAttribute('aria-pressed', 'true')
  const canvas = page.locator('canvas')
  const view = async () => {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    return canvas.evaluate((c) => c.toDataURL('image/jpeg', 0.3))
  }
  const angled = await view()
  await click(page, 'Overhead view')
  await expect.poll(async () => angled !== (await view())).toBe(true)
  await canvas.press('ArrowDown')
  await expect.poll(async () => angled === (await view())).toBe(true)
  await canvas.press('ArrowUp')
  await expect(button(page, 'Overhead view')).toHaveAttribute('aria-pressed', 'true')
  const overhead = await view()
  await click(page, 'Branching gullies')
  await expect.poll(async () => overhead !== (await view())).toBe(true)
  await expect(button(page, 'Arches')).toHaveAttribute('aria-pressed', 'true')
  const template = worlds.find((w) => w.name === 'Ember Dunes')
  for (const label of ['Hoodoos', 'Flatirons']) {
    const before = await view()
    await click(page, label)
    await expect.poll(async () => before !== (await view())).toBe(true)
    await expect(button(page, 'Branching gullies')).toHaveAttribute('aria-pressed', 'true')
    await page.getByLabel('Formation frequency').selectOption('frequent')
    const expected = { ...template, relief: 'gullies', formation: label.toLowerCase(), frequency: 'frequent' }
    expect(unzipSync(await exported(page))).toEqual(unzipSync(makePlanet(expected)))
  }
  await page.reload()
  await expect(button(page, 'Branching gullies')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Flatirons')).toHaveAttribute('aria-pressed', 'true')
})

test('inspect four shapes on a phone without changing the exported settings', async ({ page, context }) => {
  await context.setOffline(true)
  await page.setViewportSize({ width: 320, height: 600 })
  await page.goto(pathToFileURL('docs/index.html').href)
  await click(page, 'Ember Dunes')
  for (const name of ['Arches', 'Hoodoos', 'Flatirons']) {
    await click(page, name)
    const settings = () => page.evaluate(() => localStorage.getItem('planet.lab'))
    const before = await settings()
    await click(page, 'Inspect shapes')
    const dialog = page.getByRole('dialog', { name })
    const canvas = dialog.locator('canvas')
    const view = () => canvas.evaluate((c) => c.toDataURL('image/jpeg', 0.3))
    await expect(dialog).toBeVisible()
    expect(await dialog.evaluate((d) => d.scrollWidth)).toBeLessThan(320)
    const shapes = new Set()
    for (let i = 1; i <= 4; i++) {
      await click(page, 'Shape ' + i)
      await expect(dialog).toContainText('Shape ' + i + ' of 4')
      shapes.add(await view())
    }
    expect(shapes.size).toBe(4)
    const original = await view()
    await canvas.press('ArrowRight')
    expect(await view()).not.toBe(original)
    await page.keyboard.press('Escape')
    await expect(button(page, 'Inspect shapes')).toBeFocused()
    expect(await settings()).toEqual(before)
  }
})

test('the hosted Lab links to the gallery beside it', async ({ page }) => {
  const url = 'https://lab.example/exoplanet-datapack-creator/'
  await page.route('**/*', (route) =>
    route.request().url() === url
      ? route.fulfill({ path: 'docs/index.html', contentType: 'text/html' })
      : route.abort(),
  )
  await page.goto(url)
  const gallery = page.getByRole('link', { name: 'In Minecraft' })
  await expect(gallery).toHaveAttribute('href', './field/index.html')
  await expect(gallery).toHaveJSProperty('href', url + 'field/index.html')
})

test('all eight template buttons export the matching world while offline', async ({ page, context }) => {
  await context.setOffline(true)
  await page.goto(pathToFileURL('docs/index.html').href)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await expect(page.locator('.presets button')).toHaveCount(8)
  for (const world of worlds) {
    await click(page, world.name)
    await expect(page.getByLabel('World name')).toHaveValue(world.name)
    await expect(page.locator('.planet')).toHaveAttribute('data-air', world.air)
    await expect(page.locator('.planet')).toHaveAttribute('data-cycle', world.cycle)
    await expect(page.locator('.seabed')).toHaveCount(world.ocean === 'water' ? 1 : 0)
    const archive = await exported(page)
    // Compare contents without depending on the local time zone of the ZIP writer.
    expect(unzipSync(archive)).toEqual(unzipSync(makePlanet(world)))
  }
  expect(errors).toEqual([])
})

test('edit a lifeless world on mobile, switch the liquid and restore growth', async ({ page, context }) => {
  await context.setOffline(true)
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto(pathToFileURL('docs/index.html').href)
  await click(page, 'Copper Gale')
  await click(page, 'Lava')
  await click(page, 'Helix')
  await click(page, 'Edit creatures, Wildlife')
  await click(page, 'None')
  await click(page, 'Crystals only')
  await click(page, 'Off')
  await click(page, 'Sky')
  await click(page, 'Ash')
  await click(page, 'Fixed dusk')
  await expect(page.getByLabel('water color')).toHaveCount(0)
  await page.reload()
  const expected = {
    ...worlds.find((w) => w.name === 'Copper Gale'),
    ocean: 'lava',
    formation: 'helix',
    creatures: 'none',
    plant: 'none',
    growth: 'off',
    air: 'ash',
    cycle: 'locked',
  }
  expect(unzipSync(await exported(page))).toEqual(unzipSync(makePlanet(expected)))
  await click(page, 'Water')
  await click(page, 'Life')
  await click(page, 'Coil vine')
  await click(page, 'Mixed')
  await click(page, 'Sky')
  await expect(page.getByLabel('water color')).toBeVisible()
  expect(unzipSync(await exported(page))).toEqual(
    unzipSync(
      makePlanet({ ...expected, ocean: 'water', creatures: 'mixed', growth: 'normal', plant: 'coil_vine' }),
    ),
  )
  for (const width of [320, 360, 390, 768, 960, 1280]) {
    await page.setViewportSize({ width, height: 760 })
    for (const tab of ['Terrain', 'Life', 'Sky']) {
      await click(page, tab)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  }
})
