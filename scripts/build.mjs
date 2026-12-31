import { readFileSync, writeFileSync } from 'node:fs'
import { agents, sources } from '../src/agents.mjs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const code = ['src/agents.mjs','src/adapters.mjs','src/session.mjs','src/brief.mjs','src/relay.mjs','src/audit.mjs','src/demo.mjs'].map(read)
  .map(s => s.replace(/^import .*$/gm, '').replace(/^export \{.*$/gm, '').replace(/^export /gm,'')).join('\n')
const examples = Object.fromEntries(sources.map(source => [source,read('examples/' + agents[source].demo)]))
const js = [code, 'const examples = ' + JSON.stringify(examples).replaceAll('<','\\u003c'), read('web/viewer.mjs')].join('\n')
const html = read('web/template.html')
  .replace('/*CSS*/', () => read('web/viewer.css'))
  .replace('/*JS*/', () => js)
writeFileSync(new URL('../docs/index.html', import.meta.url), html)
