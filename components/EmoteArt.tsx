import { memo } from "react";

const ink = "#111632", white = "#fffdf2", lemon = "#fff49a";

// Use a single coordinate system for both the reaction picker and the table.
const motion = `
@media(prefers-reduced-motion:no-preference) {
  .sl-glove {transform-origin:48px 64px;animation:sl-thump 1.48s ease-out infinite}
  .sl-ray {transform-origin:50px 24px;animation:sl-flash 1.48s ease-out infinite}
  .sl-laugh {transform-origin:50px 72px;animation:sl-chuckle 1.32s ease-in-out infinite}
  .sl-cry {transform-origin:50px 48px;animation:sl-sob 1.8s ease-in-out infinite}
  .sl-angry {transform-origin:50px 50px;animation:sl-fume 1.66s linear infinite}
  .sl-shock {transform-origin:50px 55px;animation:sl-gasp 1.9s ease-out infinite}
  @keyframes sl-thump {0%,58%,100%{transform:none}17%{transform:translateY(4px) rotate(7deg)}30%{transform:translateY(-2px) rotate(-4deg)}43%{transform:translateY(1px) rotate(2deg)}}
  @keyframes sl-flash {0%,17%,60%,100%{opacity:0;transform:scale(.6)}30%,42%{opacity:1;transform:scale(1)}}
  @keyframes sl-chuckle {0%,50%,100%{transform:rotate(-5deg)}12%,36%{transform:translateY(-3px) rotate(4deg)}24%,65%{transform:scale(1.01,.95) rotate(-3deg)}}
  @keyframes sl-sob {0%,65%,100%{transform:none}18%,38%{transform:translateY(-2px) scale(.97,1.02)}28%,48%{transform:translateY(2px) scale(1.02,.96)}}
  @keyframes sl-fume {0%,30%,100%{transform:none}5%,15%,25%{transform:rotate(3deg)}10%,20%{transform:rotate(-3deg)}}
  @keyframes sl-gasp {0%,55%,100%{transform:none}8%{transform:scale(.94,.91)}17%{transform:translateY(-1px) scale(1.02,1.04)}28%{transform:scale(.99)}}
}
`;

function Glove({down}:{down:boolean}) {
  return <g transform={down ? "translate(0 100) scale(1 -1)" : undefined}>
    <g className="sl-ray" strokeWidth="3" fill={down ? "#ff6644" : "#ffda24"}>
      <path d="M32 27 16 17 22 10Z M71 26 81 10 88 18Z M75 34 93 28 94 35Z"/>
    </g>
    <g className="sl-glove">
      <path fill="#ffb82d" d="M19 47Q31 45 39 30C42 24 43 20 43 13C43 4 56 5 60 12C65 19 63 29 60 37L80 36Q93 36 92 47L85 74Q82 87 70 87H45L21 82Z"/>
      <path stroke="none" fill="#ffdc42" d="M21 50C42 44 46 21 46 13Q48 7 54 12C61 18 57 32 54 40L65 40L61 59Q49 78 22 67Z"/>
      <path stroke="none" fill="#ff8430" d="M28 73Q47 83 64 63L83 71Q81 84 70 84H44L27 80Z"/>
      <path stroke={lemon} strokeWidth="5" d="M34 47Q49 33 50 16"/>
      <path strokeWidth="4" d="M57 38 50 47Q57 53 53 62"/>
      <path fill="#ffcf35" strokeWidth="4" d="M67 37 84 36C95 36 96 49 86 51C94 54 92 63 83 64C90 68 86 76 80 76C83 82 77 87 70 87L64 86C55 85 54 78 60 74C52 71 53 65 60 61C53 59 55 51 62 49Q53 43 67 37Z"/>
      <path strokeWidth="3.8" d="M62 49 86 51M60 61 83 64M60 74 80 76"/>
      <path stroke="#fff69d" strokeWidth="3.8" d="M66 43 82 42M64 55 74 56M64 67 70 68"/>
      <path fill={down ? "#f63b42" : "#2388f8"} d="M9 43Q7 43 7 48V82Q7 88 12 88H24Q28 88 28 83V49Q28 43 23 43Z"/>
      <path stroke="none" fill={down ? "#ff8871" : "#8bdaff"} d="M10 47H23L10 72Z"/>
      <circle strokeWidth="2.5" cx="17.5" cy="77" r="4.5" fill={white}/>
    </g>
  </g>
}

function Head({hot=false}:{hot?:boolean}) {
  return <>
    <circle fill={hot ? "#e82532" : "#ff8b1d"} cx="50" cy="51" r="42"/>
    <g stroke="none">
      <ellipse cx="49" cy="47" rx="39" ry="36" fill={hot ? "#ff5237" : "#ffd527"}/>
      <ellipse cx="46" cy="39" rx="32" ry="26" fill={hot ? "#ff7444" : "#ffe54b"}/>
      <path fill={hot ? "#ffb36b" : lemon} d="M17 42C18 27 35 13 52 15Q59 17 52 21Q32 22 22 41Q18 48 17 42Z"/>
      <ellipse cx="31" cy="24" rx="7" ry="3" transform="rotate(-36 31 24)" fill={white}/>
      <ellipse cx="48" cy="17" rx="4.5" ry="2" fill={white}/>
    </g>
  </>;
}

function Giggle() {
  return <g className="sl-laugh">
    <Head/>
    <path strokeWidth="6" d="M20 44Q29 27 40 42M60 42Q71 27 80 44"/>
    <path fill="#541834" d="M21 52Q50 58 79 52C76 92 25 92 21 52Z"/>
    <path stroke="none" fill={white} d="M24 55Q50 60 76 55L73 61Q50 67 27 61Z"/>
    <path stroke="none" fill="#ff5060" d="M34 73Q44 65 50 70Q59 66 66 73Q50 85 34 73Z"/>
    {[false,true].map(right=><g key={String(right)} transform={right ? "translate(100 0) scale(-1 1)" : undefined}>
      <path fill="#299cf6" strokeWidth="3.5" d="M23 46C7 46 -1 57 7 65C17 73 23 59 23 46Z"/>
      <path fill="#81efff" stroke="none" d="M20 49C12 50 4 56 9 61Q15 66 20 49Z"/>
      <path stroke={white} strokeWidth="3" d="M9 57 13 53"/>
    </g>)}
  </g>
}

function Sob() {
  return <g className="sl-cry">
    <Head/>
    <path d="M16 37Q28 36 35 27M65 27Q72 36 84 37" strokeWidth="4.5"/>
    {[false,true].map(right=><g key={String(right)} transform={right ? "translate(100 0) scale(-1 1)" : undefined}>
      <path fill="#249bff" strokeWidth="3.8" d="M20 49Q29 45 36 48C35 62 37 80 32 88Q23 97 15 86Q23 71 20 49Z"/>
      <path fill="#7aeaff" stroke="none" d="M22 50H31Q32 74 27 86Q23 91 18 86Q25 73 22 50Z"/>
      <path stroke={white} strokeWidth="3.5" d="M27 53V64M26 72 25 77"/>
      <path strokeWidth="6" d="M17 50Q27 46 39 49"/>
    </g>)}
    <path fill="#5b1e31" strokeWidth="4.5" d="M39 74C39 52 61 52 61 74Q60 81 50 80Q40 81 39 74Z"/>
    <path stroke="none" fill="#ff6771" d="M42 74Q50 68 58 74Q56 79 50 78Q44 79 42 74Z"/>
  </g>
}

function Furious() {
  return <g className="sl-angry">
    <Head hot/>
    <path strokeWidth="3.8" fill={white} d="M17 37 44 49C46 68 14 65 17 37ZM83 37 56 49C54 68 86 65 83 37Z"/>
    <path strokeWidth="7" d="M16 35 44 48M84 35 56 48"/>
    <path fill={ink} stroke="none" d="M30 43 41 49Q41 58 35 58Q28 58 30 43ZM70 43 59 49Q59 58 65 58Q72 58 70 43Z"/>
    <path fill={white} d="M29 77Q50 53 71 77Q50 72 29 77Z"/>
    <path strokeWidth="3.6" fill="#ffec78" d="M72 5Q75 15 64 15L65 22Q76 20 75 32L82 31Q80 20 93 20L92 13Q80 17 79 5Z"/>
  </g>
}

function Startled() {
  return <g className="sl-shock">
    <Head/>
    <path strokeWidth="4" d="M17 30Q22 21 34 21M66 21Q78 21 83 30"/>
    {[31,69].map(x=><g key={x}>
      <ellipse cx={x} cy="46" rx="15.5" ry="17.5" strokeWidth="4" fill={white}/>
      <circle cx={x} cy="46" r="5.5" stroke="none" fill={ink}/>
      <circle cx={x-1.7} cy="44.4" r="1.7" stroke="none" fill={white}/>
    </g>)}
    <ellipse cx="50" cy="72" rx="10" ry="13" fill="#57213a" strokeWidth="4"/>
    <path stroke="none" fill="#ff6979" d="M44 78Q50 71 56 78Q51 87 44 78Z"/>
    <path strokeWidth="3" fill="#fff790" d="M84 25 86 7 95 11Z M89 31 97 25 98 32Z"/>
  </g>
}

function Bean({kind}:{kind:string}) {
  const smile=<path d="M31 64Q51 84 69 61" strokeWidth="6"/>;
  return <g className={kind==="sweat"?"sl-cry":kind==="cool"?"sl-glove":"sl-laugh"}>
    <Head/>
    {kind==="sweat"?<>
      <path d="M23 44h15M50 44h14M30 63Q43 72 59 62" strokeWidth="6"/>
      <path d="M78 12Q49 48 79 52Q105 50 78 12Z" fill="#42cffe" strokeWidth="4"/>
      <path d="M77 27L73 37" stroke={white} strokeWidth="4"/>
    </>:kind==="cool"?<>
      <path d="M11 37H89L82 54Q62 69 54 44H46Q38 69 18 54Z" fill="#1b254c"/>
      <path d="M23 43H32M62 43H71" stroke="#71e4ff" strokeWidth="4"/>{smile}
    </>:kind==="heart"?<>
      {[19,54].map(x=><path key={x} transform={'translate('+x+' 31)'} fill="#ff4064" strokeWidth="3" d="M14 4C1 -8 -10 11 14 25C40 10 25 -8 14 4Z"/>)}{smile}
    </>:kind==="wink"?<>
      <ellipse cx="33" cy="44" rx="4" ry="8" fill={ink}/><path d="M73 35L59 44L72 48M25 58Q50 70 75 56"/>
      <path d="M40 64Q45 96 61 73L62 63Z" fill="#ff5477" strokeWidth="4"/>
    </>:kind==="dizzy"?<>
      <path d="M25 36L40 51M40 36L25 51M60 36L75 51M75 36L60 51M31 69L41 63L51 69L61 63L69 69" strokeWidth="6"/>
    </>:<>
      <path d="M24 42H39M61 42H76M26 64H74M36 59V69M50 59V69M64 59V69" strokeWidth="6"/>
    </>}
  </g>
}

function EmoteArt({kind}:{kind:string}) {
  return <svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke={ink}
    strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <style>{motion}</style>
    {kind==="down" || kind==="up" ? <Glove down={kind==="down"}/> :
      kind==="laugh" ? <Giggle/> : kind==="cry" ? <Sob/> :
      kind==="angry" ? <Furious/> : kind==="shock" ? <Startled/> : <Bean kind={kind}/>}
  </svg>;
}
export default memo(EmoteArt);
