import {handleRoom, RoomError, type RoomAction} from './room'

const key='sl-practice-table-v1'
const prefix='practice:'
type Row={code:string,version:number,state:string,expires:number}
let row: Row|null|undefined

function restore(){
 if(row!==undefined)return
 row=null
 try{
  const saved=JSON.parse(sessionStorage.getItem(key)||'null')
  if(saved && saved.expires>Date.now() && JSON.parse(saved.state).practice===true)row=saved
 }catch{/* Session storage may be disabled. The live table still works in memory. */}
}

function store(next:Row|null){
 row=next
 try{
  if(next)sessionStorage.setItem(key,JSON.stringify(next))
  else sessionStorage.removeItem(key)
 }catch{
  try{sessionStorage.removeItem(key)}catch{}
 }
}

// Only the single-row operations used by handleRoom. Version checks protect
// against a poll and a move reaching the same turn concurrently.
const table={
 prepare(sql:string){
  return {bind:(...args:unknown[])=>({
   async first(){
    const [code,now]=args as [string,number]
    return row && row.code===code && row.expires>now ? row : null
   },
   async run(){
    let changes=0
    if(sql.startsWith('INSERT OR IGNORE INTO rooms')){
     const [code,version,state,expires]=args as [string,number,string,number]
     store({code,version,state,expires})
     changes=1
    }else if(sql.startsWith('UPDATE rooms SET')){
     const [version,state,expires,code,previous]=args as [number,string,number,string,number]
     if(row && row.code===code && row.version===previous){
      store({code,version,state,expires})
      changes=1
     }
    }else if(sql.startsWith('DELETE FROM rooms WHERE code =')){
     if(row && row.code===args[0] && row.version===args[1]){
      store(null)
      changes=1
     }
    }else if(!sql.startsWith('DELETE FROM rooms WHERE code IN')){
     throw new Error('Unexpected local room operation')
    }
    return {meta:{changes}}
   }
  })}
 }
} as unknown as Parameters<typeof handleRoom>[0]

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
 status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
})

export async function practice(action:RoomAction):Promise<Response>{
 restore()
 try{
  if(action.op==='create'){
   if(!action.practice)throw new RoomError('这里仅支持单人练习',403)
  }else if(!action.token?.startsWith(prefix)){
   throw new RoomError('请重新开始单人练习',401)
  }
  const result=await handleRoom(table,{...action,token:action.token?.slice(prefix.length)})
  if(result.token)result.token=prefix+result.token
  return json(result)
 }catch(error){
  if(error instanceof RoomError)return json({error:error.message,now:Date.now()},error.status)
  store(null)
  return json({error:'练习存档失效，请重新开始',now:Date.now()},404)
 }
}
