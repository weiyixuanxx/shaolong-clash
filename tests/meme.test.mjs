import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {encodeRecording,decodeRecording,CLIP_SAMPLES,originals} from '../lib/meme.ts'
import {cues} from '../lib/social.ts'
test('soundboard distinguishes audio tracks from source video links',()=>{
  assert.deepEqual(Object.keys(originals),Object.keys(cues))
  for(const entry of Object.values(originals)){
    assert.ok(entry.source.startsWith('https://'))
    if(entry.file){
      assert.match(entry.file,/^\/voices\/[a-z]+\.mp3$/)
      const bytes=readFileSync(new URL('../public'+entry.file,import.meta.url))
      assert.ok(bytes.length>10000 && bytes.length<26000)
      assert.equal(bytes.toString('ascii',0,3),'ID3')
    }
  }
  assert.ok(originals.bing.file&&originals.milky.file)
  assert.equal(originals.nohuman.file,undefined)
})
test('a voice clip retains the recording at PCM16 precision, capped at 4 seconds',()=>{
 const values=Float32Array.from([-1,-.257,0,.1234,.9,1])
 const sample=decodeRecording(encodeRecording(values))
 assert.equal(sample.length,values.length)
 values.forEach((v,i)=>assert.ok(Math.abs(sample[i]-v)<=1/32768))
 const audio=new Float32Array(CLIP_SAMPLES+200)
 audio[0]=.25
 assert.equal(decodeRecording(encodeRecording(audio)).length,CLIP_SAMPLES)
 assert.throws(()=>encodeRecording(new Float32Array(300)))
 assert.throws(()=>decodeRecording('AA=='))
 assert.throws(()=>decodeRecording(''))
})

test('egg playback ignores local echoes and stale events while retaining rapid repeats',async()=>{
  const {incomingEggs}=await import('../lib/social.ts')
  const events=['first','second','third','own','expired'].map((id,i)=>({id,player:i===3?'me':'peer',target:'you',at:i===4?1000:4800}))
  const fresh=incomingEggs(events,new Set(['first']),'me',5000)
  assert.deepEqual(fresh.map(e=>e.id),['second','third'])
  assert.deepEqual(incomingEggs(events,new Set(events.map(e=>e.id)),'me',5001),[])
})

test('one click starts a continuous egg stream and changing or stopping it leaves no old timer',async t=>{
  const {startEggStream}=await import('../lib/social.ts')
  t.mock.timers.enable({apis:['setInterval']})
  const hits=[]
  const stopA=startEggStream(()=>hits.push('a'))
  assert.deepEqual(hits,['a'])
  t.mock.timers.tick(750)
  assert.deepEqual(hits,['a','a','a','a'])
  stopA()
  const stopB=startEggStream(()=>hits.push('b'))
  t.mock.timers.tick(500)
  stopB()
  t.mock.timers.tick(5000)
  assert.deepEqual(hits,['a','a','a','a','b','b','b'])
})

test('simultaneous polling preserves egg spacing for each player separately',async()=>{
  const {staggerEggs}=await import('../lib/social.ts')
  const events=[{player:'a',at:5000},{player:'b',at:5100},{player:'a',at:5250},{player:'b',at:5350},{player:'a',at:6100}]
  assert.deepEqual(staggerEggs(events).map(e=>e.delay),[0,0,250,250,400])
  assert.equal(events[0].delay,undefined)
})
