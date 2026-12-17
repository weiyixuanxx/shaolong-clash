import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const script=readFileSync(new URL('../public/sl-cache.js',import.meta.url),'utf8')
const host='https://example.test'
const shell='<html><meta name="sl-version" content="xyz"><body id="sl-game"><script>window.gameLite=true</script></body></html>'
const html=markup=>new Response(markup,{headers:{'Content-Type':'text/html; charset=utf-8'}})
function harness(){
 const ev={}, store=new Map(), fetcher={get:async()=>html(shell)}
 const cold={open:async()=>({put:async(k,r)=>store.set(k,r)}),match:async k=>store.get(k)?.clone(),
  keys:async()=>['another-app','sl-web-previous','sl-web-xyz'],delete:async k=>removed.push(k)}
 const removed=[]
 runInNewContext(script,{URL,AbortController,fetch:(...p)=>fetcher.get(...p),caches:cold,
  setTimeout,clearTimeout,self:{location:new URL(host+'/sl-cache.js?build=xyz'),addEventListener:(k,v)=>ev[k]=v,
   clients:{claim(){}},skipWaiting(){}}})
 const step=k=>new Promise((resolve,reject)=>ev[k]({waitUntil:p=>p.then(resolve,reject)}))
 const serve=(path,method='GET',mode='navigate')=>{
   let result
   ev.fetch({request:{method,mode,url:host+path},respondWith:v=>result=v})
   return result
 }
 return {step,serve,store,fetcher,removed}
}
test('cache only a complete versioned game, never store requests to rooms or other resources',async()=>{
 const {step,serve,store,removed,fetcher}=harness()
 fetcher.get=async()=>html('<html>partial download')
 await assert.rejects(step('install'))
 assert.equal(store.size,0)
 fetcher.get=async()=>html(shell)
 await step('install')
 await step('activate')
 assert.equal(store.size,1)
 assert.deepEqual(removed,['sl-web-previous'])
 assert.equal(serve('/api/room','POST'),undefined)
 assert.equal(serve('/api/room'),undefined)
 assert.equal(serve('/play','GET','cors'),undefined)
})
test('failed and interrupted navigations fall back to the shell, good responses remain current',async()=>{
 const {step,serve,fetcher}=harness()
 await step('install')
 const latest=shell.replace('xyz','new')
 fetcher.get=async()=>html(latest)
 assert.equal(await (await serve('/')).text(),latest)
 fetcher.get=async()=>{throw new TypeError('connection down')}
 assert.equal(await (await serve('/play?v=5')).text(),shell)
 assert.equal(await (await serve('/v14')).text(),shell)
 assert.equal(await (await serve('/v15')).text(),shell)
 assert.equal(await (await serve('/v16')).text(),shell)
 assert.equal(await (await serve('/v17')).text(),shell)
 assert.equal(await (await serve('/v18')).text(),shell)
 assert.equal(await (await serve('/v19')).text(),shell)
 assert.equal(await (await serve('/v20')).text(),shell)
 assert.equal(await (await serve('/v21')).text(),shell)
 fetcher.get=async()=>html(shell.slice(0,-12))
 assert.equal(await (await serve('/play/')).text(),shell)
})
test('browser left waiting on the first byte still receives the cached game',async()=>{
 const {step,serve,fetcher}=harness()
 await step('install')
 let aborted=false
 fetcher.get=async(_req,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>{aborted=true;reject(Error())}))
 assert.equal(await (await serve('/?v=6')).text(),shell)
 assert.equal(aborted,true)
})
