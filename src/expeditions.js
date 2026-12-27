// Two bare-rock controls for comparing the new formations with the planets.
import { worlds } from './pack.js'

export const studies = [
  {
    ...worlds.find((w) => w.name === 'Ember Dunes'),
    name: 'Windcut Towers',
    formation: 'hoodoos',
    frequency: 'frequent',
    ocean: 'dry',
    growth: 'off',
    air: 'clear',
  },
  {
    ...worlds.find((w) => w.name === 'Copper Gale'),
    name: 'Tilted Coast',
    formation: 'flatirons',
    frequency: 'frequent',
    ocean: 'water',
    growth: 'off',
    cycle: 'normal',
  },
]
export const expeditions = [
  ...worlds.map((planet) => [planet.plant, planet]),
  ...studies.map((planet) => [planet.formation, planet]),
]
