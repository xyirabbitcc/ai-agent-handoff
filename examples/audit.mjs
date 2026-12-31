import { readFileSync } from 'node:fs'
import { parseText, auditHandoff, buildPacket, mergeSessions } from '../src/index.mjs'

const read = name => parseText(readFileSync(new URL(name,import.meta.url),'utf8'))
const first = read('messages.json')
const missed = auditHandoff(first,read('incomplete.json'))
console.log('Before', missed.counts)

const session = mergeSessions([first,read('transcript.txt')])
const packet = buildPacket(session, {target:'codex',pins:[2]})
const result = auditHandoff(first,parseText(JSON.stringify(packet)))
console.log('After',result.counts)
if (!result.clean) process.exitCode = 3
