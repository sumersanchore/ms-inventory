// Test-only localhost fixture. Never use its deterministic key in a real vault.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const server = http.createServer((req,res) => {
  res.setHeader('Cache-Control','no-store')
  if (req.url === '/offline.mjs') {
    res.setHeader('Content-Type','application/javascript')
    res.end(fs.readFileSync(path.resolve(__dirname,'../offline/offline.mjs')))
  } else {
    res.setHeader('Content-Type','text/html')
    res.end('<title>Inventory outbox check</title>')
  }
})
async function run() {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
  try {
    const page = await browser.newPage()
    await page.goto('http://127.0.0.1:' + server.address().port)
    const unlock = () => page.evaluate(async () => {
      const {openOutbox} = await import('/offline.mjs')
      const k = await crypto.subtle.importKey('raw',new Uint8Array(32),'AES-GCM',false,['encrypt','decrypt'])
      window.q = await openOutbox('fixture',k)
    })
    await unlock()
    await page.context().setOffline(true)
    await page.evaluate(async () => {
      for (const [id,dependsOn] of [['a',[]],['b',['a']],['c',[]],['d',['c']]]) {
        await q.enqueue({id,dependsOn,item:'Test oil'})
      }
    })
    await page.context().setOffline(false)
    await page.reload()
    await unlock()
    const result = await page.evaluate(async () => {
      const ids = []
      const pause = await q.drain(async () => {throw Object.assign(new Error(),{pause:true})})
      await q.drain(async cmd => {
        ids.push(cmd.id)
        return {id:cmd.id,status:cmd.id==='c'?'conflict':'applied'}
      })
      const rows = await q.list()
      await q.drain(async cmd => {ids.push(cmd.id)})
      return [pause,ids,rows.map(r=>r.state),(await q.read(rows[0].id,rows[0].body)).item]
    })
    assert.deepEqual(result,['paused',['a','b','c'],['applied','applied','conflict','pending'],'Test oil'])
    console.log('Outbox check passed',result)
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
