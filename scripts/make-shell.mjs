import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {build,transform} from 'esbuild'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import sharp from 'sharp'

const artwork = {
 logo:[280,460],table:[270,590],mvp:[150,255],
 ...Object.fromEntries(Array.from({length:6},(_,i)=>['p'+i,[64,106]]))
}
async function html(css,js,lite,version,voices) {
 const thumbs={},vars=[]
 await Promise.all(Object.entries(artwork).map(async ([key,widths])=>{
  const data=await sharp('public/'+key+'.webp').resize(widths[Number(lite)]).webp({
   quality: (key==='logo'||/^p/.test(key))?(lite?75:54):(lite?57:39),alphaQuality:70
  }).toBuffer()
  const url='data:image/webp;base64,'+data.toString('base64')
  if(['sky','tall','table'].includes(key))vars.push('--art-'+key+':url('+url+')')
  else thumbs['/'+key+'.webp']=url
 }))
 const icon=(await readFile('public/favicon.svg')).toString('base64')
 // Keep all text, actions, styles, and first-frame art in the document.
 // A partially transferred response can show a recovery link before JS arrives.
 const page=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="sl-version" content="${version}">
<meta name="robots" content="noindex,nofollow">
<title>赌博：少龙工程队传奇${lite?' · 轻量版':''}</title>
<link rel="icon" href="data:image/svg+xml;base64,${icon}">
<style>
html,body{margin:0;background:#111b33;color:#fff;font-family:system-ui,"Microsoft YaHei",sans-serif}
#start-game{height:100vh;height:100dvh;display:grid;place-content:center;justify-items:center;gap:14px;background:radial-gradient(ellipse at center,#244b78,#111b33 80%)}
#start-game b{font-size:clamp(23px,5vw,40px);color:#ffda41;letter-spacing:.03em;text-shadow:0 4px #070e28}
#start-game span{font-size:16px;color:#fff4cd}
#start-game i{height:6px;border-radius:6px;width:150px;background:linear-gradient(95deg,#264569,#ffc33c,#ffec8e,#264569);background-size:200% 100%;animation:slide-game 1.1s infinite linear}
@keyframes slide-game{to{background-position:-200% 0}}
#start-game a{margin-top:10px;color:#ffdf73;animation:show-retry 0s 5s both}
@keyframes show-retry{from{visibility:hidden}to{visibility:visible}}
</style></head><body><div id="sl-game"><div id="start-game"><b>少龙工程队传奇</b><i></i><span>正在准备牌桌…</span>
<a href="${lite?'/':'/play.html'}" id="sl-retry">${lite?'打开原版':'打开轻量版'}</a>
<noscript>请在浏览器中启用 JavaScript 后刷新。</noscript></div></div>
<script>document.getElementById('sl-retry').hash=location.hash</script>
<style>${css}:root{${vars.sort().join(';')}}</style>
<script>window.gameLite=${lite};window.tableVoices=${JSON.stringify(voices)};window.gameThumbnails=${JSON.stringify(Object.fromEntries(Object.entries(thumbs).sort()))};
${js.replace(/<\/script/gi,'<\\/script')}</script>
<script>
if('serviceWorker' in navigator && location.protocol==='https:'){
 navigator.serviceWorker.register('/sl-cache.js?build=${version}',{updateViaCache:'none'}).catch(()=>{})
}
</script></body></html>`
 console.log('Game entry',lite?'lite':'full','gzip',gzipSync(page).length,'bytes')
 return page
}

export async function makeShell() {
 const {outputFiles}=await build({
  stdin:{contents:`import {createRoot} from "react-dom/client"; import Game from "./app/page"; createRoot(document.getElementById("sl-game")).render(<Game />)`,
    loader:'tsx', resolveDir:process.cwd()},
  platform:'browser',format:'iife',jsx:'automatic',bundle:true,write:false,minify:true,charset:'utf8',
  target:['es2020'],define:{'process.env.NODE_ENV':'"production"'}
 })
 const raw=(await Promise.all(['globals','battle','series','duel','target','home','tutorial','modes','hero','social','atlas','vitals','entities','drone'].map(f=>readFile('app/'+f+'.css','utf8')))).join('\n')
 const {code}=await transform(raw.replace(/url\(\/(sky|table|tall)\.webp\)/g,'var(--art-$1)'),{loader:'css',minify:true,charset:'utf8'})
 await mkdir('dist/www',{recursive:true})
 const stamp=createHash('sha256').update(code).update(outputFiles[0].contents).update(await readFile('scripts/make-shell.mjs')).update(await readFile('public/sl-cache.js'))
 for(const key of Object.keys(artwork))stamp.update(await readFile('public/'+key+'.webp'))
 const voices={}
 for(const name of ['bing','milky']){
  const mp3=await readFile('public/voices/'+name+'.mp3')
  stamp.update(mp3)
  voices[name]=mp3.toString('base64')
 }
 const version=stamp.digest('hex').slice(0,16)
 for(const lite of [false,true]){
  const doc=await html(code,outputFiles[0].text,lite,version,voices)
  await writeFile('dist/www/'+(lite?'play':'index')+'.html',doc)
 }
}
