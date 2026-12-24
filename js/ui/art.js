// Product art for the vending shelves. Drawn for this project. Animated from CSS
// using the an-* classes, so it costs no script time.
import { svg } from './dom.js';

const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 104" class="product">${inner}</svg>`;
const INK = 'stroke="#111C44" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

const ART = {
  // a tin of sea with a flask submarine inside
  deepcut: wrap(`
    <defs><clipPath id="tin"><rect x="22" y="20" width="96" height="78" rx="10"/></clipPath></defs>
    <g clip-path="url(#tin)">
      <rect x="22" y="20" width="96" height="78" fill="#0B3C6E"/>
      <path class="an-wave" d="M-30 36q12-8 24 0t24 0 24 0 24 0 24 0 24 0 24 0V10H-30z" fill="#7FD1E0"/>
      <rect x="22" y="74" width="96" height="26" fill="#07264D"/>
      <g class="an-sub">
        <path d="M46 52h34a10 10 0 0 1 0 20H46z" fill="#F6B91C" ${INK}/>
        <rect x="38" y="54" width="10" height="16" rx="2" fill="#D9382B" ${INK}/>
        <circle cx="74" cy="62" r="5" fill="#BFEAF2" ${INK}/>
        <path d="M58 52v-7h8" fill="none" ${INK}/>
      </g>
      <g fill="#BFEAF2"><circle class="an-bub b1" cx="40" cy="92" r="3"/><circle class="an-bub b2" cx="98" cy="94" r="4"/><circle class="an-bub b3" cx="60" cy="96" r="2.4"/></g>
    </g>
    <rect x="22" y="20" width="96" height="78" rx="10" fill="none" ${INK}/>
    <path d="M18 20h104M18 98h104" ${INK} stroke-width="5"/>`),
  // kitchen scale dial that never quite settles
  closest: wrap(`
    <path d="M34 22h72l-8 14H42z" fill="#D9382B" ${INK}/>
    <path d="M30 98c0-34 14-62 40-62s40 28 40 62z" fill="#F6B91C" ${INK}/>
    <circle cx="70" cy="69" r="23" fill="#FFFDEB" ${INK}/>
    <path d="M70 50v4M51 69h4M85 69h4M57 56l3 3M83 56l-3 3" ${INK} stroke-width="2.4"/>
    <g class="an-needle"><path d="M70 69V53" stroke="#D9382B" stroke-width="4" stroke-linecap="round"/></g>
    <circle cx="70" cy="69" r="4" fill="#111C44"/>`),
  // two snack bars on a see-saw
  higherlower: wrap(`
    <path d="m70 74 13 24H57z" fill="#2440B0" ${INK}/>
    <g class="an-seesaw">
      <path d="M20 74h100" ${INK} stroke-width="6"/>
      <g fill="#D9382B" ${INK}><path d="M24 36h28v35H24z"/><path d="M24 36l4-5 4 5 4-5 4 5 4-5 4 5 4-5v5" fill="#F4F7DC"/></g>
      <path d="M38 62V46m-6 6 6-6 6 6" stroke="#FFFDEB" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <g fill="#1C8C6B" ${INK}><path d="M88 36h28v35H88z"/><path d="M88 36l4-5 4 5 4-5 4 5 4-5 4 5 4-5v5" fill="#F4F7DC"/></g>
      <path d="M102 46v16m-6-6 6 6 6-6" stroke="#FFFDEB" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`),
  // a tape roll feeding out date tabs
  timeline: wrap(`
    <g class="an-tape">
      <path d="M62 82h200v16H62z" fill="#FFFDEB" ${INK}/>
      <path d="M84 82v16M106 82v16M128 82v16M150 82v16M172 82v16" ${INK} stroke-width="2.4"/>
      <g fill="#D9382B"><circle cx="95" cy="90" r="3"/><circle cx="139" cy="90" r="3"/><circle cx="183" cy="90" r="3"/></g>
    </g>
    <circle cx="56" cy="62" r="36" fill="#1C8C6B" ${INK}/>
    <g class="an-spin"><circle cx="56" cy="62" r="24" fill="#FFFDEB" ${INK}/><path d="M56 38v12M56 74v12M32 62h12M68 62h12" ${INK}/></g>
    <circle cx="56" cy="62" r="9" fill="#F6B91C" ${INK}/>`),
  // hanging pallet over a short stack
  stacker: wrap(`
    <g ${INK}>
      <path d="M40 92h60v6H40z" fill="#B7793A"/><path d="M44 72h52v20H44z" fill="#E5A85B"/><path d="M64 72h12v9H64z" fill="#F4F7DC"/>
      <path d="M47 66h50v6H47z" fill="#B7793A"/><path d="M51 48h42v18H51z" fill="#D9382B"/><path d="M51 57h42" stroke="#F4F7DC"/>
    </g>
    <g class="an-crane" ${INK}>
      <path d="M70-10V8M52 22 70 8l18 14" fill="none"/><path d="M48 38h44v5H48z" fill="#B7793A"/><path d="M52 22h36v16H52z" fill="#2440B0"/><path d="M60 22v16M80 22v16" stroke="#F6B91C"/>
    </g>`),
  // two crates sliding into one
  merge: wrap(`
    <path d="M14 98h112" ${INK} stroke-width="5"/>
    <g class="an-left"><rect x="20" y="50" width="44" height="44" rx="4" fill="#E5A85B" ${INK}/><path d="M20 62h44M20 82h44" ${INK} stroke-width="2.4"/></g>
    <g class="an-right"><rect x="76" y="50" width="44" height="44" rx="4" fill="#E5A85B" ${INK}/><path d="M76 62h44M76 82h44" ${INK} stroke-width="2.4"/></g>
    <g class="an-both"><rect x="42" y="38" width="56" height="56" rx="4" fill="#D9382B" ${INK}/><path d="M42 52h56M42 80h56" ${INK} stroke-width="2.4"/><path d="M70 58v16M62 66h16" stroke="#FFFDEB" stroke-width="5" stroke-linecap="round"/></g>`),
};
let uid = 0;
/** Clip ids are made unique so the same product can appear twice on a page. */
export function productArt(id) {
  uid++;
  return svg(ART[id].replace(/stroke-width="3"([^>]*stroke-width=)/g, '$1').replaceAll('tin"', `tin${uid}"`).replaceAll('#tin)', `#tin${uid})`));
}
