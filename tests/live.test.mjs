// Build first. Exercise the shipped HTTP handler and an isolated SQLite file
// without contacting a deployed server or relying on a wall-clock countdown.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeGame,serve} from '../dist/server.mjs'

test('V21 server exposes only game pages, assets, health and the room endpoint',async t=>{
  const game=makeGame()
  t.after(()=>game.close())
  for(const path of ['/','/v21','/v21/','/play?build=test','/play.html']){
    const res=await game.request('GET',path)
    assert.equal(res.status,200,path)
    assert.match(res.headers['Content-Type'],/^text\/html/)
    const html=res.body.toString()
    assert.ok(html.includes('少龙工程队传奇')&&html.includes('id="sl-game"')&&html.trim().endsWith('</html>'),path)
    assert.ok(html.includes('window.gameLite='+path.startsWith('/play')),path)
    assert.ok(html.includes('/api/room'),path)
  }
  const page=await game.request('HEAD','/',{'accept-encoding':'gzip, br'})
  assert.equal(page.headers['Content-Encoding'],'br')
  assert.equal(page.body,null)
  assert.equal((await game.request('GET','/sl-cache.js')).status,200)
  for(const path of ['/data/game.sqlite','/server.mjs','/.env','/../package.json']){
    assert.equal((await game.request('GET',path)).status,404)
  }
  const api=(headers,body='{}')=>game.request('POST','/api/room',headers,Buffer.from(body))
  const json={'content-type':'application/json'}
  assert.equal((await game.request('GET','/api/room')).status,405)
  assert.equal((await api({})).status,415)
  assert.equal((await api({...json,host:'localhost',origin:'https://example.invalid'})).status,403)
  assert.equal((await api(json,'{')).status,400)
  assert.equal((await api(json,JSON.stringify({op:'create',name:'a'.repeat(4500)}))).status,413)
})

test('two seats play through an HTTP server restart, including chat, voice and a V21 clip kill',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'shaolong-live-'))
  const path=join(dir,'game.sqlite')
  let now=Date.now(),game,server,origin
  async function start(){
    game=makeGame(path,()=>now)
    server=createServer(serve(game))
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    origin='http://127.0.0.1:'+server.address().port
    const res=await fetch(origin+'/healthz')
    assert.deepEqual(await res.json(),{ok:true})
  }
  async function stop(){
    if(server?.listening)await new Promise(resolve=>server.close(resolve))
    game?.close()
    game=undefined
  }
  t.after(async()=>{try{await stop()}finally{await rm(dir,{recursive:true,force:true})}})
  async function post(action,status=200){
    const res=await fetch(origin+'/api/room',{
      method:'POST',headers:{origin,'Content-Type':'application/json'},
      body:JSON.stringify(action),redirect:'error',signal:AbortSignal.timeout(3000)
    })
    assert.equal(res.status,status,action.op)
    assert.match(res.headers.get('cache-control'),/no-store/)
    return res.json()
  }
  const seat=({token,room})=>({
    id:room.me,
    act:(op,data={},status)=>post({code:room.code,token,op,...data},status),
    poll:async()=> (await post({op:'poll',code:room.code,token})).room
  })
  const play=(p,round,card)=>p.act('play',{game:1,round,move:{card}})
  const aim=(p,targets,seq,confirm)=>p.act('target',{game:1,round:2,targets,seq,confirm})
  await start()
  const host=await post({op:'create',name:'甲',avatar:0,seconds:0,targetSeconds:0})
  const code=host.room.code
  assert.match(code,/^\d{6}$/)
  const guest=await post({op:'join',code,name:'乙',avatar:1})
  const a=seat(host),b=seat(guest)
  assert.ok(host.token&&guest.token&&host.token!==guest.token)
  assert.ok(!JSON.stringify(guest).includes(host.token))
  await post({op:'poll',code,token:'invalid'},401)
  await b.act('start',{},403)
  const opening=(await a.act('start',{games:1})).room
  assert.deepEqual([opening.phase,opening.round,opening.until],['pick',1,0])
  await Promise.all([a.act('chat',{text:'可以开始了'}),b.act('emote',{kind:'egg',target:a.id})])
  assert.ok((await b.poll()).chats.some(m=>m.player===a.id&&m.text==='可以开始了'))
  assert.ok((await a.poll()).eggs.some(e=>e.player===b.id&&e.target===a.id))

  // A four-second PCM voice clip should be served once per acknowledgement.
  const clip=Buffer.alloc(128000,5).toString('base64')
  await a.act('emote',{kind:'nohuman',clip})
  const audio=(await b.poll()).sounds.find(e=>e.kind==='nohuman')
  assert.ok(audio&&audio.clip===clip)
  assert.ok(!(await b.act('poll',{heard:audio.id})).room.sounds.some(e=>e.clip))

  await play(a,1,'charge')
  assert.ok(!(await b.poll()).publicMoves)
  await play(b,1,'charge')
  const reveal=await a.poll()
  assert.equal(reveal.phase,'reveal')
  now=reveal.until+1
  assert.equal((await a.poll()).round,2)
  await Promise.all([play(a,2,'clip'),play(b,2,'loan')])
  await aim(a,[b.id],1,true)
  await stop()
  await start()
  const [restored,peer]=await Promise.all([a.poll(),b.poll()])
  assert.deepEqual([restored.phase,restored.until,restored.ready],['target',0,[a.id]])
  assert.equal(peer.publicMoves[a.id].card,'clip')
  assert.equal(peer.publicMoves[a.id].targets?.[0]??peer.publicMoves[a.id].target,b.id)
  await aim(b,[],1,true)
  const result=await a.poll()
  assert.equal(result.phase,'reveal')
  now=result.until+1
  for(const state of await Promise.all([a.poll(),b.poll()])){
    assert.equal(state.phase,'over')
    assert.deepEqual(state.winners,[a.id])
    assert.deepEqual(state.mvps,[a.id])
    assert.deepEqual([state.scores[a.id].points,state.scores[b.id].points],[3,0])
    assert.equal(state.players.find(p=>p.id===b.id).hp,0)
    // One point from charging, one from the clip and one for the sole kill.
    assert.equal(state.players.find(p=>p.id===a.id).energy,3)
  }
})
