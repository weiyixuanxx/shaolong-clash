import {build} from 'esbuild'
import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises'
import {resolve,relative} from 'node:path'
import {makeShell} from './make-shell.mjs'

// Only publish web assets, never source files or a local room database.
await rm('dist',{recursive:true,force:true})
await mkdir('dist/www',{recursive:true})
const assets=[]
for(const entry of await readdir('public',{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue
  const name = relative('public',resolve(entry.parentPath,entry.name)).replaceAll('\\','/')
  if(!/^[a-zA-Z0-9_/-]+\.(webp|svg|mp3|png|jpg|ogg|ico|woff2)$/.test(name)&&name!=='sl-cache.js')continue
  await cp('public/'+name,'dist/www/'+name)
  assets.push(name)
}
await makeShell()
assets.push('index.html','play.html')
const sql=(await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort()
if(!sql.length)throw Error('找不到建表 SQL')
const migrations=await Promise.all(sql.map(f=>readFile('drizzle/'+f,'utf8')))
await build({
  entryPoints:['server.mjs'],bundle:true,format:'esm',target:'node24',platform:'node',charset:'utf8',
  alias:{'@game/room':resolve('lib/room.ts')},outfile:'dist/server.mjs',
  define:{ASSETS:JSON.stringify(assets.sort()),MIGRATIONS:JSON.stringify(migrations)}
})
const licenses=await Promise.all(['react','react-dom','scheduler','lucide-react'].map(async dep=>
  dep+'\n'+await readFile('node_modules/'+dep+'/LICENSE','utf8')))
await writeFile('dist/THIRD_PARTY.txt',licenses.join('\n\n'))
console.log('已构建标准版、轻量版和联机服务。运行 npm start 启动。')
