"use client"
import {useEffect, useState, type ImgHTMLAttributes} from 'react'

declare global {
 interface Window {
  gameThumbnails?: Record<string,string>
  gameLite?: boolean
 }
}

// The first frame can draw even if subsequent asset requests time out.
export function GameImage({src,...rest}: ImgHTMLAttributes<HTMLImageElement> & {src:string}){
 const preview = typeof window !== 'undefined' && window.gameThumbnails?.[src]
 const [loaded, setLoaded] = useState('')
 useEffect(()=>{
  if(!preview||window.gameLite)return
  const img=new Image()
  img.fetchPriority='low'
  img.onload=()=>setLoaded(src)
  img.src=src
  return ()=>{img.onload=null}
 },[src,preview])
 return <img {...rest} src={loaded===src ? src : preview || src}/>
}

export function upgradeBackdrop(name:'table'|'sky'|'tall'){
 if(!window.gameThumbnails||window.gameLite)return
 const img=new Image()
 img.fetchPriority='low'
 img.onload=()=>document.documentElement.style.setProperty('--art-'+name,'url("/'+name+'.webp")')
 img.src='/'+name+'.webp'
}
