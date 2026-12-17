import CardArt from './CardArt'

const ink='#111934', white='#fffdf4', yellow='#ffda38', orange='#ff872a'

function glint(x:number,y:number,size=1){
  return <path transform={`translate(${x} ${y}) scale(${size})`} d="M0-13 3-3 11 0 3 3 0 13-3 3-11 0-3-3Z" fill={white} strokeWidth="3.4"/>
}

function Blaster(){
  return <g transform="translate(100 0) scale(-1 1)">
    <g transform="rotate(-24 50 50)">
      <path fill="#ff5043" d="M20 45H44L34 78Q33 84 26 84H15Q7 84 10 76Z"/>
      <path fill="#a92252" stroke="none" d="M14 77 30 64 32 52 38 52 30 80 14 80Z"/>
      <path fill="none" stroke="#ffb169" strokeWidth="4.4" d="M20 70 23 60"/>
      <path fill={yellow} d="M31 47H57L54 57Q51 66 38 66H34L37 55Z"/>
      <path fill="#267ff2" d="M5 39Q5 23 21 23H53Q60 23 65 27L81 27V49L57 50 47 56H21Q5 56 5 39Z"/>
      <path fill="#5beaff" stroke="none" d="M9 41Q7 27 22 26H53L69 32 56 40 22 40Z"/>
      <path fill="#3347be" stroke="none" d="M10 44Q16 49 31 48L58 44 73 40V47H56L46 53H20Q13 52 10 44Z"/>
      <path fill="none" stroke={white} strokeWidth="4.3" d="M14 34Q17 29 26 30"/>
      <path fill={orange} d="M70 29 84 25Q92 24 92 32V44Q92 52 84 51L69 47Z"/>
      <rect x="61" y="20" width="16" height="36" rx="7" fill={yellow}/>
      <path fill="none" stroke="#fff7b5" strokeWidth="4" d="M67 34V27"/>
      <path fill={yellow} strokeWidth="3.5" d="M35 19H53L41 35H52L25 60 31 42H20Z"/>
      <path fill="#fff598" stroke="none" d="M36 21H44L25 39Z"/>
    </g>
    {glint(21,21,.95)}
    {glint(81,62,.7)}
  </g>
}

function Blade({id}:{id:string}){
  const blunt=id==='blunt', long=id==='long'
  return <>
    {blunt?<g>
      <path fill="#7a91b5" d="M25 53 60 18Q69 9 79 17L88 26Q97 36 88 45L53 78Z"/>
      <path fill="#cad8e6" stroke="none" d="M29 53 62 21Q70 13 78 21L81 24 40 65Z"/>
      <path stroke={white} strokeWidth="4" fill="none" d="M48 41 65 24"/>
      <path strokeWidth="4" fill="none" d="M69 61 66 51 75 52 76 47"/>
      <path strokeWidth="5" d="M13 28 21 32M28 13 31 22"/>
    </g>:long?<g>
      <path fill="#66ebd0" d="M25 60Q75 33 93 6 87 50 48 80Z"/>
      <path fill={white} stroke="none" d="M31 60Q67 40 86 20 72 45 38 67Z"/>
      <path fill="#2b88bb" stroke="none" d="M42 71Q71 48 84 30 72 54 48 76Z"/>
      {glint(43,23,.94)}{glint(82,69,.67)}
    </g>:<g>
      <path fill="#72d9ff" d="M24 51 56 20 93 7 81 44 49 76Z"/>
      <path fill={white} stroke="none" d="M29 51 58 23 86 13 39 61Z"/>
      <path fill="#487fdf" stroke="none" d="M43 65 86 16 78 42 49 71Z"/>
      <path d="M39 61 75 26" strokeWidth="3.6"/>
      {glint(27,20)}{glint(82,64,.72)}
    </g>}
    <g transform={long?'translate(1 14) scale(.84)':undefined}>
      <path fill="#e74354" d="M8 75 31 52 49 70 26 92Q20 97 13 90L8 85Q4 80 8 75Z"/>
      <path fill="#712f64" stroke="none" d="M10 81 37 62 44 70 24 90Q19 93 10 81Z"/>
      <path stroke={ink} d="M19 66 33 81M28 58 41 73"/>
      <path fill={blunt?'#b3c0cf':yellow} d="M18 51C10 43 21 32 29 40L61 72C69 80 58 91 50 83Z"/>
      <path fill={blunt?'#8593af':orange} stroke="none" d="M40 56 59 75Q62 82 54 81Z"/>
      <path stroke={white} strokeWidth="4" d="M23 44 33 54"/>
    </g>
  </>
}

export default function PieceArt({id}:{id:string}){
  if(id!=='gun'&&id!=='knife'&&id!=='long'&&id!=='blunt')return <CardArt id={id}/>
  return <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 100 100"
    stroke={ink} strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {id==='gun'?<Blaster/>:<Blade id={id}/>}
  </svg>
}
