import React, { useEffect, useRef, useState, useMemo, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Dices,
  Droplets,
  Gem,
  Mountain,
  Sprout,
  Layers,
  Pencil,
  RotateCcw,
  X,
  Orbit,
  MoveHorizontal,
  Waves,
} from 'lucide-react'
import { makePlanet, defaults, worlds } from './pack'
import { formations, flora, frequencies } from './ecology'
import { buildPlanet, sampleBlocks } from './landscape'
import { paint, surface } from './raster'
import '@fontsource/jersey-10/latin.css'
import './lab.css'

const surfaceTypes = {
  basalt: ['Basalt', '#757088', '#474355', '#186b70'],
  sandstone: ['Sandstone', '#f7cc88', '#cf673d', '#9c4530'],
  ice: ['Ice', '#bbecfa', '#4e8fff', '#6f89aa'],
  end_stone: ['End stone', '#f4eab1', '#bb84bd', '#39354b'],
}
const crystals = {
  cyan: ['Cyan', '#55e9ec', '#eb64ea'],
  magenta: ['Orchid', '#ff6bd0', '#9854f7'],
  orange: ['Amber', '#ff8d36', '#ffdb54'],
  lime: ['Lime', '#baec59', '#44ad68'],
}
const pick = (a) => a[Math.floor(Math.random() * a.length)]
function randomWorld() {
  const base = pick(worlds)
  const sky = pick(worlds).sky,
    fog = pick(worlds).fog
  return {
    ...base,
    name:
      pick(['Aster', 'Kepler', 'Cinder', 'Nacre', 'Halo', 'Nova', 'Vesper', 'Lumen', 'Lyra']) +
      ' ' +
      (Math.floor(Math.random() * 940) + 10) +
      'b',
    sky,
    fog,
    water: pick(worlds).water,
    glass: pick(Object.keys(crystals)),
    growth: pick(['sparse', 'normal', 'dense']),
    formation: pick(Object.keys(formations)),
    frequency: pick(Object.keys(frequencies)),
    plant: pick(Object.keys(flora)),
  }
}
function Planet({ world }) {
  const ref = useRef(),
    drag = useRef()
  const { sky, fog, water, rock, glass, growth, plant, formation, frequency } = world
  const [exposeReef, setExposeReef] = useState(false)
  const model = useMemo(
    () => surface(buildPlanet({ rock, glass, growth, water, plant, formation, frequency, exposeReef })),
    [rock, glass, growth, water, plant, formation, frequency, exposeReef],
  )
  const [angle, setAngle] = useState(Math.PI / 4)
  const rotate = (d) => setAngle((a) => a + (d * Math.PI) / 4)
  useLayoutEffect(() => {
    const el = ref.current
    let frame
    const draw = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        el.width = Math.round(el.clientWidth * 2)
        el.height = Math.round(el.clientHeight * 2)
        if (el.width && el.height) paint(el, model, angle)
      })
    }
    const watcher = new ResizeObserver(draw)
    watcher.observe(el)
    draw()
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [model, angle])
  const stars = useMemo(
    () =>
      Array.from({ length: 140 }, (_, i) => (
        <i
          key={i}
          style={{
            left: Math.random() * 100 + '%',
            top: Math.random() * 95 + '%',
            opacity: 0.23 + Math.random() * 0.67,
            '--size': i % 12 === 0 ? '3px' : i % 5 ? '1px' : '2px',
          }}
        />
      )),
    [],
  )
  return (
    <div className="planet" id="model" style={{ '--sky': sky, '--fog': fog }}>
      <div className="stars">{stars}</div>
      <div className="planet-head">
        <span className="eyebrow">Terrain model</span>
        <span>
          <MoveHorizontal />
          Drag to rotate
        </span>
      </div>
      <div className="moon" />
      <div className="rim" />
      <canvas
        ref={ref}
        aria-label="Sample terrain. Use arrow keys to rotate."
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, angle }
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (drag.current) setAngle(drag.current.angle + (e.clientX - drag.current.x) * 0.012)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') rotate(-1)
          if (e.key === 'ArrowRight') rotate(1)
        }}
      />
      <div className="model-footer">
        <div>
          <h2>{world.name.trim() || 'Untitled world'}</h2>
          <p>{exposeReef ? 'Water hidden in preview' : flora[plant][0] + ' · ' + formations[formation][0]}</p>
        </div>
        <div className="rotation">
          <button
            className="seabed"
            onClick={() => setExposeReef(!exposeReef)}
            aria-label={exposeReef ? 'Show water' : 'Reveal reef'}
            title={exposeReef ? 'Show water' : 'Reveal the reef below the water'}
          >
            <Waves />
            <span>{exposeReef ? 'Show water' : 'Reveal reef'}</span>
          </button>
          <button onClick={() => rotate(-1)} aria-label="Rotate left">
            <ArrowLeft />
          </button>
          <button onClick={() => rotate(1)} aria-label="Rotate right">
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  )
}
// The same voxel coordinates used to place the in-game structures provide
// recognizable thumbnails instead of abstract icons for unfamiliar life.
function Specimen({ type, rock, glass }) {
  const image = useMemo(() => {
    const canvas = document.createElement('canvas')
    const size = 576
    canvas.width = canvas.height = size
    const cells = surface(sampleBlocks(type, rock, glass))
    paint(canvas, cells, Math.PI / 6)
    const { data } = canvas.getContext('2d').getImageData(0, 0, size, size)
    let x1 = size,
      y1 = size,
      x2 = 0,
      y2 = 0
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue
      const x = (i / 4) % size,
        y = Math.floor(i / 4 / size)
      x1 = Math.min(x1, x)
      x2 = Math.max(x2, x)
      y1 = Math.min(y1, y)
      y2 = Math.max(y2, y)
    }
    const sprite = document.createElement('canvas')
    sprite.width = x2 - x1 + 1
    sprite.height = y2 - y1 + 1
    sprite.getContext('2d').drawImage(canvas, -x1, -y1)
    return sprite.toDataURL()
  }, [type, rock, glass])
  return <img className="specimen" alt="" src={image} />
}

function Catalog({ label, icon, options, value, choose, children, rock, glass }) {
  return (
    <div className="group catalog">
      <div className="line">
        <h3>
          {icon}
          {label}
        </h3>
        {children}
      </div>
      <div className="specimens" role="group" aria-label={label}>
        {Object.entries(options).map(([key, [name]]) => (
          <button key={key} aria-pressed={key === value} onClick={() => choose(key)}>
            <Specimen
              type={key}
              rock={options === formations ? rock : 'basalt'}
              glass={key === 'sun_lens' ? glass : 'cyan'}
            />
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite">{options[value][1]}</p>
    </div>
  )
}

function Geology({ type }) {
  const [, top, middle, bottom] = surfaceTypes[type]
  return (
    <svg viewBox="0 0 32 36" aria-hidden="true" className="strata">
      <path fill={bottom} d="m1 21 15 7 15-7v7l-15 8-15-8z" />
      <path fill={middle} d="m1 14 15 7 15-7v8l-15 7-15-7z" />
      <path fill={top} d="m1 8 15-8 15 8v7l-15 7-15-7z" />
      <path fill="#1b112b" opacity=".23" d="m16 15 15-7v20l-15 8z" />
      <path fill="#fff" opacity=".24" d="m1 8 15-8 15 8-15 7z" />
    </svg>
  )
}
function Instructions({ close, world, doExport }) {
  const ref = useRef()
  const [done, setDone] = useState(false)
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  function save() {
    const file = new Blob([makePlanet(world)], { type: 'application/zip' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download =
      (world.name
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'Exoplanet') + '-26.4.zip'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    setDone(true)
  }
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label="Install your planet"
    >
      <article>
        <div className="line">
          <h3>{doExport ? world.name : 'Visit your planet'}</h3>
          <button className="plain" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <p>
          This standalone datapack replaces the Overworld in Minecraft Java 26.4.x with a single coastal biome.
          You’ll find {world.plant === 'sun_lens' ? 'sun lenses' : flora[world.plant][0].toLowerCase() + 's'} amid
          crystal reeds
          {world.formation !== 'natural' && ' and stone ' + formations[world.formation][0].toLowerCase()}.
        </p>
        <ol>
          <li>
            Create a <b>new Default world</b> in Creative or Spectator mode. Leave Terralith and other world
            generation packs disabled.
          </li>
          <li>
            Under <b>More → Data Packs</b>, add the downloaded ZIP and enable it. Keep it zipped.
          </li>
          <li>
            Try seed <b>321</b> near <b>X −32, Z 288</b> for a coast. Look for glowing plants on land and tide fans
            under water.
          </li>
        </ol>
        <p>
          The model shows sample shapes and colors. Minecraft chooses each site by terrain and seed. Normal
          survival resources can be scarce.
        </p>
        <button className="primary" disabled={!world.name.trim()} onClick={save}>
          {done ? (
            <>
              <Check />
              Download again
            </>
          ) : (
            <>
              <ArrowDownToLine />
              Download datapack
            </>
          )}
        </button>
      </article>
    </dialog>
  )
}
function App() {
  const [world, setWorld] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('planet.lab'))
      if (saved && typeof saved.name === 'string') {
        makePlanet(saved)
        return { ...defaults, ...saved }
      }
    } catch {}
    return defaults
  })
  const [modal, setModal] = useState(null)
  const [previous, setPrevious] = useState(null)
  useEffect(() => {
    try {
      localStorage.setItem('planet.lab', JSON.stringify(world))
    } catch {}
  }, [world])
  const set = (k, v) => setWorld((old) => ({ ...old, [k]: v }))
  const replace = (w) => {
    setPrevious(world)
    setWorld(w)
  }
  return (
    <>
      <header>
        <div className="wrap line">
          <div className="brand">
            <Orbit />
            Exoplanet Lab
          </div>
          <span className="version">Java 26.4</span>
          <nav>
            <button className="plain" onClick={() => setModal('help')} aria-label="How to use">
              <BookOpen />
              <span>How to use</span>
            </button>
            <button className="primary" onClick={() => setModal('export')} disabled={!world.name.trim()}>
              <ArrowDownToLine />
              Export<span> datapack</span>
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <section>
          <Planet world={world} />
          <div className="line worlds">
            <h3>Starting worlds</h3>
            {previous && (
              <button
                className="plain"
                onClick={() => {
                  setWorld(previous)
                  setPrevious(null)
                }}
              >
                <RotateCcw />
                Undo
              </button>
            )}
            <button className="plain" onClick={() => replace(randomWorld())}>
              <Dices />
              Randomize
            </button>
          </div>
          <div className="presets">
            {worlds.map((w) => (
              <button
                key={w.name}
                onClick={() => replace(w)}
                aria-pressed={Object.keys(w).every((k) => w[k] === world[k])}
              >
                <span className="orb" style={{ '--sky': w.sky, '--water': w.water, '--fog': w.fog }} />
                {w.name}
              </button>
            ))}
          </div>
          <div className="group climate">
            <h3>
              <Droplets />
              Atmosphere & water
            </h3>
            <div className="colors">
              {['sky', 'fog', 'water'].map((k) => (
                <label key={k}>
                  <span>{k}</span>
                  <div className="color-well">
                    <i style={{ background: world[k] }} />
                    {world[k].toUpperCase()}
                    <input
                      type="color"
                      aria-label={k + ' color'}
                      value={world[k]}
                      onChange={(e) => set(k, e.target.value)}
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>
        </section>
        <aside>
          <label className="field">
            World name
            <span>
              <input
                maxLength={42}
                value={world.name}
                aria-label="World name"
                onChange={(e) => set('name', e.target.value)}
                placeholder="Name your world"
              />
              <Pencil />
            </span>
          </label>
          <div className="group">
            <h3>
              <Layers />
              Geology
            </h3>
            <div className="rocks">
              {Object.entries(surfaceTypes).map(([k, [label]]) => (
                <button key={k} aria-pressed={world.rock === k} onClick={() => set('rock', k)}>
                  <Geology type={k} />
                  {label}
                  {world.rock === k && <Check />}
                </button>
              ))}
            </div>
          </div>
          <Catalog
            label="Rock formations"
            icon={<Mountain />}
            options={formations}
            value={world.formation}
            choose={(v) => set('formation', v)}
            rock={world.rock}
            glass={world.glass}
          >
            {world.formation !== 'natural' && (
              <label className="frequency">
                Frequency
                <select
                  aria-label="Formation frequency"
                  value={world.frequency}
                  onChange={(e) => set('frequency', e.target.value)}
                >
                  <option value="rare">Rare</option>
                  <option value="scattered">Scattered</option>
                  <option value="frequent">Frequent</option>
                </select>
              </label>
            )}
          </Catalog>
          <Catalog
            label="Plant life"
            icon={<Sprout />}
            options={flora}
            value={world.plant}
            choose={(v) => set('plant', v)}
            rock={world.rock}
            glass={world.glass}
          />
          <div className="group">
            <h3>
              <Gem />
              Crystal color & growth density
            </h3>
            <div className="crystals">
              {Object.entries(crystals).map(([k, [label, a, b]]) => (
                <button key={k} aria-pressed={world.glass === k} onClick={() => set('glass', k)}>
                  <i style={{ background: 'linear-gradient(120deg,' + a + ' 49%,' + b + ' 50%)' }} />
                  {label}
                </button>
              ))}
            </div>
            <div className="density" role="group" aria-label="Plant and crystal density">
              {['sparse', 'normal', 'dense'].map((k) => (
                <button key={k} aria-pressed={world.growth === k} onClick={() => set('growth', k)}>
                  {k}
                </button>
              ))}
            </div>
          </div>
          <button
            className="return-model"
            onClick={() => document.getElementById('model').scrollIntoView({ block: 'center' })}
          >
            <Orbit /> View terrain
          </button>
        </aside>
      </main>
      {modal && <Instructions world={world} close={() => setModal(null)} doExport={modal === 'export'} />}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
