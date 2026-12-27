import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { makePlanet, worlds } from '../src/pack.js'
import { expeditions } from '../src/expeditions.js'
import { notes } from '../src/field-notes.js'
import cameras from '../src/field-cameras.json' with { type: 'json' }
import { cycles } from '../src/sky.js'
import { formations } from '../src/ecology.js'
import { reliefs } from '../src/relief.js'
import { credits } from './notices.mjs'

// The published and local guides share captions, camera positions and export
// code. The local edition points at the uncompressed screenshots in the album.
const fonts = [
  ['Sans', '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'],
  ['Title', '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2'],
]
  .map(
    ([face, file]) =>
      '@font-face{font-family:' +
      face +
      ';src:url(data:font/woff2;base64,' +
      readFileSync('node_modules/' + file).toString('base64') +
      ')}',
  )
  .join('')
const style = fonts + readFileSync('scripts/field.css', 'utf8')

const copy = `<script>
document.addEventListener('click',async(event)=>{
  const button=event.target.closest('button')
  if(!button)return
  const code=button.querySelector('code')
  const status=button.querySelector('span')
  try{
    await navigator.clipboard.writeText(code.textContent)
    status.textContent='Copied'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(code)
    const selection=getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    status.textContent='Selected'
  }
  setTimeout(()=>{status.textContent='Copy'},1800)
})
</script>`

const methods = `<footer id="methods">
<h2>What appeared in the game</h2>
<p>These are the mobs the client had loaded after a separate 11-second Creative visit to each of four worlds on seed 321. Each test used a fresh save. No mobs were summoned. The counts include caves and areas outside the frame, and they can change as chunks load.</p>
<table><thead><tr><th>World</th><th>Before</th><th>After Creative</th></tr></thead><tbody>
<tr><td>Glass Tide</td><td>13 goats</td><td>13 goats, 24 tropical fish, 5 nautiluses, 6 glow squid and 14 bats</td></tr>
<tr><td>Cinder Rift</td><td>7 goats</td><td>7 goats, 11 skeletons, 8 zombies, 3 spiders and 1 bat</td></tr>
<tr><td>Ion Spiral</td><td>None</td><td>42 zombies, 22 skeletons, 4 spiders and 2 Endermen</td></tr>
<tr><td>Prism Vale</td><td>None</td><td>None</td></tr>
</tbody></table>
<h2>How to read the samples</h2>
<p>The camera ran in Spectator with clear weather, no clouds and no shaders. Each planet kept its own clock. I used a local Fabric camera mod to move between views and capture the frames after the surrounding chunks loaded. The starting coordinates record one visit. Spawn can vary.</p>
<p>The two placement counts come from a separate 14 × 14 chunk sample using Minecraft’s terrain generator and feature placer on seed 321. The sample spans X −144 through 79 and Z 176 through 399. Each count covers chunks with at least one placement of the main plant or rock formation. A chunk can contain both. The sample excludes structures, cave carvers and smaller growths. The rock count excludes openings carved directly through the cliffs.</p>
<p>These are short visits. Survival difficulty and long-term populations can differ. Terrain and openings form when the world generates. They don’t erode over time.</p>
<p>Captured in Minecraft Java Edition, a game by Mojang Studios. This independent WHIMC project is unaffiliated with Mojang or Microsoft.</p>
<a href="#top">Back to the worlds ↑</a></footer>`

export function writeGuide(album) {
  const root = album || 'docs/field'
  const title = album ? 'Exoplanet field notes' : 'Exoplanets in Minecraft'
  const back = album ? 'index.html' : '../'
  const directory = album ? 'Minecraft Field Survey' : 'Exoplanet Lab'
  const cards = expeditions
    .map(([key, w], i) => {
      const { spawn, cameras: positions } = cameras[key]
      const { text, tip, labels, chunks } = notes[key]
      const study = i >= worlds.length
      const name = w.name.replaceAll(' ', '-') + '-26.4.zip'
      const bytes = makePlanet(w)
      const zip = album
        ? 'Datapacks/' + name
        : 'data:application/zip;base64,' + Buffer.from(bytes).toString('base64')
      if (album) writeFileSync(resolve(root, zip), bytes)
      const views = positions
        .map((values, j) => {
          const stem = key + (j ? '_a' : '')
          const src = album ? (study ? 'Geology/' : 'Exoplanets/') + stem + '.png' : stem + '.webp'
          if (!existsSync(resolve(root, src))) throw new Error('Missing field photo ' + src)
          return `<figure>
       <a href="${src}" target="_blank" rel="noopener">
        <img width="1600" height="900" src="${src}" loading="${i ? 'lazy' : 'eager'}" alt="${w.name} · ${labels[j]}">
       </a>
       <figcaption><strong>${labels[j]}</strong>
         <button type="button" aria-label="Copy teleport command for ${labels[j]}"><code>/tp @s ${values.join(' ')}</code><span aria-live="polite">Copy</span></button>
       </figcaption>
     </figure>`
        })
        .join('')
      return `<article id="${key}" style="--accent:${w.fog}">
    <div class="bar"><div>
     <small>${study ? 'Rock study' : 'Preset'} ${(study ? i - worlds.length : i) + 1} &nbsp; · &nbsp; ${reliefs[w.relief][0]} · ${formations[w.formation][0]}</small>
     <h2>${w.name}</h2>
    </div><a class="pack" download="${name}" href="${zip}">Download ZIP ↓</a></div>
    <div class="views">${views}</div>
    <div class="report"><div><p>${text}</p><p>${tip}</p></div>
     <dl><dt>Spawn on seed 321</dt><dd>${spawn.join(', ')}</dd>
      <dt>Day length</dt><dd>${cycles[w.cycle][0]}</dd>
      <dt>Plant sample</dt><dd>${chunks[0] === null ? 'Growth off' : chunks[0] + ' of 196 chunks'}</dd>
      <dt>Rock sample</dt><dd>${chunks[1] === null ? 'Natural terrain' : chunks[1] + ' of 196 chunks'}</dd>
     </dl>
    </div>
   </article>`
    })
    .join('')
  const nav = expeditions.map(([key, w]) => `<a style="--accent:${w.fog}" href="#${key}">${w.name}</a>`).join('')
  writeFileSync(
    resolve(root, album ? 'Exoplanet field notes.html' : 'index.html'),
    `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Java 26.4.1</title><style>${style}</style></head>
<body id="top"><header><a href="${back}">← ${directory}</a><small>Java 26.4.1 &nbsp; · &nbsp; Seed 321</small></header>
<main><h1>${title}</h1>
<p>Explore all eight starting worlds and two rock studies in screenshots taken in Minecraft. Select a photo for the full view, or copy its teleport command to stand in the same spot.</p>
<p>To visit, enable just one planet ZIP alongside vanilla in a fresh <strong>Default</strong> world. Keep the ZIP intact. Use seed <strong>321</strong>, enable commands and enter Spectator mode.</p>
<nav aria-label="Choose a world">${nav}<a href="#methods" style="--accent:var(--mint)">Field tests</a></nav>
${cards}</main>${methods}${copy}${credits}</body></html>`,
  )
}
