// Original vector plates for the book and the store. No network assets.
const repeat = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const paint = (id,colors,radial=false) => {
  const type=radial?'radialGradient':'linearGradient'
  return `<${type} id="${id}" ${radial?'cx=".36" cy=".26" r=".77"':'x2="0" y2="1"'}>${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}</${type}>`
}
const star = '<path d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12"/>'
const globe = `<g fill="none" stroke="currentColor" stroke-width="4"><circle r="50"/><ellipse ry="50" rx="24"/><path d="M-50 0H50M-43-26Q0-14 43-26M-43 26Q0 14 43 26M0-50V50"/></g>`
export const atlas = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-340 -340 680 680">
<defs>${paint('sea',['63ceba','1f9894','135b68','112e46'],true)}
${paint('land',['ffe799','edac52','c06038'])}${paint('rim',['ffed95','c17336','ffe697','9e4928','efbd5e'])}
${paint('leather',['be4935','862e30','441c28'])}
<clipPath id="orb"><circle r="207"/></clipPath>
<pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#3b1e16" opacity=".14"/></pattern>
<path id="continents" d="M-216-89L-192-164 -133-189 -87-185 -104-159 -93-135 -131-144 -157-116 -176-111 -178-87 -195-75 -169-35 -159-52 -140-42 -153-9 -134 5 -112 2 -85 18 -60 21 -53 36 -28 43 -36 64 -57 79 -69 117 -82 124 -87 142 -98 152 -101 173 -97 187 -114 173 -121 148 -118 126 -114 105 -117 70 -137 54 -143 27 -136 12 -167-7 -192-25 -213-45Z
M-113-189L-68-203 -33-189 -45-168 -74-151 -82-124 -103-144Z
M-44-84L-24-92 -28-109 -9-120 1-113 18-130 10-145 31-165 54-160 30-138 37-128 48-136 67-157 95-162 114-177 160-163 213-105 201-66 185-72 173-49 159-22 148-20 148 6 138 11 126-8 123 5 140 31 122 22 109-11 109-31 94-30 81-5 72-16 64-45 42-59 51-42 28-26 15-56 5-57 24-19 43-18 34 0 14 21 13 48 -2 52 -6 71 -29 91 -45 90 -41 57 -50 40 -44 15 -56-1 -87 2 -103-22 -95-53 -68-76 -40-73 -32-61 -7-59 -15-74 -6-82 15-79 9-91 -12-93 -23-83 -29-72 -41-80 -53-98 -62-88 -74-84 -74-99Z
M125 87L128 62 149 56 159 44 174 50 180 39 199 67 195 92 169 108 151 90Z M22 54L31 35 34 53 22 68Z M117 32L145 38 153 48 128 43Z M148 16L151-1 163 8 162 23Z M174-38L190-59 190-45 181-33Z M-62-113L-61-137 -50-131 -50-113Z M-79-115L-69-126 -68-113Z"/>
</defs>
<circle r="298" fill="#cf823b" opacity=".19"/>
<circle r="284" fill="none" stroke="#f4bb5e" stroke-width="1.5"/>
<circle r="260" fill="#132e3c" stroke="url(#rim)" stroke-width="9"/>
${repeat(96,i=>`<path transform="rotate(${i*3.75})" d="M0-254v${i%4?9:23}" stroke="#ffd781" stroke-width="${i%4?1.5:4}"/>`)}
${repeat(12,i=>`<g transform="rotate(${i*30}) translate(0 -282) scale(1.6)" fill="#ffe49a">${star}</g>`)}
<circle r="224" fill="none" stroke="url(#rim)" stroke-width="13"/>
<circle r="209" fill="url(#sea)" stroke="#ffeb9b" stroke-width="4"/>
<g clip-path="url(#orb)" transform="rotate(-14)">
<g fill="none" stroke="#ffe3a6" opacity=".46" stroke-width="1.4">
${[55,109,157,190].map(rx=>`<ellipse rx="${rx}" ry="208"/>`).join('')}
${repeat(9,i=>`<path d="M-210 ${i*45-180}Q0 ${i*48-135} 210 ${i*45-180}"/>`)}
</g>
<g transform="translate(38 7)"><use href="#continents" fill="#123e46" transform="translate(1 6)"/><use href="#continents" fill="url(#land)" stroke="#ffe49c" stroke-width="2"/><use href="#continents" fill="url(#grain)"/></g>
<path d="M-159 66Q-83-174 99-81T167 107" fill="none" stroke="#fff2bb" stroke-width="3" stroke-dasharray="6 7"/>
${[[-159,66],[99,-81],[-16,-91],[167,107]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" stroke="#ffe9ae" stroke-width="3" fill="#b92d25"/>`).join('')}
</g>
<g transform="translate(23 -67) rotate(9)"><path fill="#d84228" stroke="#ffeba5" stroke-width="4" d="M0 48C-10 31-37 9-37-14A37 37 0 1 1 37-14C37 9 10 31 0 48"/><circle cy="-14" r="14" fill="#ffebac"/></g>
<path d="M-286 30C-393 179-117 179 124 23Q236-42 276-116" fill="none" stroke="#ffdf93" stroke-width="4" stroke-dasharray="10 9"/>
<g transform="translate(245 -103) rotate(41)"><path d="M0-91Q12-90 10-35L73 8 73 22 9 0 5 47 26 63 26 70 0 64 -26 70 -26 63 -5 47 -9 0 -73 22 -73 8 -10-35Q-12-90 0-91" fill="#fff0bb" stroke="#653320" stroke-width="3"/><path d="M0-80V62L7 49 10-35Z" fill="#ebac55"/></g>
<g transform="translate(162 176) rotate(18)">
<rect x="-93" y="-119" width="187" height="240" rx="13" fill="#301d20"/>
<rect x="-87" y="-116" width="184" height="232" rx="11" fill="#ffe3a4" stroke="#a05229" stroke-width="4"/>
<rect x="-87" y="-124" width="184" height="232" rx="11" fill="url(#leather)" stroke="#f8ca72" stroke-width="3"/>
<rect x="-71" y="-111" width="155" height="205" rx="6" fill="url(#grain)" stroke="#f6bf69" stroke-width="2"/>
<g transform="translate(7 -9)" color="#ffd782" fill="#ffdf83">${globe}${[-76,76].map(y=>`<g transform="translate(0 ${y})">${star}<path stroke="#efbf64" stroke-width="2" d="M-48 0H-17M17 0H48"/></g>`).join('')}</g>
</g>
<g transform="translate(-166 196) rotate(-13)"><circle r="76" fill="#13343a" stroke="url(#rim)" stroke-width="10"/><circle r="62" fill="none" stroke="#ffd784" stroke-dasharray="2 6" stroke-width="7"/>
${repeat(8,i=>`<g transform="rotate(${45*i}) scale(${i%2?.64:1})"><path fill="#fff0bc" d="M-13-9L0-60V0Z"/><path fill="#d38840" d="M13-9L0-60V0Z"/></g>`)}<circle r="9" fill="#c33d2b" stroke="#ffca67" stroke-width="3"/></g></svg>`


// A stage panorama, with different skylines and palettes at each age.
export function landscape(stage) {
 const [sky,light,rock,far,leaf,dark] = [
   ['52a8ad','ffe3a4','d08046','81ac8d','338275','174753'],
   ['75a0b9','ffdf99','b9613b','929675','466e64','223e50'],
   ['da7055','ffca6e','a14d39','c08250','486162','272e44'],
   ['4b5379','f9b17f','874454','a17370','544c64','24233b']
 ][stage]
 const house = (x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="#fff0bd" d="M0 0V-37L25-60 52-37V0"/><path fill="#df9356" d="M52 0V-37H93V0"/><path fill="#${rock}" d="M-7-34L23-65H74L101-34H50L24-55 3-34"/><path fill="#${dark}" d="M11-13V-28H21V-13ZM31 0V-24H42V0M61-12V-26H70V-12M78-12V-26H87V-12"/><path fill="#903d33" d="M61-56V-76H70V-56"/></g>`
 const trees = (x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 0V-70H2V0" fill="#${dark}"/><path fill="#${leaf}" d="M0-104Q44-9 0-14Q-42-10 0-104"/><path d="M0-94V-13Q40-10 0-94" fill="#${dark}"/></g>`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 220" preserveAspectRatio="xMidYMid slice">
 <defs>${paint('sky',[sky,light,'ffe8ad'])}</defs><path fill="url(#sky)" d="M0 0H800V220H0Z"/>
 <g fill="#fff3c0"><circle cx="505" cy="94" r="66" opacity=".23"/><circle cx="505" cy="94" r="47"/>
 ${repeat(5,i=>`<path transform="translate(${i*195-57} ${38+i*29%56}) scale(.72)" d="M0 0Q8-14 37-12Q83-66 118-19Q147-26 155-10L215 0Z" opacity=".6"/>`)}</g>
 <path fill="#${far}" d="M0 109L90 51 170 115 267 70 420 136 495 120 570 92 591 99 706 49 800 100V210H0Z"/>
 <path fill="#fff0c4" opacity=".7" d="M240 84L267 70 301 85 273 81 264 89 255 83ZM662 68L706 49 751 73 711 61 699 68 697 59Z"/>
 <path fill="#${leaf}" d="M0 98Q167 103 402 153Q650 105 800 89V170H0"/>
 <path fill="#${light}" d="M132 142H800L400 220H0"/>
 ${stage===2?repeat(15,i=>`<path fill="#${dark}" opacity=".8" d="M${540+17*i} 137v-${30+i*49%72}h18V137Z"/>`):''}
 <path fill="#${rock}" d="M0 111Q455 228 800 123V220H0Z"/>
 <path fill="#ffd988" d="M366 220Q579 184 324 154Q537 170 475 220"/>
 ${house(128,154,1.15)}${house(246,157,.76)}${stage===1?house(300,166,1.36):''}
 ${[16,62,80,114,225,629,673,718,745,787].map((x,i)=>trees(x,171+i%4*4,.72+i*19%10/10)).join('')}
 <path fill="#${dark}" d="M0 147Q150 147 381 220H0ZM800 127Q730 145 533 220H800Z"/>
 <g fill="#ffce75">${repeat(57,i=>`<ellipse rx="4" ry="1.8" cx="${i*23%253+(i%2?550:0)}" cy="${183+i*23%37}"/>`)}</g>
 <path fill="none" stroke="#${dark}" stroke-width="3" stroke-linecap="round" d="M354 56q9-2 15 7q3-11 14-14M386 39q6-1 10 4q4-8 10-8M410 62q7-1 12 4q4-7 10-8"/>
 </svg>`
}
