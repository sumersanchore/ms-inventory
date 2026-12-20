"use client"
import {useState,useRef,type ReactNode} from "react"
import {useOfflineSyncState} from "@/components/sync-centre"
import Decimal from "decimal.js"
export type Values=Record<string,string>
export type Row=Values & {id:string,name:string,version:string,sku:string,code:string,symbol:string}
export type Data={items:Row[],categories:Row[],brands:Row[],attributes:Row[],units:Row[],groups:Row[],parties:Row[],employees:Row[],locations:Row[],warehouses:Row[],tiers:Row[],conversions:Row[],reorderRules:Row[],openings:Row[]}
export type Payload=Record<string,unknown>
export type Result={id:string,review:string,documents?:{number:string,onHand?:string}[],number?:string,price?:{rate:string,name:string},batchId:string,digest:string,mappingHash:string,committed?:boolean,imported?:number,rows?:{row:number,error:string,skipped?:boolean,raw:Values,review?:Values}[],totals?:{label:string,qty:string,value:string}[],sheets?:{sheet:string,headers:string[],sample:string[][]}[]}
export type Submit=(path:string,body:Payload,version?:string,preview?:boolean)=>Promise<Result>
export type Props={data:Data,send:Submit}
export const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date())
export const money=(s?:string)=>s==null?"—":"₹"+new Decimal(s).toFixed(2).replace(/\B(?=(\d{2})*\d{3}\.)/g,",")
export const input="mt-1 block w-full min-w-0 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm h-11 focus:border-[#0859B6] disabled:bg-slate-100"
export const panel="rounded-md border border-[#E1E7EF] bg-white p-4 sm:p-6 space-y-4 min-w-0"
export const grid="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
export const button="min-h-11 rounded-md border border-[#CBD5E1] px-4 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
export function Primary({children,disabled=false}:{children:ReactNode,disabled?:boolean}){return <button disabled={disabled} className="min-h-11 rounded-md bg-[#0859B6] px-5 text-sm font-semibold text-white hover:bg-[#064b9a] disabled:opacity-50">{children}</button>}
export function formData(e:React.FormEvent<HTMLFormElement>){
e.preventDefault()
return Object.fromEntries(new FormData(e.currentTarget)) as Values
}
export function Field({label,k,initial,options,optional=false,type="text",on,disabled=false,step="0.000001"}:{label:string,k:string,initial?:unknown,options?:(string|Row)[],optional?:boolean,type?:string,on?:(v:string)=>void,disabled?:boolean,step?:string}){
const attrs={name:k,defaultValue:String(initial??""),required:!optional,className:input,disabled,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>on?.(e.target.value)}
return <label className="block min-w-0 text-[13px] font-medium">{label}{!optional&&" *"}{options?<select {...attrs}><option value="">Select…</option>{options.map(o=>typeof o==="string"?<option key={o}>{o}</option>:<option value={o.id} key={o.id}>{[o.sku||o.code,o.name||o.symbol||o.number].filter(Boolean).join(" · ")}</option>)}</select>:<input {...attrs} type={type} {...(type==="number"?{min:"0",step,inputMode:"decimal" as const}:{})}/>}</label>
}
export function Toggle({label,k,initial=false,on}:{label:string,k:string,initial?:boolean,on?:(v:boolean)=>void}){return <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name={k} defaultChecked={initial} onChange={e=>on?.(e.target.checked)}/>{label}</label>}
export function Register({rows,columns,on}:{rows:Row[],columns:Record<string,string>,on?:(r:Row)=>void}){
const [search,setSearch]=useState("")
const visible=rows.filter(r=>Object.keys(columns).some(k=>String(r[k]??"").toLowerCase().includes(search.trim().toLowerCase())))
return <section className={panel}><div className="flex flex-wrap items-center justify-between gap-2"><strong>Records ({visible.length})</strong><label>Search records<input className={input} type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
{!visible.length&&<p>{rows.length?"No matches. Try another search.":"No records yet."}</p>}
{visible.map((r,i)=><div key={r.id||i} className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3 tabular-nums">{Object.entries(columns).map(([k,label])=><div key={k} className="min-w-24 flex-1 break-words"><div className="text-xs text-[#526579]">{label}</div>{String(r[k]??"—")}</div>)}{on&&<button type="button" className={button} onClick={()=>{on(r);window.scrollTo(0,0)}}>Edit</button>}</div>)}</section>
}
export function Summary({result}:{result:Result}){
return <section className={panel} role="status">{result.batchId&&<p className="break-all">Batch {result.batchId} {result.committed&&"· "+result.imported+" imported"}</p>}{result.totals?.map(t=><p key={t.label} className="break-words tabular-nums">{t.label} · {Number(t.qty)>0&&new Decimal(t.qty).toString()+" · "}{money(t.value)}</p>)}{result.documents?.map(d=><p key={d.number}>{d.number} {d.onHand&&"· On hand "+d.onHand}</p>)}{result.price&&<p>{result.price.name} · {result.price.rate?money(result.price.rate):"Enter a rate at trade entry"}</p>}{result.number}</section>
}
export async function request(path:string,body?:Payload,key?:string,version?:string){
const res=await fetch("/api/v1/"+path,{cache:"no-store",...(body?{method:/^(items|categories|catalog\/nodes|employees)\//.test(path)?"PUT":"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key??crypto.randomUUID(),...(version?{"If-Match":version}:{})},body:JSON.stringify(body)}:{})})
const out=await res.json()
if(!res.ok){const issue=Object.entries(out.errors?.fieldErrors??{})[0]
if(issue)document.getElementsByName(issue[0])[0]?.focus()
throw new Error(issue?issue.join(" — "):out.message||"Request failed")}
return out
}
export function useSend(refresh:()=>void){
const last=useRef({hash:"",key:""}),[error,setError]=useState(""),[result,setResult]=useState<Result>(),[busy,setBusy]=useState(false)
const {online}=useOfflineSyncState()
const send:Submit=async(path,body,version,preview)=>{
const hash=JSON.stringify([path,body,version])
if(last.current.hash!==hash)last.current={hash,key:crypto.randomUUID()}
setBusy(true);setError("");setResult(undefined)
try{
const value=await request(path,body,last.current.key,version)
if(!preview){setResult(value);refresh()}
last.current.hash=""
return value
}catch(e){setError(e instanceof Error?e.message:"Connection lost. Retry unchanged.");throw e}
finally{setBusy(false)}
}
return {send,online,busy,error,result}
}
export const attempt=(p:Promise<unknown>)=>{void p.catch(()=>undefined)}
