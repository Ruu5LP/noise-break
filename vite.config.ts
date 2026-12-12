import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const licenses = ['phaser/LICENSE.md', 'eventemitter3/LICENSE']
  .map((path) => readFileSync('node_modules/' + path, 'utf8'))
  .join('\n')
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'third-party-licenses',
      apply: 'build',
      transformIndexHtml: (html) => html + '\n<!--\n' + licenses + '\n-->',
    },
  ],
})
