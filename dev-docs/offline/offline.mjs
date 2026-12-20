// Browser module. One opaque vault ID per (origin, company, actor, device, epoch).
// Supply an unlocked, non-extractable AES-GCM key; never put it in localStorage.
export async function openOutbox(vaultId, key) {
  const ns = 'industrial.v1.' + vaultId
  const enc = new TextEncoder(), dec = new TextDecoder()
  const db = await new Promise((resolve,reject)=>{
    const r = indexedDB.open(ns,1)
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore('outbox',{keyPath:'seq',autoIncrement:true})
      s.createIndex('command','id',{unique:true})
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.onblocked = () => reject(new Error('Close other tabs to upgrade'))
  })
  db.onversionchange = () => db.close()
  function run(mode, fn) {
    return new Promise((resolve,reject)=>{
      const t = db.transaction('outbox',mode,{durability:'strict'})
      t.onabort = () => reject(t.error || new Error('Write aborted'))
      const r = fn(t.objectStore('outbox'))
      t.oncomplete = () => resolve(r.result)
    })
  }
  async function seal(id,value) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const data = await crypto.subtle.encrypt({name:'AES-GCM',iv,
      additionalData:enc.encode(ns+'|'+id)},key,enc.encode(JSON.stringify(value)))
    return {iv,data}
  }
  async function read(id,blob) {
    const buf = await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.iv,
      additionalData:enc.encode(ns+'|'+id)},key,blob.data)
    return JSON.parse(dec.decode(buf))
  }
  async function enqueue(cmd) {
    if (!cmd.id || !Array.isArray(cmd.dependsOn)) throw new Error('Invalid envelope')
    const body = await seal(cmd.id,cmd)
    const row = {id:cmd.id,body,state:'pending',tries:0,next:0}
    await run('readwrite',s=>s.add(row))
    return cmd.id
  }
  const list = () => run('readonly',s=>s.getAll())
  const put = row => run('readwrite',s=>s.put(row))
  // send resolves business results, throws with .pause=true for auth/upgrade.
  // Network, timeout, 429 and 5xx errors throw with optional retryAfterMs.
  async function drain(send) {
    if (!navigator.locks) throw new Error('Single-writer fallback required')
    return navigator.locks.request(ns+'.sync',{ifAvailable:true},async lock=>{
      if(!lock) return 'busy'
      const rows = await list()
      const applied = new Set(rows.filter(r=>r.state==='applied').map(r=>r.id))
      for (const row of rows) {
        if (row.state!=='pending' || row.next>Date.now()) continue
        const cmd = await read(row.id,row.body)
        if (cmd.id!==row.id) throw new Error('Envelope mismatch')
        if (cmd.dependsOn.some(id=>!applied.has(id))) continue
        let reply
        try {
          reply = await send(cmd)
        } catch(e) {
          if(e.pause) return 'paused'
          row.tries++
          const wait = Math.random()*Math.min(300000,1000*2**Math.min(row.tries,9))
          row.next = Date.now()+Math.max(1000,wait,e.retryAfterMs||0)
          await put(row)
          return 'retry'
        }
        if(reply.id!==cmd.id || !['applied','conflict','rejected'].includes(reply.status))
          throw new Error('Invalid server response')
        row.reply = await seal(row.id,reply)
        row.state = reply.status
        // A crash before this commit leaves pending. Reuse the same command ID.
        await put(row)
        if(row.state==='applied') applied.add(row.id)
      }
      return 'scanned'
    })
  }
  return {enqueue,drain,list,read,close:()=>db.close()}
}
