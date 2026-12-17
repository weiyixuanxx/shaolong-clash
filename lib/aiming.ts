// Each part has a stable index, even when two parts share a target.
export function assignTarget(targets:string[],slot:number,id:string){
 const next=targets.slice()
 next[slot]=id
 const free=next.indexOf('')
 return {targets:next,slot:free<0?slot:free}
}

export type Zone={id:string,left:number,right:number,top:number,bottom:number}
export function hitTarget(x:number,y:number,zones:Zone[],slop:number):string|undefined{
 let result:string|undefined,nearest=slop
 for(const z of zones){
   const dx=Math.max(0,z.left-x,x-z.right),dy=Math.max(0,z.top-y,y-z.bottom)
   if(!dx&&!dy)return z.id
   const distance=Math.hypot(dx,dy)
   if(distance<=nearest){result=z.id;nearest=distance}
 }
 return result
}

export function partIcon(card:string,slot:number){
 switch(card){
   case 'combo':return slot===0?'gun':'knife'
   case 'duoCombo':return slot<2?'gun':'knife'
   case 'dual':return 'gun'
   case 'triple':return 'knife'
   case 'four':return 'blunt'
   case 'split':return 'shock'
   default:return card
 }
}
