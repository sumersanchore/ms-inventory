import {describe,it,expect} from 'vitest'
import {parseServerEnv} from '@/lib/config/env'
import {redactValue} from '@/server/logger'
import {loadMigrationFiles,stripOuterTransactionBlock} from '@/database/migrate'
import {syncPushRequestSchema} from '@/validations/sync'
import {readFileSync} from 'node:fs'
describe('Phase 00 invariants',()=>{
 it('rejects missing settings and malformed envelopes',()=>{
 expect(()=>parseServerEnv({})).toThrow()
 expect(syncPushRequestSchema.safeParse({commands:[]}).success).toBe(false)
 })
 it('redacts nested secrets',()=>{expect(JSON.stringify(redactValue({payload:{qty:200},extra:{token:'private'}}))).not.toMatch(/private|200/)})
 it('uses reviewed SQL and keeps registry writes in the same transaction',()=>{
 const files=loadMigrationFiles()
 expect(files.map(f=>f.version).slice(0, 4)).toEqual(['001','002','003','004'])
 for(const filename of ['001_core.sql','002_quick.sql']) {
  const file=files.find(f=>f.filename===filename)!
  expect(file.sql.replaceAll('\r\n','\n').trim()).toEqual(readFileSync('dev-docs/postgres/'+filename,'utf8').replaceAll('\r\n','\n').trim())
 }
 const core=files.find(f=>f.filename==='001_core.sql')!
 expect(stripOuterTransactionBlock(core.sql)).toMatch(/^CREATE SCHEMA inv;/)
 })
})
