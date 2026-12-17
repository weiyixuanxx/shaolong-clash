import type { ReactNode } from "react";

// Rounded ink contours surround a flat, limited palette so the silhouettes
// stay distinct even on the smallest cards in the hand.
const ink="#121931", paper="#fffdf2", gold="#ffce2c", honey="#ff8626",
  hot="#fa4743", ice="#98e9ff", steel="#7592c0", deep="#374775", blue="#258af4",
  mint="#54efca";

function paint(fill:string,d:string) {
  return <path stroke="none" fill={fill} d={d}/>;
}

function spark(x:number,y:number,s=1) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path strokeWidth="3" fill="#fff3a3" d="M0-14 3-3 12 0 3 3 0 14-3 3-12 0-3-3Z"/>
    {paint(paper,"M0-8 2-2 7 0 2 2 0 8-2 2-7 0-2-2Z")}
  </g>;
}

function bolt() {
  return <>
    <path fill={gold} d="M51 6 81 6 60 36 86 34 26 95 41 54 15 58Z"/>
    {paint(honey,"M73 9 59 35 49 39 73 9M79 38 31 87 46 57 44 69Z")}
    {paint("#fffbc5","M53 9 65 9 42 36 33 46 48 45 23 54Z")}
  </>;
}

function coin() {
  return <>
    <circle cx="52" cy="54" r="36" fill={honey}/>
    <circle cx="48" cy="47" r="36" fill={gold} strokeWidth="4"/>
    <path stroke="#fffaa8" strokeWidth="5" fill="none" d="M18 48A31 31 0 0 1 43 17M52 17 57 18"/>
    <circle cx="48" cy="47" r="24" fill={honey} stroke="#db681b" strokeWidth="3"/>
    <path fill="#fff381" stroke="#a9471a" strokeWidth="3" d="M50 23 63 23 52 40 68 39 37 72 44 52 30 53Z"/>
    {paint(paper,"M51 25 57 25 35 50Z")}
  </>;
}

// A white cartoon glove pointing right, with a bright cuff.
function finger() {
  return <>
    <path fill={paper} d="M23 72C14 67 8 57 12 45L7 23C5 13 17 10 22 19L30 34Q33 31 43 31L81 31C96 31 96 47 82 48L58 49Q63 55 56 61Q59 69 50 72Q47 80 36 79Z"/>
    {paint("#b0c6e2","M14 47Q25 72 40 60L50 54 42 44 87 40Q89 44 82 45L51 46Q60 55 53 59Q57 67 47 70Q46 78 36 76L24 70Q13 64 14 47")}
    <path fill={paper} strokeWidth="4" d="M45 49C36 46 31 57 38 61L48 65C58 68 63 58 55 53ZM37 62C30 61 26 69 32 73L41 77C49 82 55 70 47 67Z"/>
    <path fill="none" strokeWidth="4" d="M25 43Q29 37 38 39"/>
    <path fill={hot} d="M11 63Q16 58 20 63L40 77Q44 81 40 85L35 91 6 71Z"/>
    {paint("#ffb88d","M11 70 16 64 29 74 13 68Z")}
    <circle cx="32" cy="81" r="3" fill={gold} strokeWidth="2"/>
  </>;
}

// A compact version of the blue blaster used by the draggable gun pieces.
function sidearm() {
  return <g transform="translate(-8 -5) rotate(50 31 62)" strokeWidth="4.4">
    <path fill={hot} d="M32 63H49L58 79Q60 84 55 84H46Q42 84 40 80Z"/>
    {paint("#9f2859","M41 68 54 81H46L40 70Z")}
    <path fill={gold} d="M24 62H40L42 73H33Q24 73 24 62Z"/>
    <path fill={blue} d="M13 48H43Q52 48 52 57V61Q52 68 44 68H32L26 65H13Z"/>
    {paint(ice,"M17 51H44Q50 52 49 56H17Z")}
    {paint("#3146ac","M20 60H49Q49 65 43 65H33L26 62H20Z")}
    <path fill={honey} d="M7 50 17 53V62L7 65Q4 65 4 62V53Q4 50 7 50Z"/>
    <rect x="13" y="45" width="9" height="24" rx="4" fill={gold}/>
    <path fill={gold} strokeWidth="2.6" d="M34 47H44L38 55H44L30 69 33 59H27Z"/>
  </g>
}

function fist() {
  return <>
    <path fill={paper} d="M28 76Q12 72 11 54L10 39C10 30 17 26 23 29L27 25Q31 17 39 20Q49 11 58 20Q71 18 76 31L85 49Q90 65 74 76L64 81Z"/>
    {paint("#b0c6e2","M14 42Q21 66 46 64L71 62 81 47Q90 66 65 78L27 72Q14 69 14 42")}
    <path fill={paper} strokeWidth="4" d="M23 29 25 47Q29 54 37 48L36 26M37 48Q46 54 53 46L51 24M53 46Q64 49 68 41L65 29"/>
    <path fill={paper} strokeWidth="4.5" d="M79 54Q80 39 68 38L47 40Q36 41 38 50Q39 58 55 56Q45 60 45 67"/>
    <path fill={blue} d="M24 73 69 69Q75 69 76 75L77 87 25 91Q20 91 20 85L19 80Q18 75 24 73Z"/>
    {paint(ice,"M23 80 25 76 61 73Z")}
  </>;
}

function dagger(blunt=false) {
  return <>
    {blunt?<><path fill={steel} d="M28 52 61 19Q71 9 82 20L87 26Q95 36 86 45L55 76Z"/>
      {paint("#b5d4ec","M32 52 63 21Q70 14 78 21L40 59Z")}
      <path fill="none" strokeWidth="3" d="M54 42 63 33M57 55 62 50 66 53 74 45"/>
      </>:<>
      <path fill={ice} d="M26 50 56 21 92 7 80 43 50 73Z"/>
      {paint(paper,"M30 50 57 24 86 12 39 60Z")}
      {paint(steel,"M40 61 86 14 77 42 50 69Z")}
      <path d="M80 20 43 58" strokeWidth="3"/>
    </>}
    <path fill={deep} d="M9 75 32 53 49 70 26 92Q21 96 13 88L8 83Q5 79 9 75Z"/>
    <path stroke={blunt?"#bccce4":hot} strokeWidth="5" d="M24 69 27 84M32 63 35 76"/>
    <path fill={blunt?"#a5b6c6":gold} d="M19 51Q14 45 21 40Q26 36 31 41L60 70Q66 76 60 81Q55 86 49 81Z"/>
    {paint(blunt?paper:"#fff5b1","M21 46Q23 40 28 43L50 67Z")}
  </>;
}

function shield() {
  return <>
    <path fill={gold} d="M50 5Q68 18 90 18L87 48Q84 77 50 94Q16 77 13 48L10 18Q32 18 50 5Z"/>
    {paint("#fff596","M13 20Q33 20 50 8L79 20 51 14 18 27 17 51Z")}
    {paint(honey,"M84 43Q82 72 50 90L50 85Z")}
    <path fill={blue} strokeWidth="4" d="M50 18Q63 26 77 28L75 49Q73 66 50 80Q27 66 25 49L23 28Q37 26 50 18Z"/>
    {paint("#184bbb","M50 21 75 30 73 48Q71 65 50 77Z")}
    {paint(ice,"M26 30 48 22 30 42 30 50 27 45Z")}
    <path strokeWidth="3.4" fill={paper} d="M50 28 56 41 71 42 60 52 63 66 50 59 37 66 40 52 29 42 44 41Z"/>
    {paint("#a0d7fd","M50 35 50 56 41 61 44 51Z")}
  </>;
}

function image(id:string):ReactNode {
  switch(id) {
    case "charge": return <g transform="rotate(10 50 50)">{coin()}{spark(77,20,1.2)}{spark(16,73,.74)}</g>;
    case "loan": return <>
      <path fill="#fff5d2" d="M22 5 85 17 72 76 64 67 54 73 48 64 39 70 30 61 20 67 11 59Z"/>
      <path strokeWidth="4" d="M32 18 68 25M30 26 49 30"/>
      <g transform="translate(1 24) scale(.72)">{coin()}</g>
      <g transform="translate(36 37) scale(.65)">{coin()}</g>
      {spark(82,27,.77)}
    </>;
    case "armor": return <>
      <g transform="translate(-2 2) rotate(-12 50 50) scale(.86)">{shield()}</g>
      <g transform="translate(38 37) scale(.64)">{coin()}</g>
      {spark(76,18,.77)}
    </>;
    case "gun": return <>
      <g transform="translate(6 10) rotate(-16 48 50) scale(.88)">{finger()}</g>
      <path strokeWidth="3.5" fill={gold} d="M74 30 64 16 77 18 82 4 86 16 97 13 91 24 97 32 85 30 82 38Z"/>
      {paint(paper,"M77 24 82 16 84 21 91 18 87 25 90 28 81 26Z")}
    </>;
    case "knife": return <>{dagger()}{spark(31,21,.95)}{spark(78,63,.64)}</>;
    case "blunt": return <>{dagger(true)}<path fill="none" strokeWidth="4" d="M23 12 29 24M10 27 20 30"/></>;
    case "dual": return <>
      <g transform="translate(68 2) scale(-.72 .72) rotate(-26 50 50)">{finger()}</g>
      <g transform="translate(31 29) scale(.72) rotate(-23 50 50)">{finger()}</g>
      {spark(70,15,.9)}{spark(20,77,.72)}
    </>;
    case "combo": return <>
      <g transform="translate(88 0) scale(-.9 .9)">{dagger()}</g>
      <g transform="translate(13 17) scale(.84) rotate(-15 50 50)">{finger()}</g>
      {spark(75,13,.82)}
    </>;
    case "duoCombo": return <>
      {sidearm()}
      <g transform="translate(100 0) scale(-1 1)">{sidearm()}</g>
      <g transform="translate(50 49) scale(.56 .74) rotate(-45) translate(-50 -50)" strokeWidth="6">{dagger()}</g>
      {spark(23,15,.76)}{spark(77,15,.76)}
    </>;
    case "four": return <>
      {[0,1,2,3].map(i=><g key={i} transform={`translate(${i%2*46} ${Math.floor(i/2)*46-2}) scale(.55)`}>{dagger(true)}</g>)}
    </>;
    case "triple": return <>
      {[-42,42,0].map(a=><g key={a} transform={`rotate(${a} 50 64) translate(50 55) rotate(-45) scale(.75) translate(-50 -50)`}>{dagger()}</g>)}
    </>;
    case "long": return <>
      <path stroke="#fff596" strokeWidth="5" fill="none" d="M7 47Q20 24 54 13M67 74Q83 63 93 40"/>
      <path fill={ice} d="M22 65Q58 41 92 6Q82 49 38 78Z"/>
      {paint(paper,"M26 65Q58 45 86 16Q67 43 31 70Z")}
      <path fill={deep} d="M26 66 9 78Q4 82 8 88L11 92Q14 96 18 93L36 79Z"/>
      <path stroke={hot} strokeWidth="4" d="M16 78 20 87M23 73 27 81"/>
      <path fill={gold} d="M13 58Q11 52 17 50Q20 49 24 54L48 81Q53 86 47 90Q44 92 39 88Z"/>
      {spark(49,26,.86)}
    </>;
    case "shock": return <>{bolt()}{spark(18,23,.84)}{spark(76,72,.9)}<path strokeWidth="3.5" fill="none" d="M80 91 64 82 62 89 53 82M18 68 7 79 19 78"/></>;
    case "shield": return <><g transform="rotate(9 50 50)">{shield()}</g>{spark(84,24,.95)}{spark(15,61,.67)}</>;
    default: return special(id);
  }
}

export default function CardArt({id}:{id:string}) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%" fill={paper} stroke={ink}
    strokeWidth="5.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {image(id)}
  </svg>;
}

function special(id:string):ReactNode {
  switch(id) {
    case "reflect": return <>
      <path fill={gold} d="M21 36Q37 12 62 18Q82 23 81 50L70 39 59 54 94 66 95 17 84 29C71 -1 30 -2 13 21Z"/>
      {paint("#fff9a2","M19 24Q43 -4 72 18Q46 2 22 29Z")}
      <g transform="translate(-1 34) scale(.69) rotate(-20 50 50)">{fist()}</g>
      {spark(18,30,.9)}
    </>;
    case "laser": return <>
      <path fill="#ff66cd" d="M31 53 84 6 95 17 47 71Z"/>
      <path stroke={paper} strokeWidth="6" d="M35 62 88 12"/>
      <path fill="#fff5f7" strokeWidth="3.5" d="M57 27 60 6 67 23 86 33 64 34 51 48Z"/>
      <g transform="translate(10 -2) rotate(-41 36 63) scale(.94)">
        <rect x="7" y="44" width="51" height="37" rx="11" fill={deep}/>
        <rect x="36" y="40" width="15" height="45" rx="5" fill={mint}/>
        <path fill={ice} d="M-1 49Q-1 43 4 43H21Q27 43 27 49V76Q27 82 21 82H3Q-1 82-1 75Z"/>
        {paint(paper,"M2 47H23L2 54Z")}
        <path strokeWidth="4" d="M8 59V71M17 59V71"/>
        <rect x="51" y="44" width="12" height="37" rx="4" fill={paper}/>
      </g>
      {spark(81,62,.72)}
    </>;
    case "cannon": return <>
      <g transform="translate(8 4) rotate(-27 48 55) scale(.91)">
        <path fill={deep} d="M22 29Q2 29 2 50Q2 71 22 71L82 76V24Z"/>
        {paint(steel,"M6 45Q11 31 23 32L73 28 73 38Z")}
        <rect x="62" y="21" width="22" height="58" rx="6" fill={gold}/>
        <ellipse cx="84" cy="50" rx="10" ry="28" fill={steel}/>
        <ellipse cx="85" cy="50" rx="5" ry="20" fill={ink} stroke="none"/>
        {paint("#fff5a1","M66 25H77L73 34 66 37Z")}
      </g>
      <circle cx="36" cy="70" r="22" fill={honey}/>
      <circle cx="36" cy="70" r="14" fill={gold} strokeWidth="3.5"/>
      <circle cx="36" cy="70" r="5" fill={deep} strokeWidth="3"/>
      {spark(23,20,.92)}
    </>;
    case "tank": return <g transform="rotate(-7 50 50)">
      <path fill="#95cc38" d="M17 53 21 27Q22 21 29 21H53Q60 21 62 29L66 54Z"/>
      {paint("#dfff7d","M23 39 25 25H56L28 31Z")}
      <path fill={gold} strokeWidth="3" d="M35 29 38 35 45 36 40 41 41 47 35 44 29 47 30 41 25 36 32 35Z"/>
      <g transform="rotate(-15 61 35)">
        <rect x="52" y="29" width="39" height="14" rx="4" fill="#91be39"/>
        <rect x="77" y="24" width="17" height="24" rx="4" fill={gold}/>
      </g>
      <rect x="9" y="56" width="80" height="29" rx="14" fill={deep}/>
      {[26,49,72].map(x=><circle key={x} cx={x} cy="72" r="7" fill={steel} strokeWidth="3.5"/>)}
      <path fill="#9fd639" d="M4 63 16 48H73L91 62Z"/>
      {paint("#ecff9f","M10 60 18 51 66 51 20 55Z")}
      <path strokeWidth="3.5" d="M54 55H68"/>
    </g>;
    case "nuke": return <>
      <path fill={hot} d="M7 87 25 75 13 61 36 66 30 46 73 42 63 65 87 61 76 76 95 87Z"/>
      <path fill={gold} d="M34 44Q23 54 14 47C0 42 3 22 18 22Q20 9 36 11C43 1 63 3 68 13Q80 9 85 22C102 28 94 49 82 50Q73 53 65 45Q57 65 73 83H26Q42 64 34 44Z"/>
      {paint("#fff4ae","M10 35Q11 25 23 26Q24 13 39 15Q47 4 62 14Q47 11 41 21Q26 19 27 30Z")}
      {paint(honey,"M10 39Q19 47 31 38Q45 51 63 38Q73 48 90 37Q87 54 65 42L60 53 61 68 67 80H55L55 59 48 71 46 53 38 47 33 40Q21 55 10 39Z")}
      <path fill={ink} strokeWidth="3" d="M31 25 44 31Q33 39 31 25ZM69 25 56 31Q67 39 69 25Z"/>
      <path strokeWidth="4" d="M12 89H88M3 86H5"/>
    </>;
    case "duck": return <>
      <path strokeWidth="4" fill={gold} d="M9 21 69 13 65 5 94 15 73 31 73 24Z"/>
      <path strokeWidth="3" d="M17 31 53 26"/>
      <path fill="#f1a44c" d="M18 78 10 47 30 52Q44 46 62 49L82 37 81 72Q74 82 50 82Z"/>
      <path fill={paper} d="M38 79Q34 74 43 69Q50 71 52 73Q56 66 62 69Q70 74 64 79Z"/>
      <path fill={gold} d="M13 51Q13 32 44 31Q69 29 75 46L85 44Q92 43 92 50Q93 54 88 54L13 61Q5 62 5 58Q4 52 13 51Z"/>
      <path fill="none" strokeWidth="3" d="M46 32Q51 40 50 48M17 51 75 46"/>
      <path strokeWidth="4.2" d="M28 65 35 68 30 72M68 62 61 65 66 68"/>
      <path strokeWidth="5" d="M6 83H93"/>
      {[14,63].map(x=><g key={x} transform={`translate(${x} 71)`}><path strokeWidth="4.2" d="M1 9C1 -4 24 -4 24 8Q24 17 18 16L5 16Q0 16 1 9Z"/><path strokeWidth="3" d="M9 10V15M16 10V15"/></g>)}
    </>;
    case "clip": return <g transform="translate(6 6) scale(.88) rotate(30 50 50)">
      <path fill={hot} d="M47 83 32 94 26 72Q11 58 14 32L21 12 32 28 38 21 42 43 32 40Q28 57 49 60Z"/>
      <path fill={hot} d="M53 83 68 94 74 72Q89 58 86 32L79 12 68 28 62 21 58 43 68 40Q72 57 51 60Z"/>
      {paint("#ffa45f","M22 21 28 29Q17 48 29 66Q10 53 22 21ZM78 21 72 29Q83 48 71 66Q91 53 78 21Z")}
      <circle cx="50" cy="68" r="17" fill={gold}/>
      <circle cx="50" cy="68" r="7" fill={steel} strokeWidth="4"/>
      <path strokeWidth="4" d="M38 5 44 13M60 4 55 13"/>
      {spark(50,30,.64)}
    </g>;
    case "hook": return <g transform="rotate(15 50 50)">
      <path fill={steel} d="M42 7V38Q42 45 35 50C11 64 27 98 55 93Q82 89 84 61L93 66 81 35 56 57 67 56Q69 76 51 77Q31 73 48 58Q59 52 59 33V7Z"/>
      {paint("#d7f5ff","M46 15H52L50 34Q50 48 39 53Q17 68 39 87Q13 68 37 48Q48 43 46 15ZM79 43 84 54 77 53Q79 78 57 84Q73 76 70 52Z")}
      <rect fill={gold} x="33" y="16" width="34" height="23" rx="4"/>
      <path strokeWidth="6" d="M47 20 40 35M60 20 53 35"/>
      {spark(15,45,.95)}
    </g>;
    case "headset": return <g transform="rotate(-10 50 50)">
      <path fill={deep} d="M9 63V46C9 -5 91 -7 91 45V63H79V46C79 10 21 11 21 47V63Z"/>
      <path stroke={ice} strokeWidth="3.4" fill="none" d="M15 42Q17 15 45 12"/>
      <rect x="5" y="47" width="23" height="32" rx="10" fill={hot}/>
      <rect x="72" y="47" width="23" height="32" rx="10" fill={hot}/>
      <path fill="none" stroke="#ffbf76" strokeWidth="4" d="M11 64V57Q11 54 15 54M89 64V57Q89 54 85 54"/>
      {[19,66].map(x=><rect key={x} x={x} y="41" width="15" height="43" rx="7" fill={steel}/>)}
      <path strokeWidth="5" fill="none" d="M79 76Q78 91 52 89"/>
      <rect x="40" y="82" width="20" height="12" rx="5" strokeWidth="4" fill={gold}/>
      <g transform="translate(30 32) scale(.4)">{bolt()}</g>
    </g>;
    case "revive": return <>
      <g transform="rotate(-17 49 52)">
        <path fill={hot} d="M32 23 32 32Q18 35 18 46V79Q18 90 31 90H68Q80 90 80 79V46Q80 35 66 32V23Z"/>
        {paint("#b92444","M70 38Q77 39 77 47L77 79Q77 87 68 87H30L63 80Z")}
        <rect x="26" y="9" width="47" height="19" rx="5" fill={gold}/>
        <path strokeWidth="3" d="M37 16V23M48 16V23M59 16V23"/>
        <path fill="#fff3be" strokeWidth="3.6" d="M18 45H80V77H18Z"/>
        <path fill="#1dc994" strokeWidth="3.5" d="M43 48H55V56H63V67H55V74H43V67H35V56H43Z"/>
        {paint(paper,"M24 42Q25 37 34 36L35 42Z")}
      </g>
      <circle cx="20" cy="78" r="11" fill="#5f4263" strokeWidth="4"/>
      <circle cx="16" cy="74" r="3" stroke="none" fill={paper}/>
      {spark(80,21,.94)}
    </>;
    case "drone": return <g transform="translate(8 6) scale(.87) rotate(-12 50 50)">
      <path strokeWidth="6" d="M17 43V22M83 43V22"/>
      <path strokeWidth="4.5" fill={ice} d="M4 18 30 15Q44 18 35 24L10 26Q-2 26 4 18ZM96 18 70 15Q56 18 65 24L90 26Q102 26 96 18Z"/>
      <path fill={gold} d="M31 56H15Q9 56 9 46V36H26V43L37 39 63 39 74 43V36H91V46Q91 56 85 56H69Z"/>
      <path fill={paper} d="M21 56 32 35Q50 29 68 35L79 56 70 69H30Z"/>
      {paint(steel,"M26 56 34 62 74 54 68 66H31Z")}
      <path fill={deep} strokeWidth="3" d="M30 54 36 43H64L70 54 64 60H36Z"/>
      <path stroke={mint} strokeWidth="4" d="M38 49 45 53M62 49 55 53"/>
      <path fill={hot} d="M40 67H60Q63 83 50 92Q37 83 40 67Z"/>
      <path fill={gold} strokeWidth="3" d="M38 68V77L29 83 30 74ZM62 68V77L71 83 70 74Z"/>
    </g>;
    case "rush": return <>
      <circle cx="40" cy="41" r="33" fill={hot}/><circle cx="40" cy="41" r="26" fill={paper} strokeWidth="3"/>
      <path d="M40 21V41L24 48" fill="none"/><circle cx="40" cy="41" r="5" fill={gold}/>
      <g transform="translate(34 34) scale(.65)">{coin()}</g>{spark(78,20,.8)}
    </>;
    case "savings": return <>
      <g transform="translate(29 -1) scale(.42)">{coin()}</g>
      <path d="M19 54Q4 43 5 55Q9 62 15 55" fill="none"/>
      <path fill="#ff8baf" d="M18 46Q30 22 61 35L80 23V43Q94 57 86 70L76 77 72 90H59L56 84Q49 88 36 83L33 90H21L19 75Q8 59 18 46Z"/>
      <path d="M34 40H52M67 50V54"/><rect x="71" y="56" width="24" height="15" rx="6" fill="#ffc5cb" strokeWidth="4"/>
      <path d="M79 63V65M87 63V65" strokeWidth="3"/>{spark(21,26,.85)}
    </>;
    case "pulse": return <>
      {[42,29,16].map((r,i)=><circle key={r} cx="50" cy="50" r={r} fill={[ice,blue,mint][i]} strokeWidth="4"/>)}
      <path fill="none" strokeWidth="11" d="M6 52H30L43 23 56 75 69 48H94"/><path fill="none" stroke={gold} strokeWidth="5" d="M6 52H30L43 23 56 75 69 48H94"/>
    </>;
    case "drain": return <g transform="rotate(-7 50 50)">
      <path fill={hot} d="M7 29Q25 10 50 21Q75 10 93 29Q84 80 50 79Q16 80 7 29Z"/>
      <path fill="#5c2648" d="M12 31Q50 38 88 31Q51 99 12 31Z"/>
      <path d="M15 32L26 72 41 35H59L74 72 85 32Q50 37 15 32" strokeWidth="4"/>
      <path fill={hot} d="M74 73Q57 94 74 95Q91 94 74 73Z" strokeWidth="3.5"/>{spark(17,18,.8)}
    </g>;
    case "split": return <>
      <g transform="translate(-6 2) scale(.72)">{bolt()}</g>
      <g transform="translate(33 27) scale(.72)">{bolt()}</g>{spark(77,19,.94)}{spark(24,85,.73)}
    </>;
    case "bubble": return <>
      <circle cx="47" cy="53" r="39" fill={mint}/>
      <path fill="none" stroke={paper} strokeWidth="6" d="M18 48Q22 28 39 24M73 68L69 74"/>
      <g transform="translate(21 26) scale(.52)">{shield()}</g>
      <circle cx="80" cy="17" r="11" fill={ice} strokeWidth="4"/>{spark(80,52,.8)}
    </>;
    case "parry": return <>
      <g transform="translate(100 0) scale(-1 1)">{dagger()}</g>
      {dagger()}{spark(50,42,1.5)}<path strokeWidth="4" d="M46 19L44 7M59 22L67 10"/>
    </>;
    case "heal": return <g transform="rotate(-11 50 50)">
      <rect x="31" y="13" width="38" height="27" rx="6" fill={steel}/>
      <rect x="9" y="27" width="82" height="59" rx="12" fill={hot}/>
      <path d="M15 45Q15 34 26 34" fill="none" stroke="#ffd1aa" strokeWidth="4"/>
      <path d="M42 36H58V48H71V64H58V77H42V64H29V48H42Z" strokeWidth="4"/>
      {spark(86,27,.85)}
    </g>;
    case "jam": return <g transform="rotate(10 50 50)">
      <path d="M50 54V22M38 8Q24 20 38 32M26 3Q5 21 26 39M62 8Q76 20 62 32M74 3Q95 21 74 39" fill="none"/>
      <circle cx="50" cy="21" r="7" fill={hot}/>
      <rect x="24" y="43" width="52" height="49" rx="9" fill={deep}/>
      <path d="M38 55L62 80M62 55L38 80" strokeWidth="8" stroke={hot}/>
    </g>;
    case "steal": return <>
      <g transform="translate(34 1) scale(.67)">{coin()}</g>
      <g transform="translate(-3 85) rotate(-38) scale(.78) translate(0 -42)">{finger()}</g>
      <path d="M6 43L26 27M7 26L16 19" strokeWidth="4"/>{spark(85,71,.8)}
    </>;
    case "overtime": return <>
      <g transform="rotate(-12 50 50)">
        <rect x="20" y="10" width="60" height="81" rx="8" fill={hot}/>
        {paint("#c31c43","M24 83Q65 75 77 30V81Q77 88 70 88H30Q24 88 24 83Z")}
        <path fill="#ff7041" d="M20 27V18Q20 10 28 10H72Q80 10 80 18V27Q50 58 20 27Z"/>
        <path d="M27 22V20Q27 17 31 17H56" stroke="#ffdb86" strokeWidth="4" fill="none"/>
        <circle cx="50" cy="43" r="15" fill={gold} strokeWidth="4"/>
        <rect x="45" y="38" width="10" height="10" rx="2" strokeWidth="3" fill={honey}/>
        <path stroke={gold} d="M39 77H61" strokeWidth="4"/>
      </g>
      {spark(80,21,1)}{spark(13,70,.76)}
    </>;
    case "recycle": return <>
      <g transform="translate(26 26) scale(.48)">{coin()}</g>
      {[0,180].map(a=><g key={a} transform={`rotate(${a} 50 50)`}>
        <path fill={mint} strokeWidth="4.5" d="M6 55C3 19 43 -8 76 15L83 6 89 37 57 34 66 26C49 13 20 26 21 52Z"/>
        {paint("#1aa792","M9 52Q11 33 22 26L18 50ZM61 32 73 24 85 34Z")}
        <path d="M19 28Q32 11 51 13" fill="none" stroke={paper} strokeWidth="3.6"/>
      </g>)}
    </>;
    case "echo": return <g transform="rotate(-10 50 50)">
      <path d="M16 60 22 84Q23 89 31 87L39 84 31 58Z" fill={deep}/>
      <path d="M21 41 48 22Q57 15 57 28V75Q57 85 47 78L22 61Z" fill={gold}/>
      {paint(honey,"M24 53 48 49 51 77 24 59Z")}
      <rect x="5" y="38" width="20" height="26" rx="6" fill={steel}/>
      <ellipse cx="54" cy="50" rx="8" ry="29" fill={hot} strokeWidth="4"/>
      <path d="M70 35Q83 50 70 65M80 23Q105 50 80 77" strokeWidth="11" fill="none"/>
      <path d="M70 35Q83 50 70 65M80 23Q105 50 80 77" strokeWidth="4.5" stroke={ice} fill="none"/>
      {spark(21,21,.82)}
    </g>;
    case "meteor": return <>
      <path fill={hot} d="M11 51Q25 27 61 10L51 28 95 5 75 48 90 39Q79 72 53 88Z"/>
      {paint(honey,"M22 56 54 32 47 47 83 17 61 59 76 51 54 83Z")}
      {paint("#fff48a","M27 53 41 46 35 56 70 32 52 68 62 64 49 80Z")}
      <path d="M7 60 20 43 40 39 58 51 62 72 46 91 25 92 9 78Z" fill={deep}/>
      {paint(steel,"M10 60 22 45 39 42 55 53 32 55 17 76Z")}
      <path fill="#ff8b45" strokeWidth="3" d="M23 56 32 51 39 57 34 66 25 66ZM40 72 50 71 47 79 39 81Z"/>
      <path d="M10 33 24 21M73 87 86 71" fill="none" strokeWidth="4"/>
    </>;
    case "breaker": return <>
      <path d="M7 73 22 69 16 56 35 65 44 44 48 62 72 53 61 72 80 76 60 82 62 91 30 91Z" fill={gold} strokeWidth="4"/>
      <path d="M9 79 33 75 30 83 41 86 33 93H9ZM49 77 73 74 88 88 51 93 56 86Z" fill={ice} strokeWidth="4"/>
      <g transform="rotate(32 40 40)">
        <path d="M34 32H48V81Q48 88 41 88Q34 88 34 81Z" fill={honey}/>
        <rect x="9" y="13" width="63" height="32" rx="6" fill={steel}/>
        {paint(ice,"M13 26V20L16 16H67L50 23Z")}
        <path d="M19 15V43M62 15V43" strokeWidth="4"/>
        <path fill={gold} strokeWidth="3" d="M40 18H52L43 28H50L33 41 38 31H31Z"/>
      </g>
      <path d="M78 18 84 10M82 30 93 26" strokeWidth="4"/>
    </>;
    case "shell": return <>
      {[0,1,2].map(row=><g key={row} transform={`translate(0 ${row*23+16})`}>
        {(row===1?[6,27,73]:[6,50]).map((x,i)=>{
          const w=row===1?(i===1?46:21):44;
          return <g key={x} transform={`translate(${x} 0)`}>
            <rect width={w} height="23" rx="4" strokeWidth="4.2" fill={steel}/>
            {paint(ice,`M3 4H${w-3}L${w-8} 8H3Z`)}
            {paint(deep,`M3 20L9 16H${w-6}L${w-3} 11V20Z`)}
            <circle cx="9" cy="12" r="3" fill={ink} stroke="none"/>
          </g>;
        })}
      </g>)}
      {spark(75,21,1.12)}{spark(20,80,.78)}
    </>;
    case "umbrella": return <>
      <g transform="rotate(13 50 50)">
        <path d="M50 19V78C50 96 27 96 27 79" fill="none" strokeWidth="12"/>
        <path d="M50 19V78C50 96 27 96 27 79" fill="none" stroke={gold} strokeWidth="5"/>
        <path fill={blue} d="M7 63C7 15 93 15 93 63Q79 52 67 63Q50 53 33 63Q20 53 7 63Z"/>
        <path fill={ice} d="M33 63Q33 38 50 27Q67 38 67 63Q50 53 33 63Z" strokeWidth="4"/>
        {paint(paper,"M37 48Q39 38 50 31L44 47Z")}
        <path d="M13 45Q21 32 35 30" stroke={paper} strokeWidth="3.7" fill="none"/>
      </g>
      <g transform="translate(12 0) scale(.36)" strokeWidth="8">{bolt()}</g>
      <g transform="translate(55 0) scale(.33)" strokeWidth="8">{bolt()}</g>
    </>;
    case "mirror": return <>
      <g transform="rotate(28 50 48)">
        <path fill={gold} d="M41 61H59L56 73 60 87Q50 96 40 87L44 73Z"/>
        <ellipse cx="50" cy="38" rx="30" ry="34" fill={mint}/>
        <ellipse cx="50" cy="38" rx="22" ry="26" fill={ice} strokeWidth="4"/>
        {paint(blue,"M34 50Q58 54 68 30Q73 54 51 62Q41 62 34 50Z")}
        <path d="M36 35 48 21M39 46 60 23" fill="none" stroke={paper} strokeWidth="5"/>
      </g>
      {spark(78,16,1.16)}{spark(17,37,.72)}
    </>;
    case "gift": return <g transform="rotate(-8 50 50)">
      <path fill={hot} d="M50 32C11 32 15 1 34 10Q44 13 50 28Q61 -1 76 12Q86 33 50 32Z"/>
      <rect x="15" y="36" width="70" height="52" rx="6" fill={mint}/>
      {paint("#16bb9d","M18 51H82V83Q82 85 80 85H56L75 78V59H18Z")}
      <rect x="9" y="29" width="82" height="22" rx="5" fill="#a6ffe6"/>
      <path d="M42 29H58V88H42Z" fill={hot} strokeWidth="4"/>
      <g transform="translate(24 30) scale(.52)" strokeWidth="7.5">{bolt()}</g>
      {spark(83,69,.74)}
    </g>;
    case "tax": return <>
      <g transform="rotate(-17 21 52)">
        <rect x="12" y="38" width="83" height="19" rx="5"/>
        {paint(hot,"M23 54 34 41H46L35 54ZM49 54 60 41H72L61 54ZM75 54 86 41H92V47L87 54Z")}
      </g>
      <rect x="9" y="38" width="26" height="51" rx="6" fill={gold}/>
      <circle cx="22" cy="51" r="6" fill={deep} strokeWidth="3.3"/>
      <path d="M5 90H40M10 70H34" fill="none"/>
      <g transform="translate(40 42) scale(.57)" strokeWidth="7">{coin()}</g>
      {spark(30,18,.95)}
    </>;
    default: return fist();
  }
}
