import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync, readdirSync} from 'node:fs'
import {clipReceipt, retainClip} from '../lib/recording.ts'

const hooks=registerHooks({
  resolve:(name,ctx,next)=>next(['./engine','./room','./social'].includes(name)?name+'.ts':name,ctx)
})
const {handleRoom,RoomError,MAX_CLIP_LENGTH}=await import('../lib/room.ts')
const {practice}=await import('../lib/practice.ts')
hooks.deregister()

function storage(t) {
  const sql=new DatabaseSync(':memory:')
  t.after(()=>sql.close())
  const dir=new URL('../drizzle/',import.meta.url)
  for (const file of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()) {
    sql.exec(readFileSync(new URL(file,dir),'utf8'))
  }
  let reads=0, now=100000
  const db={
    prepare(query){
      const stmt=sql.prepare(query)
      return {bind:(...values)=>({
        async first(){
          if (String(values[0]).startsWith('clip:')) reads++
          return stmt.get(...values)??null
        },
        run(){return {meta:stmt.run(...values)}}
      })}
    },
    async batch(statements){
      sql.exec('BEGIN')
      try{
        const results=statements.map(stmt=>stmt.run())
        sql.exec('COMMIT')
        return results
      } catch(err) {
        sql.exec('ROLLBACK')
        throw err
      }
    }
  }
  return {send:action=>handleRoom(db,action,()=>now),tick:ms=>{now+=ms},sql,reads:()=>reads}
}

async function pair(t) {
  const env=storage(t)
  const {send}=env
  const {room:{code},token}=await send({op:'create'})
  const guest=await send({op:'join',code})
  return {...env,a:{code,token},b:{code,token:guest.token}}
}

const pcm=Buffer.alloc(128000,7).toString('base64')
const cue={op:'emote',kind:'nohuman',clip:pcm}
const clipCount=sql=>sql.prepare("SELECT COUNT(*) AS n FROM rooms WHERE code LIKE 'clip:%'").get().n

test('original PCM goes only to room peers, once per receiving tab, without expanding game snapshots',async t=>{
  const {sql,send,a,b,reads,tick}=await pair(t)
  const {room:own}=await send({...a,...cue})
  assert.equal(pcm.length,MAX_CLIP_LENGTH)
  assert.equal(own.sounds[0].clip,undefined)
  assert.equal(clipCount(sql),1)
  assert.ok(sql.prepare('SELECT length(state) n FROM rooms WHERE code=?').get(a.code).n<5000)
  await assert.rejects(send({op:'poll',code:'clip:'+a.code,token:a.token}),RoomError)
  await assert.rejects(send({op:'poll',code:a.code,token:'wrong'}),RoomError)
  assert.equal(reads(),0)
  const {room:first}=await send({...b,op:'poll'})
  assert.equal(first.sounds[0].clip,pcm)
  assert.equal(first.emotes[0].clip,undefined)
  assert.equal(reads(),1)
  const receipt=clipReceipt(first)
  const {room:later}=await send({...b,...receipt,op:'chat',text:'听到了'})
  assert.equal(later.sounds[0].clip,undefined)
  retainClip(later,first)
  assert.equal(later.sounds[0].clip,pcm)
  assert.deepEqual(clipReceipt(later),receipt)
  const poll=await send({...b,...receipt,op:'poll',version:later.version})
  assert.equal(poll.unchanged,true)
  assert.equal(reads(),1)
  const {room:another}=await send({op:'create'})
  assert.equal(another.sounds,undefined)
  tick(8000)
  const expired=await send({...b,...receipt,op:'poll',version:later.version})
  assert.deepEqual(expired.room.sounds,[])
  assert.equal(clipCount(sql),0)
  assert.deepEqual(clipReceipt(expired.room),{})
})

test('five-second delayed peers receive the recording once before its eight-second expiry',async t=>{
  const {sql,send,a,b,tick,reads}=await pair(t)
  const {room:before}=await send({...b,op:'poll'})
  const {now,room:own}=await send({...a,...cue})
  const row=sql.prepare('SELECT expires FROM rooms WHERE code=?').get('clip:'+a.code)
  assert.equal(row.expires,now+8000)
  tick(5000)
  await assert.rejects(send({op:'poll',code:a.code,token:'invalid'}),err=>err.status===401)
  assert.equal(reads(),0)
  const {room:delayed}=await send({...b,op:'poll',version:before.version})
  assert.equal(delayed.sounds[0].id,own.sounds[0].id)
  assert.equal(delayed.sounds[0].clip,pcm)
  const receipt=clipReceipt(delayed)
  tick(2999)
  const {room:again}=await send({...b,...receipt,op:'poll'})
  assert.deepEqual(again.emotes,[])
  assert.equal(again.sounds[0].id,receipt.heard)
  assert.equal(again.sounds[0].clip,undefined)
  tick(1)
  const {room:expired}=await send({...b,op:'poll'})
  assert.deepEqual(expired.sounds,[])
  assert.equal(reads(),1)
  assert.equal(clipCount(sql),0)
})

test('rapid replacement and stale compare-and-swap attempts retain exactly the newest recording',async t=>{
  const {sql,send,a,b}=await pair(t)
  const samples=[1,2,3].map(n=>Buffer.alloc(n*1000,n).toString('base64'))
  const replies=await Promise.all(samples.map(clip=>send({...a,...cue,clip})))
  const latestIndex=replies.map(r=>r.room.version).indexOf(Math.max(...replies.map(r=>r.room.version)))
  const {room:listener}=await send({...b,op:'poll'})
  assert.equal(listener.sounds.length,1)
  assert.equal(listener.sounds[0].clip,samples[latestIndex])
  assert.equal(clipCount(sql),1)
  const {room:builtIn}=await send({...a,op:'emote',kind:'bing'})
  assert.equal(clipCount(sql),0)
  assert.deepEqual(builtIn.sounds.map(s=>s.kind),['bing'])
})

test('only sound cues accept whole canonical PCM16 frames up to four seconds',async t=>{
  const {sql,send,a}=await pair(t)
  for (const malformed of [
    {op:'create'},{op:'chat',text:'1'},{kind:'down'},{kind:'toString'},{kind:['milky']},
    {clip:''},{clip:'AAC='},{clip:'AA=='},{clip:'data:audio/mp3;base64,AAAA'},
    {clip:1},{clip:'////'},{clip:null},{clip:pcm+'AAAA'},{clip:Buffer.alloc(128001).toString('base64')}
  ]) {
    await assert.rejects(send({...a,...cue,...malformed}),RoomError)
  }
  assert.equal(clipCount(sql),0)
})

test('local practice emits the sound cue but does not persist or upload the original recording',async t=>{
  const seen=[]
  t.mock.method(globalThis,'fetch',()=>{throw Error('offline')})
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:()=>null,setItem:(_,data)=>seen.push(data),removeItem:()=>{}
  }})
  t.after(()=>{delete globalThis.sessionStorage})
  const {token,room:{code}}=await (await practice({op:'create',practice:true})).json()
  const result=await (await practice({...cue,token,code})).json()
  assert.equal(result.room.sounds[0].kind,cue.kind)
  assert.equal(result.room.sounds[0].clip,undefined)
  assert.ok(seen.every(data=>!data.includes(pcm)))
})

test('closing the last seat removes its pending recording immediately',async t=>{
  const {send,sql}=storage(t)
  const {token,room:{code}}=await send({op:'create'})
  await send({code,token,...cue})
  assert.equal(clipCount(sql),1)
  await send({code,token,op:'leave'})
  assert.equal(clipCount(sql),0)
})
