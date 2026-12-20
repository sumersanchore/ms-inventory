// Dependency-free verification of the downloaded documentation, not app status.
import {readFileSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve, relative, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
function pathOf(file) {
  const p=resolve(root,file)
  assert(!relative(root,p).startsWith('..'),'Unexpected file path')
  return p
}
const get = file=>readFileSync(pathOf(file),'utf8')
const sums=get('SHA256SUMS.txt').trimEnd().split(/\r?\n/)
for (const row of sums) {
  const [hash,file]=row.split('  ')
  assert.equal(createHash('sha256').update(readFileSync(pathOf(file))).digest('hex'),hash,file)
}
const files=readdirSync(pathOf('phases')).filter(f=>f.endsWith('.md')).sort()
assert.equal(files.length,10)
const ids=new Set(),routes=new Set()
for(const [i,f] of files.entries()) {
  const md=get('phases/'+f)
  assert.ok(f.startsWith(String(i+1).padStart(2,'0')))
  assert.ok(md.includes('npm run build') && md.includes('package.json'))
  const screens=[...md.matchAll(/^### ([A-Z]\d{2}) .+$/gm)]
  assert.equal(screens.length,[6,12,10,6,8,3,6,7,6,14][i])
  for(let j=0;j<screens.length;j++){
    const m=screens[j], section=md.slice(m.index,screens[j+1]?.index??md.length)
    const route=section.match(/^`(\/[^`]+)` · Primary action/m)?.[1]
    assert.ok(route && !routes.has(route),m[1])
    assert.ok(!ids.has(m[1]),m[1])
    assert.ok(section.includes('src/app'+route+'/page.tsx'))
    for(const t of ['**Service**','**PostgreSQL**','**Offline mode','**Handler and acceptance rule**','**Next screen'])assert(section.includes(t),m[1]+' '+t)
    ids.add(m[1]); routes.add(route)
  }
}
assert.equal(ids.size,78)
const listed=get('shared/SCREEN-MAP.csv').trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[1])
assert.equal(listed.length,78)
assert.deepEqual(new Set(listed),ids)
assert.equal(get('verification/ACCEPTANCE.csv').trim().split(/\r?\n/).length-1,62)
console.log('OK — '+sums.length+' checksums, 10 phases, 78 unique screens, 78 routes and 62 acceptance rows. Application tests are separate.')
