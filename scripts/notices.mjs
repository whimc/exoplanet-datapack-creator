import { readFileSync } from 'node:fs'

// Include the notices in downloaded single-file builds as well as the source tree.
const packages = [
  'react',
  'react-dom',
  'scheduler',
  'fflate',
  'lucide-react',
  '@fontsource-variable/dm-sans',
  '@fontsource/jersey-10',
]
const notices = packages.map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
export const credits =
  '<script type="text/plain" id="third-party-notices">' +
  notices.join('\n\n').replace(/<\/script/gi, '<\\/script') +
  '</script>'
