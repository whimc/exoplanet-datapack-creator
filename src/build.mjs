// Run with Node from this repository after npm install. No game files are read.
import { writeFileSync } from 'node:fs'
import { makePlanet } from './pack.js'

const result = new URL('Glass-Tide-26.4.zip', import.meta.url)
writeFileSync(result, makePlanet())
console.log('Built', decodeURIComponent(result.pathname))
