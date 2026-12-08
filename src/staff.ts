import {noteName,type MusicNote} from './music.js';
import {staffPosition} from './library.js';
const NS='http://www.w3.org/2000/svg';
export function renderStaff(container:HTMLElement,notes:readonly MusicNote[],firstIndex=0){
 container.replaceChildren();const limited=notes.slice(0,24);if(!limited.length)return;
 const pos=limited.map(n=>staffPosition(n.midi));const min=Math.min(2,...pos.map(p=>p.step)),max=Math.max(10,...pos.map(p=>p.step)),top=24,stepH=7,base=top+max*stepH,height=(max-min)*stepH+86,width=64+limited.length*62;
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.setAttribute('role','img');svg.setAttribute('aria-label','Repère des hauteurs en clé de sol : '+limited.map(n=>noteName(n.midi)).join(', '));
 const el=(tag:string,a:Record<string,string|number>,content?:string)=>{const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))node.setAttribute(k,String(v));if(content!==undefined)node.textContent=content;svg.append(node);};
 const y=(s:number)=>base-s*stepH;
 for(let s=2;s<=10;s+=2)el('line',{x1:12,x2:width-8,y1:y(s),y2:y(s),stroke:'#9aaec5'});
 el('text',{x:16,y:y(4)+5,fill:'currentColor','font-size':13},'Sol');
 limited.forEach((n,i)=>{const p=pos[i],x=52+62*i,yy=y(p.step);for(let s=0;s>=p.step;s-=2)el('line',{x1:x-13,x2:x+13,y1:y(s),y2:y(s),stroke:'#9aaec5'});for(let s=12;s<=p.step;s+=2)el('line',{x1:x-13,x2:x+13,y1:y(s),y2:y(s),stroke:'#9aaec5'});el('ellipse',{'data-note-id':n.id,cx:x,cy:yy,rx:8,ry:5,fill:'#80a9fd',transform:`rotate(-17 ${x} ${yy})`});if(p.accidental)el('text',{x:x-23,y:yy+4,fill:'currentColor','font-size':16},p.accidental);el('text',{x,y:height-43,fill:'currentColor','text-anchor':'middle','font-size':11},`${firstIndex+i+1}. ${p.fractional?`MIDI ${n.midi}`:noteName(n.midi)}`);el('text',{x,y:height-26,fill:'#9aaec5','text-anchor':'middle','font-size':10},`${n.duration.toFixed(3).replace(/\.?0+$/,'')} t.`);if(n.lyric)el('text',{x,y:height-10,fill:'currentColor','text-anchor':'middle','font-size':10},n.lyric.slice(0,10));});
 container.append(svg);
}
