// Only the public self-contained game page may be cached. Never handle API requests.
// Activating a new cache is atomic: keep the last good copy if installation fails.
const prefix = 'sl-web-'
const build = new URL(self.location.href).searchParams.get('build')
const cacheName = prefix + build
const pageURL = '/play?build=' + build
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const resp=await fetch(pageURL, {credentials:'omit', cache:'no-store', redirect:'error'})
    if(!resp.ok || !resp.headers.get('Content-Type')?.includes('text/html'))throw Error('Incomplete shell')
    const body=await resp.clone().text()
    if(!body.includes('name="sl-version" content="'+build+'"') ||
       !body.includes('window.gameLite=true') || !body.trimEnd().endsWith('</html>'))throw Error('Invalid shell')
    const cache=await caches.open(cacheName)
    await cache.put(pageURL,resp)
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const stale=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName)
    await Promise.all(stale.map(k=>caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||req.mode!=='navigate')return
  const url=new URL(req.url)
  if(url.origin!==self.location.origin||!['/','/v7','/v7/','/v8','/v8/','/v9','/v9/','/v10','/v10/','/v11','/v11/','/v12','/v12/','/v13','/v13/','/v14','/v14/','/v15','/v15/','/v16','/v16/','/v17','/v17/','/v18','/v18/','/v19','/v19/','/v20','/v20/','/v21','/v21/','/play','/play/','/play.html'].includes(url.pathname))return
  event.respondWith((async()=>{
    const local=await caches.match(pageURL,{cacheName}).catch(()=>null)
    if(!local)return fetch(req)
    // A fetch can hang before the first byte or half way through the HTML.
    // Wait for the complete document, with a short upper bound on repeat visits.
    const controller=new AbortController()
    let timer
    const network=(async()=>{
      const page=await fetch(req,{signal:controller.signal})
      if(!page.ok||!page.headers.get('Content-Type')?.includes('text/html'))return local
      const text=await page.clone().text()
      return text.includes('id="sl-game"') && text.includes('name="sl-version"') && text.trimEnd().endsWith('</html>') ? page : local
    })().catch(()=>local)
    const timeout=new Promise(resolve=>{
      timer=setTimeout(()=>{resolve(local);controller.abort()},1200)
    })
    try{return await Promise.race([network,timeout])}finally{clearTimeout(timer)}
  })())
})
