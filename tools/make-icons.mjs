// Renders the PNG icons from icons/icon.svg. Needs Playwright. Only run when the art changes.
import { createRequire } from 'node:module'; const require=createRequire(import.meta.url);
const { chromium } = require('playwright'); import { readFileSync } from 'node:fs';
const R=new URL('..', import.meta.url).pathname; const svg=readFileSync(R+'icons/icon.svg','utf8'); const font=readFileSync(R+'fonts/bagel.woff2').toString('base64');
const b=await chromium.launch(); const p=await b.newPage();
const go=async(html,w,h,f,t)=>{await p.setViewportSize({width:w,height:h});await p.setContent(`<style>*{margin:0}svg{display:block}</style>`+html);await p.waitForTimeout(150);await p.screenshot({path:R+'icons/'+f,omitBackground:t})};
for(const n of [192,512]) await go(svg.replace('<svg',`<svg width=${n} height=${n}`),n,n,`icon-${n}.png`,true);
const full=svg.replace('rx="96"','');
await go(full.replace('<svg','<svg width=180 height=180'),180,180,'icon-180.png');
await go(`<body style="background:#BFDCCF"><div style="padding:51px">${full.replace('<svg','<svg width=410 height=410')}</div>`,512,512,'icon-maskable-512.png');
await go(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font})}</style><body style="background:#2440B0"><div style="display:flex;align-items:center;gap:40px;height:630px;padding-left:80px">${svg.replace('<svg','<svg width=430 height=430')}<div style="font:120px/1 B;color:#FFFDEB">Break<br>Room<div style="font-size:40px;line-height:1.2;margin-top:26px;color:#F6B91C">Six quick games<br>for work downtime</div></div></div>`,1200,630,'share.png');
await b.close();
