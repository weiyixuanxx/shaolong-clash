// The build bundles the V21 room engine and supplies the allow-listed asset
// names and migration SQL. The runtime only needs Node.js 24 and dist/.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {gzipSync, brotliCompressSync, constants} from 'node:zlib'
import {readFileSync, mkdirSync} from 'node:fs'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {join, dirname, extname, resolve} from 'node:path'
import {handleRoom, RoomError, MAX_CLIP_LENGTH} from '@game/room'

const root=dirname(fileURLToPath(import.meta.url))
const maxBody=4096+MAX_CLIP_LENGTH
const common={
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()'
}
const mime={
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.png':'image/png', '.jpg':'image/jpeg', '.mp3':'audio/mpeg', '.ogg':'audio/ogg',
  '.ico':'image/x-icon', '.woff2':'font/woff2', '.webmanifest':'application/manifest+json'
}
function csp(html){
  const hashes=[]
  for(const match of html.replace(/\r\n?/g,'\n').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){
    if(match[1].trim())hashes.push("'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'")
  }
  return "default-src 'self'; connect-src 'self'; script-src 'self' "+hashes.join(' ')+
    "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; worker-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
}
// Read only the files in the build manifest, never a user-supplied path.
const files=new Map()
for(const name of ASSETS){
  const ext=extname(name).toLowerCase()
  if(!Object.hasOwn(mime,ext)||name.includes('..')||!/^[a-zA-Z0-9_/-][a-zA-Z0-9_./-]*$/.test(name))continue
  const body=readFileSync(join(root,'www',name))
  const variants={identity:body}
  if(body.length>=700 && ['.html','.js','.css','.svg'].includes(ext)){
    variants.gzip=gzipSync(body,{level:8})
    variants.br=brotliCompressSync(body,{params:{[constants.BROTLI_PARAM_QUALITY]:5}})
  }
  const headers={...common,'Content-Type':mime[ext],'Vary':'Accept-Encoding',
    'Cache-Control':['.html','.js','.css'].includes(ext)?'no-cache, must-revalidate':'public, max-age=3600'}
  if(ext==='.html')headers['Content-Security-Policy']=csp(body.toString('utf8'))
  files.set('/'+name,{variants,headers})
}
function negotiate(value,variants){
  const weights=new Map()
  for(const item of (value??'').toLowerCase().split(',')){
    const [enc,qualifier]=item.trim().split(/\s*;\s*q\s*=\s*/)
    weights.set(enc,qualifier===undefined?1:Number(qualifier))
  }
  const q=name=>weights.get(name)??weights.get('*')??0
  if(variants.br&&q('br')>0&&q('br')>=q('gzip'))return 'br'
  return variants.gzip&&q('gzip')>0?'gzip':'identity'
}

function openDb(file){
  // Match the small prepared-statement interface consumed by handleRoom.
  // File-backed WAL keeps room state between restarts. Only tests use :memory:.
  const sql=new DatabaseSync(file)
  const migrations=MIGRATIONS
  const statements=new Map()
  function transaction(fn){
    sql.exec('BEGIN IMMEDIATE')
    try{
      const result=fn()
      sql.exec('COMMIT')
      return result
    }catch(error){
      if(sql.isTransaction)sql.exec('ROLLBACK')
      throw error
    }
  }
  try{
    sql.exec('PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;')
    transaction(()=>{
      const version=sql.prepare('PRAGMA user_version').get().user_version
      if(version>migrations.length)throw Error('数据库版本比程序新，请检查游戏版本')
      for(let i=version;i<migrations.length;i++)sql.exec(migrations[i])
      if(version!==migrations.length)sql.exec('PRAGMA user_version='+migrations.length)
    })
  }catch(error){sql.close();throw error}
  return {
    prepare(query){
      if(!statements.has(query))statements.set(query,sql.prepare(query))
      const stmt=statements.get(query)
      return {bind:(...values)=>({
        first:()=>stmt.get(...values)??null,
        run:()=>({meta:stmt.run(...values)})
      })}
    },
    // No asynchronous work inside the transaction. An attachment and its
    // matching room revision must be written or rolled back as a pair.
    batch:batch=>transaction(()=>batch.map(statement=>statement.run())),
    close:()=>sql.close(),
    sweep:now=>sql.prepare('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires <= ? ORDER BY expires LIMIT 128)').run(now)
  }
}

function json(status,value){
  const body=Buffer.from(JSON.stringify(value))
  return {status,headers:{...common,'Cache-Control':'no-store, private',
    'Content-Type':'application/json; charset=utf-8','Content-Length':body.length},body}
}
const tooLarge=()=>json(413,{error:'请求过长'})
function methodError(allow){
  const result=json(405,{error:'不支持该方法'})
  result.headers.Allow=allow
  return result
}

export function makeGame(file=':memory:',clock=Date.now){
  const db=openDb(file)
  async function request(method,url,headers={},body=Buffer.alloc(0)){
    let path=url.split('?')[0]
    if(path==='/api/room'){
      if(method!=='POST')return methodError('POST')
      if(headers['sec-fetch-site']==='cross-site')return json(403,{error:'请使用游戏所在地址'})
      const origin=headers.origin,host=headers.host
      if(origin&&(!host||!['http://'+host,'https://'+host].includes(origin)))return json(403,{error:'请使用相同的游戏地址'})
      if(!/^application\/json(?:\s*;|$)/i.test(headers['content-type']||'')||
         (headers['content-encoding']&&headers['content-encoding']!=='identity'))return json(415,{error:'请发送 JSON 请求'})
      if(body.length>maxBody || Number(headers['content-length'])>maxBody)return tooLarge()
      let action
      try{action=JSON.parse(body.toString('utf8'))}
      catch{return body.length>4096?tooLarge():json(400,{error:'请求格式有误'})}
      if(body.length>4096&&(typeof action?.clip!=='string'||body.length-action.clip.length>4096))return tooLarge()
      try{return json(200,await handleRoom(db,action,clock))}
      catch(error){
        if(error instanceof RoomError)return json(error.status,{error:error.message})
        console.error('Room error',error?.code||error?.name)
        return json(503,{error:'牌桌连接中断，请稍后重试'})
      }
    }
    if(method!=='GET'&&method!=='HEAD')return methodError('GET, HEAD')
    if(path==='/healthz'){
      const response=json(200,{ok:true})
      if(method==='HEAD')response.body=null
      return response
    }
    if(path==='/'||/^\/v(?:[7-9]|1[0-9]|2[01])\/?$/.test(path))path='/index.html'
    if(path==='/play'||path==='/play/')path=files.has('/play.html')?'/play.html':'/index.html'
    const file=files.get(path)
    if(!file)return json(404,{error:'没有此文件'})
    const enc=negotiate(headers['accept-encoding'],file.variants)
    const value=file.variants[enc]
    const out={...file.headers,'Content-Length':value.length}
    if(enc!=='identity')out['Content-Encoding']=enc
    return {status:200,headers:out,body:method==='HEAD'?null:value}
  }
  return {request,close:db.close,sweep:()=>db.sweep(clock())}
}
export function serve(game){
  return async(req,res)=>{
    function send({status,headers,body}){
      if(res.headersSent||res.destroyed)return
      res.writeHead(status,headers)
      res.end(req.method==='HEAD'?null:body)
    }
    try{
      if(Number(req.headers['content-length'])>maxBody){
        req.resume()
        send(tooLarge())
        return
      }
      const chunks=[]
      let length=0
      for await(const chunk of req){
        length+=chunk.length
        if(length>maxBody){send(tooLarge());return}
        chunks.push(chunk)
      }
      send(await game.request(req.method,req.url,req.headers,Buffer.concat(chunks,length)))
    }catch{send(json(500,{error:'牌桌请求失败'}))}
  }
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const host=process.env.HOST||'127.0.0.1', port=Number(process.env.PORT||3000)
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT 必须为 1 到 65535 之间的整数')
  const data=resolve(process.env.DATA_DIR||join(root,'..','data'))
  mkdirSync(data,{recursive:true,mode:0o700})
  const game=makeGame(join(data,'game.sqlite'))
  const server=createServer({headersTimeout:10000,requestTimeout:15000,keepAliveTimeout:5000},serve(game))
  const timer=setInterval(()=>{try{game.sweep()}catch(error){console.error('Cleanup error',error?.code||error?.name)}},30000)
  timer.unref()
  server.once('error',error=>{
    clearInterval(timer)
    console.error('网页服务启动失败',error.code||error.name)
    game.close()
    process.exitCode=1
  })
  server.listen(port,host,()=>{
    const address=host.includes(':')?'['+host+']':host
    console.log('少龙工程队传奇已启动  http://'+address+':'+port)
  })
  let stopping=false
  function shutdown(){
    if(stopping)return
    stopping=true
    clearInterval(timer)
    server.close(()=>game.close())
    server.closeIdleConnections()
  }
  process.once('SIGTERM',shutdown)
  process.once('SIGINT',shutdown)
}
