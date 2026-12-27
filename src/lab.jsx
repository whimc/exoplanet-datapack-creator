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
  Clock3,
  Sun,
  Sunset,
  CloudFog,
  Flame,
  PawPrint,
  Ghost,
  Wind,
  Sparkles,
  CircleOff,
  Bird,
  Timer,
  Hourglass,
  Cloud,
  DropletOff,
  Flower2,
  Gem,
  Mountain,
  MountainSnow,
  Images,
  ScanSearch,
  Map as MapIcon,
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
import { formations, flora, frequencies, variantCount } from './ecology'
import { reliefs } from './relief'
import { fauna } from './fauna'
import { cycles, atmospheres } from './sky'
import { buildPlanet, sampleBlocks } from './landscape'
import { paint, surface } from './raster'
import '@fontsource/jersey-10/latin.css'
import './lab.css'

const fieldURL =
  location.protocol === 'file:' || import.meta.env.DEV
    ? 'https://whimc.github.io/exoplanet-datapack-creator/field/'
    : './field/index.html'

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
const seas = {
  water: ['Water', 'Water fills the basins. Change its color under Sky.'],
  lava: ['Lava', 'Lava fills seas and low caves. Explore in Creative mode to avoid burns.'],
  dry: ['Dry', 'Exposed seabeds become valleys. Deep underground lava can still form.'],
}
const icons = {
  water: Waves,
  lava: Flame,
  dry: DropletOff,
  none: CircleOff,
  wildlife: Bird,
  hostile: Ghost,
  mixed: PawPrint,
  clear: Sun,
  glow: Sparkles,
  spores: Flower2,
  ash: CloudFog,
  rapid: Timer,
  normal: Clock3,
  slow: Hourglass,
  locked: Sunset,
}
function creatureHint({ creatures, ocean }) {
  const habitat = { water: 'fish, nautiluses and glow squid', lava: 'striders', dry: '' }[ocean]
  const wildlife =
    ocean === 'lava' ? 'Goats, bats and striders' : habitat ? 'Goats, bats, ' + habitat : 'Goats and bats'
  if (creatures === 'wildlife') return wildlife + ' can spawn here.'
  if (creatures === 'mixed')
    return wildlife + ' share this world with monsters. Peaceful difficulty keeps monsters away.'
  return fauna[creatures][1]
}
const tabs = { Terrain: Mountain, Life: Sprout, Sky: Cloud }
function canopy({ plant, growth }) {
  if (growth === 'off') return 'No growth'
  return plant === 'none' ? 'Crystals only' : flora[plant][0]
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
    relief: pick(Object.keys(reliefs)),
    formation: pick(Object.keys(formations)),
    frequency: pick(Object.keys(frequencies)),
    plant: pick(Object.keys(flora)),
    ocean: pick(Object.keys(seas)),
    creatures: pick(Object.keys(fauna)),
    air: pick(Object.keys(atmospheres)),
    cycle: pick(Object.keys(cycles)),
  }
}
function useRotation(initialAngle, toggleView) {
  const drag = useRef()
  const [angle, setAngle] = useState(initialAngle)
  const rotate = (d) => setAngle((a) => a + (d * Math.PI) / 4)
  const controls = {
    tabIndex: 0,
    onPointerDown(e) {
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { x: e.clientX, angle }
    },
    onLostPointerCapture() {
      drag.current = null
    },
    onPointerMove(e) {
      if (drag.current) setAngle(drag.current.angle + (e.clientX - drag.current.x) * 0.012)
    },
    onKeyDown(e) {
      if (e.key === 'ArrowLeft') rotate(-1)
      else if (e.key === 'ArrowRight') rotate(1)
      else if (toggleView && e.key === 'ArrowUp') toggleView(true)
      else if (toggleView && e.key === 'ArrowDown') toggleView(false)
      else return
      e.preventDefault()
    },
  }
  return { angle, rotate, controls }
}

function Planet({ world }) {
  const ref = useRef()
  const { sky, fog, water, rock, glass, growth, plant, formation, frequency, ocean, air, cycle } = world
  const relief = world.relief ?? 'classic'
  const [exposeReef, setExposeReef] = useState(false)
  useEffect(() => setExposeReef(false), [ocean])
  const hasReef = relief === 'classic' && growth !== 'off' && plant !== 'none'
  const reefLabel = exposeReef ? 'Show water' : hasReef ? 'Reveal reef' : 'Hide water'
  const model = useMemo(
    () =>
      surface(buildPlanet({ rock, glass, growth, water, plant, relief, formation, frequency, ocean, exposeReef })),
    [rock, glass, growth, water, plant, relief, formation, frequency, ocean, exposeReef],
  )
  const [overhead, setOverhead] = useState(false)
  const { angle, rotate, controls } = useRotation(Math.PI / 4, setOverhead)
  useLayoutEffect(() => {
    const el = ref.current
    let frame
    const draw = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        el.width = Math.round(el.clientWidth * 2)
        el.height = Math.round(el.clientHeight * 2)
        if (el.width && el.height) paint(el, model, angle, { elevation: overhead ? 0.98 : 0.45 })
      })
    }
    const watcher = new ResizeObserver(draw)
    watcher.observe(el)
    draw()
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [model, angle, overhead])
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
    <div className="planet" id="model" data-cycle={cycle} data-air={air} style={{ '--sky': sky, '--fog': fog }}>
      <div className="stars">{stars}</div>
      <div className="planet-head">
        <span className="eyebrow">Terrain model</span>
        <span className="drag-hint">
          <MoveHorizontal />
          Drag to rotate
        </span>
        <button
          type="button"
          aria-label="Overhead view"
          aria-pressed={overhead}
          title={overhead ? 'Return to angled view' : 'See the terrain from above'}
          onClick={() => setOverhead(!overhead)}
        >
          <MapIcon />
          Overhead
        </button>
      </div>
      <div className="moon" />
      <div className="rim" />
      <canvas
        ref={ref}
        aria-label={`Sample terrain. ${reliefs[relief][0]}, ${formations[formation][0]}. Left and right rotate, up and down switch views.`}
        {...controls}
      />
      {air !== 'clear' && (
        <div className="particles" aria-hidden="true">
          {Array.from({ length: air === 'glow' ? 22 : air === 'spores' ? 48 : 80 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37.7) % 99) + '%',
                top: 12 + ((i * 23.6) % 70) + '%',
                animationDelay: -(i * 0.93) + 's',
                animationDuration: 5 + (i % 6) + 's',
              }}
            />
          ))}
        </div>
      )}
      <div className="model-footer">
        <div>
          <h2>{world.name.trim() || 'Untitled world'}</h2>
          <p>
            {ocean === 'water' && exposeReef
              ? 'Water hidden in preview'
              : canopy(world) + ' · ' + formations[formation][0]}
          </p>
        </div>
        <div className="rotation">
          {ocean === 'water' && (
            <button
              className="seabed"
              onClick={() => setExposeReef(!exposeReef)}
              aria-label={reefLabel}
              title={exposeReef ? 'Show water' : 'Inspect the seabed'}
            >
              <Waves />
              <span>{reefLabel}</span>
            </button>
          )}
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
function Specimen({ type, rock, glass, variant = 0 }) {
  const image = useMemo(() => {
    const canvas = document.createElement('canvas')
    const size = 576
    canvas.width = canvas.height = size
    const cells = surface(sampleBlocks(type, rock, glass, variant))
    paint(canvas, cells, Math.PI / 6 - ((variant % 2) * Math.PI) / 2)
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
  }, [type, rock, glass, variant])
  return <img className="specimen" alt="" src={image} />
}

function useDialog() {
  const ref = useRef()
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return ref
}

function FormationStudy({ type, rock, glass, close }) {
  const ref = useDialog()
  const stage = useRef()
  const [variant, setVariant] = useState(0)
  const { angle, rotate, controls } = useRotation(Math.PI / 9)
  const count = variantCount(type)
  const cells = useMemo(() => surface(sampleBlocks(type, rock, glass, variant)), [type, rock, glass, variant])
  useLayoutEffect(() => {
    // Odd variants are quarter-turned in world generation. Face their wider
    // side toward the viewer for a consistent comparison across the set.
    paint(stage.current, cells, angle - ((variant % 2) * Math.PI) / 2, { elevation: 0.23, span: 17 })
  }, [angle, cells, variant])
  return (
    <dialog
      ref={ref}
      className="study"
      aria-label={formations[type][0]}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <div className="line">
          <h3>{formations[type][0]}</h3>
          <button className="plain" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="study-stage">
          <canvas
            width="800"
            height="520"
            ref={stage}
            aria-label="Formation model. Drag or use left and right arrow keys to rotate."
            {...controls}
          />
          <button onClick={() => rotate(-1)} aria-label="Rotate formation left">
            <ArrowLeft />
          </button>
          <button onClick={() => rotate(1)} aria-label="Rotate formation right">
            <ArrowRight />
          </button>
        </div>
        <p aria-live="polite">
          {surfaceTypes[rock][0]} · Shape {variant + 1} of {count}
        </p>
        <div className="specimens" role="group" aria-label="Formation shapes">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              aria-pressed={i === variant}
              aria-label={'Shape ' + (i + 1)}
              onClick={() => setVariant(i)}
            >
              <Specimen type={type} rock={rock} glass={glass} variant={i} />
            </button>
          ))}
        </div>
        <p>Drag to rotate. The datapack includes all {count} shapes. Minecraft chooses one at each site.</p>
      </article>
    </dialog>
  )
}

function Catalog({ label, icon, options, value, choose, children, rock, glass }) {
  const [inspecting, setInspecting] = useState(false)
  return (
    <div className="group catalog">
      <div className="line">
        <h3>
          {icon}
          {label}
        </h3>
        {children}
      </div>
      <div
        className={options === formations ? 'specimens landforms' : 'specimens'}
        role="group"
        aria-label={label}
      >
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
      <p aria-live="polite">
        {options[value]?.[1] ??
          'Choose a density for glass reeds and crystal clusters, or turn growth off for bare rock.'}
        {options === formations && variantCount(value) > 2 && (
          <button className="inspect" aria-haspopup="dialog" onClick={() => setInspecting(true)}>
            <ScanSearch /> Inspect shapes
          </button>
        )}
      </p>
      {inspecting && <FormationStudy type={value} rock={rock} glass={glass} close={() => setInspecting(false)} />}
    </div>
  )
}

function Choices({ label, icon: Icon, options, value, choose, hint }) {
  return (
    <div className="group choices">
      <h3>
        <Icon />
        {label}
      </h3>
      <div className="choices-grid" role="group" aria-label={label}>
        {Object.entries(options).map(([id, [name]]) => {
          const OptionIcon = icons[id]
          return (
            <button key={id} aria-pressed={value === id} onClick={() => choose(id)}>
              <OptionIcon />
              {name}
            </button>
          )
        })}
      </div>
      <p aria-live="polite">{hint || options[value][1]}</p>
    </div>
  )
}

function Summary({ world, edit }) {
  const { ocean, creatures, air, cycle } = world
  return (
    <div className="summary">
      {[
        ['Terrain', 'Oceans', ocean, seas[ocean][0]],
        ['Life', 'Creatures', creatures, fauna[creatures][0]],
        ['Sky', 'Atmosphere', air, atmospheres[air][0]],
        ['Sky', 'Day length', cycle, cycles[cycle][0]],
      ].map(([tab, label, id, value]) => {
        const OptionIcon = icons[id]
        return (
          <button key={label} aria-label={'Edit ' + label.toLowerCase() + ', ' + value} onClick={() => edit(tab)}>
            <OptionIcon />
            <span>
              <small>{label}</small>
              {value}
            </span>
          </button>
        )
      })}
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
// Cross sections show the difference between large-scale terrain and the
// individual rock formations that can grow on top of any landscape.
const profiles = {
  classic: 'M0 17H6V12H13V9H18V4H25V1H33V5H38V10H43V15H50V17H56V14H61V10H68V8H75V12H80V27H0Z',
  canyons: 'M0 3H20V6H26V11H30V17H34V22H45V19H49V13H53V7H58V3H73V6H80V27H0Z',
  gullies: 'M0 6H7V9H11V18H16V10H19V4H25V1H31V7H35V14H39V21H45V13H49V9H53V5H60V9H64V17H69V11H73V6H80V27H0Z',
}
function Landscape({ world, choose }) {
  const { rock, relief = 'classic' } = world
  const [, top, middle, bottom] = surfaceTypes[rock]
  return (
    <div className="group landscape">
      <h3>
        <MountainSnow />
        Landscape
      </h3>
      <div className="landscape-grid" role="group" aria-label="Landscape" aria-describedby="relief-hint">
        {Object.entries(reliefs).map(([id, [name]]) => (
          <button key={id} aria-pressed={id === relief} onClick={() => choose(id)}>
            <svg viewBox="0 0 80 27" aria-hidden="true">
              <path fill={top} d={profiles[id]} />
              <path fill={middle} d={profiles[id]} transform="translate(0 5)" />
              <path fill={bottom} d={profiles[id]} transform="translate(0 12)" />
            </svg>
            {name}
          </button>
        ))}
      </div>
      <p id="relief-hint" aria-live="polite">
        {reliefs[relief][1]}
      </p>
    </div>
  )
}
function Instructions({ close, world, doExport }) {
  const ref = useDialog()
  const [done, setDone] = useState(false)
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
        <p>This pack replaces the Overworld with a single biome in Minecraft Java 26.4.x.</p>
        {!doExport && (
          <p>
            Choose a <b>Landscape</b> to shape the terrain, then add <b>Rock formations</b> independently.
            Try Overhead to follow the channels. The{' '}
            <a href={fieldURL} target="_blank" rel="noopener">
              Minecraft gallery
            </a>{' '}
            shows the starting worlds before your edits.
          </p>
        )}
        <div className="manifest">
          <span>
            {reliefs[world.relief ?? 'classic'][0]} · {formations[world.formation][0]} · {canopy(world)}
          </span>
          <span>
            {world.ocean === 'dry' ? 'Dry basins' : seas[world.ocean][0] + ' seas'} ·{' '}
            {fauna[world.creatures][0]} · {atmospheres[world.air][0]} · {cycles[world.cycle][0]}
          </span>
        </div>
        {world.ocean === 'lava' && <p>Lava can cover the spawn area and fill caves. Use Creative mode.</p>}
        {world.cycle !== 'normal' && (
          <p>
            The pack{' '}
            {world.cycle === 'locked'
              ? 'sets and pauses the Overworld clock at dusk'
              : 'sets the Overworld day to ' + cycles[world.cycle][0]}{' '}
            each time it loads.
          </p>
        )}
        <ol>
          <li>
            Create a <b>new Default world</b> in Creative or Spectator mode. Leave Terralith and other world
            generation packs disabled.
          </li>
          <li>
            Under <b>More → Data Packs</b>, add the downloaded ZIP and enable it. Keep it zipped.
          </li>
          <li>
            Try seed <b>321</b>.{' '}
            {world.relief && world.relief !== 'classic' ? (
              'Fly above the landscape to follow the channels, then descend to see the rock layers.'
            ) : (
              <>
                Explore the {world.ocean === 'dry' ? 'basin' : 'coast'} near <b>X −32, Z 288</b>.
              </>
            )}
          </li>
        </ol>
        <p>
          The model shows sample shapes and colors. Terrain and seed affect placement. Light, difficulty and
          terrain limit creature spawns. Survival resources can be scarce.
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
  const [tab, setTab] = useState('Terrain')
  const panel = useRef()
  const showPanel = (name) => {
    setTab(name)
    if (window.matchMedia('(max-width: 945px)').matches || panel.current.getBoundingClientRect().top < 0)
      panel.current.scrollIntoView({ block: 'start' })
    panel.current.querySelector('[data-tab="' + name + '"]').focus({ preventScroll: true })
  }
  const [modal, setModal] = useState(null)
  const [previous, setPrevious] = useState(null)
  useEffect(() => {
    try {
      localStorage.setItem('planet.lab', JSON.stringify(world))
    } catch {}
  }, [world])
  const set = (k, v) => setWorld((old) => ({ ...old, [k]: v }))
  function choosePlant(plant) {
    setWorld({ ...world, plant, growth: world.growth === 'off' ? 'normal' : world.growth })
  }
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
            <a
              className="plain"
              href={fieldURL}
              target="_blank"
              rel="noopener"
              aria-label="In Minecraft"
              title="See in-game screenshots of the starting worlds"
            >
              <Images />
              <span>In Minecraft</span>
            </a>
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
          <Summary world={world} edit={showPanel} />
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
        </section>
        <aside ref={panel}>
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
          <div className="tabs" role="group" aria-label="World settings">
            {Object.entries(tabs).map(([label, Icon]) => (
              <button key={label} data-tab={label} aria-pressed={label === tab} onClick={() => setTab(label)}>
                <Icon />
                {label}
              </button>
            ))}
          </div>
          {tab === 'Terrain' && (
            <>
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
              <Landscape world={world} choose={(v) => set('relief', v)} />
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
              <Choices
                label="Oceans"
                icon={Waves}
                options={seas}
                value={world.ocean}
                choose={(v) => set('ocean', v)}
              />
            </>
          )}
          {tab === 'Life' && (
            <>
              <Catalog
                label="Plant life"
                icon={<Sprout />}
                options={flora}
                value={world.growth === 'off' ? 'none' : world.plant}
                choose={choosePlant}
                rock={world.rock}
                glass={world.glass}
              >
                <button
                  className="no-plants"
                  aria-pressed={world.plant === 'none' && world.growth !== 'off'}
                  onClick={() => choosePlant('none')}
                >
                  Crystals only
                </button>
              </Catalog>
              <div className="group">
                <h3>
                  <Gem />
                  Crystal color & growth density
                </h3>
                <div className="crystals">
                  {Object.entries(crystals).map(([k, [label, a, b]]) => (
                    <button
                      key={k}
                      disabled={world.growth === 'off'}
                      aria-pressed={world.glass === k}
                      onClick={() => set('glass', k)}
                    >
                      <i style={{ background: 'linear-gradient(120deg,' + a + ' 49%,' + b + ' 50%)' }} />
                      {label}
                    </button>
                  ))}
                </div>
                <div className="density" role="group" aria-label="Plant and crystal density">
                  {['off', 'sparse', 'normal', 'dense'].map((k) => (
                    <button key={k} aria-pressed={world.growth === k} onClick={() => set('growth', k)}>
                      {k[0].toUpperCase() + k.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <Choices
                label="Creatures"
                icon={PawPrint}
                options={fauna}
                value={world.creatures}
                choose={(v) => set('creatures', v)}
                hint={creatureHint(world)}
              />
            </>
          )}
          {tab === 'Sky' && (
            <>
              <Choices
                label="Atmosphere"
                icon={Wind}
                options={atmospheres}
                value={world.air}
                choose={(v) => set('air', v)}
              />
              <Choices
                label="Day length"
                icon={Clock3}
                options={cycles}
                value={world.cycle}
                choose={(v) => set('cycle', v)}
              />
              <div className="group climate">
                <h3>
                  <Droplets />
                  {world.ocean === 'water' ? 'Sky, fog & water colors' : 'Sky & fog colors'}
                </h3>
                <div className="colors">
                  {(world.ocean === 'water' ? ['sky', 'fog', 'water'] : ['sky', 'fog']).map((k) => (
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
            </>
          )}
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
