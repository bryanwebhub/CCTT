(() => {
'use strict';
const ID='matrizEspacios', page=document.getElementById('page-'+ID), q=id=>page.querySelector('#mx'+id);
const days=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const ops=['Impo','Expo'], hour=h=>String(h).padStart(2,'0')+':00';
const header=['Hora',...days.flatMap(d=>ops.map(o=>d+' '+o))];
const blank=()=>[header.slice(),...Array.from({length:24},(_,h)=>[hour(h),...Array(14).fill('')])];
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const mondayFriday=s=>/LUN.*VIER/.test(norm(s));
const dayAliases=['LUN(?:ES)?','MAR(?:TES)?','MIE(?:R(?:COLES)?)?','JUE(?:VES)?','VIE(?:R(?:NES)?)?','SAB(?:ADO)?','DOM(?:INGO)?'];
function dayGroup(value){
 const text=norm(value).replace(/([A-Z])(\d)/g,'$1 $2').replace(/(\d)([A-Z])/g,'$1 $2');
 const range=text.match(new RegExp('\\b('+dayAliases.join('|')+')\\b\\s*(?:A|AL|[-–—])\\s*\\b('+dayAliases.join('|')+')\\b'));
 if(range){
  const from=dayAliases.findIndex(a=>new RegExp('^'+a+'$').test(range[1]));
  const to=dayAliases.findIndex(a=>new RegExp('^'+a+'$').test(range[2]));
  if(from>=0&&to>=from)return days.slice(from,to+1);
 }
 if(mondayFriday(value))return days.slice(0,5);
 return dayAliases.flatMap((a,i)=>new RegExp('\\b'+a+'\\b').test(text)?[days[i]]:[]);
}
function operation(s){return /\bIMP(?:O|ORTACION)?\b/.test(norm(s))?'Impo':/\bEXP(?:O|ORTACION)?\b/.test(norm(s))?'Expo':null}
function hourIndex(value){
 const m=String(value??'').trim().match(/^(\d{1,2})(?::00)?(?:\s*[-–]\s*\d{1,2}:00)?$/);
 return m&&+m[1]<24?+m[1]:-1;
}
function normalizeRows(rows){
 const i=rows.findIndex(row=>row.filter(v=>operation(v)).length>=2);
 if(i<0)throw Error('No se reconocieron las columnas IMP/EXP. Puedes pegar la matriz en la hoja y corregir los encabezados.');
 const columns=[], seen=new Set();let group=[];
 rows[i].forEach((v,c)=>{
  const op=operation(v);if(!op)return;
  const label=[rows[i-1]?.[c],v].filter(Boolean).join(' ');
  const matches=dayGroup(label);
  if(matches.length)group=matches;
  if(!group.length)throw Error('Falta identificar el día del encabezado '+(c+1)+'.');
  for(const d of group){const target=header.indexOf(d+' '+op);if(seen.has(target))throw Error('Se repite '+d+' '+op+'.');columns.push([c,target]);seen.add(target)}
 });
 const out=blank(),hours=new Set();
 for(const row of rows.slice(i+1)){
  const h=hourIndex(row[0]);if(h<0)continue;
  if(hours.has(h))throw Error('La fuente contiene más de una matriz u hora repetida. Selecciona una sola tabla.');
  hours.add(h);for(const [c,t] of columns)out[h+1][t]=String(row[c]??'').trim();
 }
 if(!hours.size)throw Error('No se reconocieron los horarios.');
 return out;
}
let sourceTotals=null,imageNote='';
let data=blank(),anchor=[0,0],end=[0,0],revision=0,batch=null,sourceFile=null,sourceName='',book=null,pdf=null;
const say=t=>q('Status').textContent=t;
function changed(){scheduleMatrixDraft();revision++;batch=null;q('Send').disabled=true;q('Summary').textContent='';updateSums()}
function bounds(){return [Math.min(anchor[0],end[0]),Math.min(anchor[1],end[1]),Math.max(anchor[0],end[0]),Math.max(anchor[1],end[1])]}
function mark(){const [a,b,c,d]=bounds();for(const cell of q('Grid').querySelectorAll('tbody td')){if(cell.dataset.sum)continue;const r=cell.parentNode.rowIndex,k=cell.cellIndex;cell.classList.toggle('sel',a<=r&&r<=c&&b<=k&&k<=d)}}
function columnSums(){const cols=data[0]?.length||0,sums=Array(Math.max(0,cols-1)).fill(0);for(const row of data.slice(1))for(let c=1;c<cols;c++){const v=String(row[c]??'').trim().replace(/,/g,'');if(/^\d+$/.test(v))sums[c-1]+=Number(v)}return sums}
const formatSum=v=>v.toLocaleString('es-MX');
function sumCell(text,key){const td=document.createElement('td');td.className='mx-sum';td.dataset.sum=key;td.textContent=text;td.style.fontWeight='700';td.style.position='static';td.style.background='var(--cctt-theme-card,var(--card))';return td}
function updateSums(){
 const grid=q('Grid');if(!grid.querySelector('[data-sum]'))return;
 const sums=columnSums(),grand=sums.reduce((a,b)=>a+b,0);
 const set=(key,value)=>{const cell=grid.querySelector('[data-sum="'+key+'"]');if(cell)cell.textContent=formatSum(value)};
 sums.forEach((v,i)=>set('col:'+i,v));set('grand',grand);set('grandDay',grand);
 if(sums.length===14)for(let d=0;d<7;d++)set('day:'+d,sums[d*2]+sums[d*2+1]);
}
function render(){
 const body=document.createElement('tbody');
 data.forEach((row,r)=>{const tr=body.insertRow();for(const value of row){const td=tr.insertCell();td.textContent=value;td.tabIndex=-1}tr.append(sumCell(r===0?'Total general':'',r===0?'head':'side:'+r))});
 const sums=columnSums(),grand=sums.reduce((a,b)=>a+b,0),foot=document.createElement('tfoot');
 const sumRow=foot.insertRow();sumRow.append(sumCell('Suma','label'));
 sums.forEach((v,i)=>sumRow.append(sumCell(formatSum(v),'col:'+i)));
 sumRow.append(sumCell(formatSum(grand),'grand'));
 if(sums.length===14){
  const dayRow=foot.insertRow();dayRow.append(sumCell('Total por día','labelDay'));
  for(let d=0;d<7;d++){const td=sumCell(formatSum(sums[d*2]+sums[d*2+1]),'day:'+d);td.colSpan=2;dayRow.append(td)}
  dayRow.append(sumCell(formatSum(grand),'grandDay'));
 }
 q('Grid').replaceChildren(body,foot);mark();
}
function move(r,c,extend=false){end=[Math.max(0,Math.min(data.length-1,r)),Math.max(0,Math.min(data[0].length-1,c))];if(!extend)anchor=end.slice();mark();q('Grid').rows[end[0]].cells[end[1]].focus()}
function edit(cell,initial){cell.contentEditable='true';cell.focus();if(initial!==undefined)cell.textContent=initial;const range=document.createRange();range.selectNodeContents(cell);if(initial!==undefined)range.collapse(false);getSelection().removeAllRanges();getSelection().addRange(range)}
const grid=q('Grid');let dragging=false;
grid.onpointerdown=e=>{const t=e.target.closest('td');if(!t||t.isContentEditable||t.dataset.sum)return;move(t.parentNode.rowIndex,t.cellIndex,e.shiftKey);dragging=true};
grid.onpointerover=e=>{const t=e.target.closest('td');if(dragging&&e.buttons&&t&&!t.dataset.sum)move(t.parentNode.rowIndex,t.cellIndex,true)};
window.addEventListener('pointerup',()=>dragging=false);
grid.ondblclick=e=>{if(e.target.matches('td')&&!e.target.dataset.sum)edit(e.target)};
grid.onfocusout=e=>{const t=e.target;if(t.isContentEditable){t.contentEditable='false';data[t.parentNode.rowIndex][t.cellIndex]=t.textContent.trim();changed()}};
function restoreSelection(a,b,c,d){anchor=[a,b];end=[c,d];mark();q('Grid').rows[c]?.cells[d]?.focus()}
function wipe(){const [a,b,c,d]=bounds();for(let r=a;r<=c;r++)for(let k=b;k<=d;k++)data[r][k]='';changed();render();restoreSelection(a,b,c,d)}
grid.onkeydown=e=>{const t=e.target;if(t.isContentEditable){if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();t.blur();move(end[0]+(e.key==='Enter'?1:0),end[1]+(e.key==='Tab'?1:0))}return}
 const delta={ArrowDown:[1,0],ArrowUp:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Tab:[0,e.shiftKey?-1:1],Enter:[1,0]}[e.key];
 if(delta){e.preventDefault();move(end[0]+delta[0],end[1]+delta[1],e.shiftKey&&e.key!=='Tab')}
 else if(['Backspace','Delete'].includes(e.key)){e.preventDefault();wipe()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();restoreSelection(0,0,data.length-1,data[0].length-1)}
 else if(e.key==='F2'||(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey)){e.preventDefault();edit(t,e.key==='F2'?undefined:e.key)}
};
for(const kind of ['copy','cut'])grid.addEventListener(kind,e=>{if(e.target.isContentEditable||e.target.dataset?.sum)return;const [a,b,c,d]=bounds();e.clipboardData.setData('text/plain',data.slice(a,c+1).map(row=>row.slice(b,d+1).join('\t')).join('\n'));e.preventDefault();if(kind==='cut')wipe()});
grid.onpaste=e=>{
 if(e.target.isContentEditable||e.target.dataset?.sum)return;
 e.preventDefault();
 const text=e.clipboardData.getData('text/plain').replace(/\r/g,'').replace(/\n+$/,'');
 if(!text)return;
 const block=text.split('\n').map(s=>s.split('\t'));
 const width=Math.max(...block.map(r=>r.length));
 for(const row of block)while(row.length<width)row.push('');
 const [a,b,c,d]=bounds();
 const height=Math.max(block.length,c-a+1),cols=Math.max(width,d-b+1);
 let clipped=false;
 for(let i=0;i<height;i++)for(let j=0;j<cols;j++){
  const r=a+i,k=b+j;
  if(r>=data.length||k>=data[0].length){clipped=true;continue}
  const v=block[i%block.length][j%width].trim();
  data[r][k]=/^\d{1,3}(?:[.,]\d{3})+$/.test(v)?v.replace(/[.,]/g,''):v;
 }
 changed();render();
 restoreSelection(a,b,Math.min(a+height-1,data.length-1),Math.min(b+cols-1,data[0].length-1));
 if(clipped)say('El bloque pegado se recortó a los límites de la matriz.');
};
for(const id of ['Row','Col','DelRow','DelCol'])q(id).onclick=()=>{const [r,c]=end;if(id==='Row'&&data.length<300)data.splice(r+1,0,Array(data[0].length).fill(''));if(id==='Col'&&data[0].length<80)data.forEach(row=>row.splice(c+1,0,''));if(id==='DelRow'&&data.length>1)data.splice(r,1);if(id==='DelCol'&&data[0].length>1)data.forEach(row=>row.splice(c,1));changed();anchor=end=[0,0];render()};
const deps={};function lib(key,url){if(window[key])return Promise.resolve(window[key]);return deps[key]??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>resolve(window[key]);s.onerror=()=>{delete deps[key];reject(Error('No se pudo cargar el lector. Revisa la conexión o pega los datos desde Excel.'))};document.head.append(s)})}
function asRows(words){
  
 const lines=[];for(const w of words.sort((a,b)=>a.y-b.y||a.x-b.x)){let line=lines.find(l=>Math.abs(l.y-w.y)<Math.max(3,w.h*.58));if(!line){line={y:w.y,words:[]};lines.push(line)}line.words.push(w)}
 for(const l of lines)l.words.sort((a,b)=>a.x-b.x);
 const idx=lines.findIndex(l=>l.words.filter(w=>operation(w.t)).length>=2);
 if(idx<1)throw Error('No se reconocieron los encabezados. Revisa la resolución de la imagen o pega desde Excel.');
 const centers=lines[idx].words.filter(w=>operation(w.t));const heads=lines.slice(0,idx).reverse().find(l=>l.words.some(w=>days.some(d=>norm(w.t).includes(norm(d)))));
 if(!heads)throw Error('No se reconocieron los días.');
 const dayRow=['Hora'],opRow=['Hora'];for(let i=0;i<centers.length;i++){
 const left=i===0?-Infinity:(centers[i-1].x+centers[i].x)/2;
 const right=i+2>=centers.length?Infinity:(centers[i+1].x+centers[i+2].x)/2;
 dayRow.push(i%2?'':heads.words.filter(w=>w.x>left&&w.x<right).map(w=>w.t).join(' '));opRow.push(centers[i].t)}
 const rows=[dayRow,opRow],edge=centers[0].x-(centers[1].x-centers[0].x)/2;
 for(const l of lines.slice(idx+1)){const label=l.words.filter(w=>w.x<edge).map(w=>w.t).join('');if(hourIndex(label)<0)continue;
 const row=[label,...centers.map((w,i)=>{const left=i?(centers[i-1].x+w.x)/2:edge;const right=i+1<centers.length?(w.x+centers[i+1].x)/2:w.x+(w.x-centers[i-1].x)/2;return l.words.filter(x=>x.x>=left&&x.x<right).map(x=>x.t).join(' ' )})];rows.push(row)}
 return normalizeRows(rows)
}
function detectGrid(p,w,h,expected=0){
 const counts=[new Uint32Array(w),new Uint32Array(h)];
 const diff=(a,b)=>Math.max(Math.abs(p[a]-p[b]),Math.abs(p[a+1]-p[b+1]),Math.abs(p[a+2]-p[b+2]))>26;
 for(let y=1;y<h;y++)for(let x=1;x<w;x++){const i=(y*w+x)*4;if(diff(i,i-4))counts[0][x]++;if(diff(i,i-4*w))counts[1][y]++}
 const axes=counts.map((arr,axis)=>{const groups=[];for(let i=0;i<arr.length;i++)if(arr[i]>(axis?w:h)*.32){const last=groups.at(-1);if(last&&i-last[1]<=3)last[1]=i;else groups.push([i,i])}return groups.filter(([a,b])=>b-a<=4).map(([a,b])=>Math.floor((a+b)/2))});
 function sequences(lines,n){const found=[];for(const x of lines)for(const last of lines){const step=(last-x)/n;if(step<12)continue;const seq=[x];for(let i=1;i<n;i++){const target=x+step*i;const point=lines.find(v=>Math.abs(v-target)<=Math.min(2.5,step*.09));if(point===undefined)break;seq.push(point)}if(seq.length===n)found.push([...seq,last])}return found}
 const xs=expected?sequences(axes[0],expected)[0]:sequences(axes[0],14)[0]||sequences(axes[0],8)[0]||sequences(axes[0],6)[0];
 const ySeqs=sequences(axes[1],25);
 for(const start of axes[1])for(const last of axes[1]){
  const step=(last-start)/24;if(step<12)continue;
  const end=last+step;if(end<h-step*.65||end>h+step*.6)continue;
  const seq=[start];for(let i=1;i<24;i++){const target=start+step*i;const point=axes[1].find(v=>Math.abs(v-target)<=Math.min(2.5,step*.09));if(point===undefined)break;seq.push(point)}
  if(seq.length===24)ySeqs.push([...seq,last,Math.min(h-1,Math.round(end))]);
 }
 const ys=ySeqs.sort((a,b)=>a[0]-b[0]).at(-1);
 if(!xs||!ys)return null;return {xs,ys};
}
 
const digitTemplates={"10:11:07ff803fcfe03fcfe0fe03fcfe007cfe007cf8007cf8007ff8007ff8007cfe007cfe007cfe03fc3fcfe03fcfe007ff80":"0","27:10:f9f0f8f9f0f8fbfdfe3bddee3bddee3b8fce3f8fcf3f8fcf3f8fcf3f8fcf3b8fce3bddee3bddee3bfdfe39f0f839f0f8":"100","26:10:fdf87cfdf87cfffcfe3fdeef3fdeef3f9fcf3f8fc73f8fc73f8fc73f8fc73f9fcf3fdeef3fdeef3ffcfe3df87c3df87c":"100","9:11:07ffe01fe7f81fe7f8ff00fff800fff800fff8001ff8001ff8001ff8001ff800fff800ffff00ff1fe7f81fe7f807ffe0":"0","20:10:3fe3fc3fe3fc7ff7fe7df7df7df7df7dff9f7fef8f7fef8f7fff8f7fff8ff9ff9ff9f7dff9f7df7ff7fe3fe3fc3fe3fc":"80","11:10:0fff800fff803ffffc3fe7fc3fe7fc3f81fcff81ffff81ffff81ffff81ff3f81fc3fe7fc3fe7fc3ffffc0fff800fff80":"0","19:10:fffbf8fffbf8fffffefbff1ffbff1ff3ff1f07df1f07df1f07df1f07df1f0f9f1f0f9f1f0f9f1f0f07fe1f03f81f03f8":"70","19:10:03c3ff03c3ff07c3ff0f83c00f83c01f03fe7ce3ff7ce3ff7ce01f7ce01ffffc0fffff1fffff1f00e7ff00e7fe00e7fe":"45","19:10:7fc3f87fc3f8ffe7fefbe7dffbe7dffbff1f7fff0f7fff0fffff0fffff0ff8ff1ff8ffdff8ffdfffe7fe7fc3f87fc3f8":"80","20:10:7fc7f07fc7f0ffeffefbefbefbefbefbef1e7fff1f7fff1fffff1fffff1ff9ff1ef9ffbef9ffbeffeffe7fc7f07fc7f0":"80","19:10:1fc7fe1fc7fe7fe7fef8ffc0f8ffc0f8fff8fffffefffffe7ff83f7ff83f00f81f13e71f13e71f7fe7fe7fc7f87fc7f8":"95","21:10:0383f80383f80787fe1f07be1f07be3e071e7ddf1f7ddf1f7ddf1f7ddf1fffff1effffbeffffbe01c7fe01c3f801c3f8":"40","19:10:7fe3f87fe3f87fe7fe781f1f781f1f7fdf1f7fff1f7fff1f03ff1f03ff1f00ff1f73ff1f73ff1fffe7feffc3f8ffc3f8":"50","19:10:ffe3f8ffe3f8ffe7fe07df1f07df1f0f9f1f1fdf1f1fdf1f1fff1f1fff1f03ff1ff3ff1ff3ff1fffe7feffc3f8ffc3f8":"30","19:10:ffe3f8ffe3f8ffe7fef3ff1ff3ff1ff7df1f07df1f07df1f079f1f079f1f0f9f1f0f9f1f0f9f1f1f07fe1f03f81f03f8":"70","18:10:7fe7ff7fe7fffff7ff79f78079f78000f7fe01f7ff01f7ff07e01f07e01f0f800f1f071f1f071f7fffff7ffffe7ffffe":"25","15:10:3fe3ff3fe3fffffffffcfc3ffcfc3ffcfc3fffff3fffff3f3ffc3f3ffc3f00fc3f23fc3f23fc3ffff83fffe03fffe03f":"91","16:10:ff8ff8ff8ff8ffbffc1fbf3f1fbf3f1ffe3f1ffe1f1ffe1f1ffe1f1ffe1f1ffe3f1fbf3f1fbf3f1fbffc1f8ff81f8ff8":"10","19:10:ffe3f8ffe3f8ffe7fe07df3e07df3e0f9f1f1fdf1f1fdf1f1fff1f1fff1f03ff1ff3ff3ef3ff3effe7feffc3f8ffc3f8":"30","19:10:7f83f87f83f8ffe7fefbe7dffbe7dffbff1fffff0fffff0f7fff0f7fff0f03ff1f67e7df67e7dfffc7feff83f8ff83f8":"90","19:10:1fe3fe1fe3fe7fe3fe78ffc078ffc07cfff87fe7fe7fe7fe7ff83f7ff83ff8f81ff8ff1ff8ff1f7ffffe1fe7f81fe7f8":"85","25:10:fcf9fefcf9fefdfdfe3fcfe03fcfe03fcffc3fcffe3fcffe3fce1f3fce1f3fce0f3fcfcf3fcfcf3dfdfe3cf9fc3cf9fc":"105","34:12:f0fffff0fffff0ffff7039f07071fe7079ff7079ff7079c7701dc3779df7779df777f9ff77f9fe060000060000060000":"1315","39:12:f0679ef0c7bef0c7be70ce3671cfb371ffb371ffb373f1f373f9f37ffdf67ffdf67c7fbe7c7f9e0c00000c00000c0000":"1450","25:10:3ffcfe3ffcfe7ffdfef81dcff81dcfff1defff9dfeff9dfeffddffffddfff3dfcff3dfcff3dfcf7f9dff3f1cfe3f1cfe":"618","39:12:f06fbcf0cfbef0cfbe71ce3671cfb271fff371fff373f1f373f9f27ffdf67ffdf67c7fbe7c7fbc0c00000c00000c0000":"1450","38:12:f1e79ef3fffef3fffe73bdf773b9f773f9f773f9f771f9b7703f377d77377d77377dfffe7defde0c00000c00000c0000":"1920","9:10:1ffff81ffff81ffff81fe0001fe0001fffe01ffff81ffff80007ff0007ff0007ffff07ffff07fffffff8ffffe0ffffe0":"5","18:10:fff1f8fff1f8ffe7fe07ef9f07ef9f0f8f8f1fef0f1fef0f0fff0f0fff0f01ff8f71ff9f71ff9fffe7feffe1f8ffe1f8":"30","9:10:1ffff81ffff8fffff8ffe000ffe000ffffe0fffff8fffff8001fff001fff0007ffff07f8ff07f8fffff8ffffe0ffffe0":"5","18:10:ffe7f8ffe7f8ffeffe07ef9f07ef9f0f9f1f1fff1f1fff1f1fff1f1fff1f01ff1ff1ff9ff1ff9fffeffeff87f8ff87f8":"30","18:10:ffe1f8ffe1f8ffe7fe07ef9f07ef9f0f8f8f1fef0f1fef0f1fef0f1fef0f01ff8ff1ff9ff1ff9fffe7feff81f8ff81f8":"30","9:10:fffff8fffff8fffff8ffe000ffe000ffffe0fffff8fffff8001ff8001ff80007ffff1ff8ff1ff8fffff8ffffe0ffffe0":"5","18:10:ffe7f8ffe7f8ffeffe0f8f9e0f8f9e1f1f1f1f9f1f1f9f1f1fff1f1fff1f01ff1fe1ef9ee1ef9effeffeff87f8ff87f8":"30","19:10:7fe3f87fe3f87fe7fe07df3e07df3e0f9f1e0fdf1f0fdf1f0fff1f0fff1f00ff1e73ff3e73ff3effe7fe7fc3f87fc3f8":"30","9:11:07ffe01fe7f81fe7f81f00ffff001fff001fff001fff001fff001fff001fff001fff001f1f00ff1fe7f81fe7f807ffe0":"0","19:10:7fe3f87fe3f87fe7fe07c7de07c7de0f9f1f0fdf1f0fdf1f0fff1f0fff1f00ff1f73e7de73e7deffe7fe7fc3f87fc3f8":"30","9:10:07ffe007ffe01ffff8ffe7ffffe7ffffe0ffff00ffff00ffff00ffff00ffffe0ffffe7ffffe7ff1ffff807ffe007ffe0":"0","10:10:07ffe007ffe03ffffc3ff3ff3ff3ffffc3ffffc3ffffc3ffffc3ffffc3ffffc3ff3ff3ff3ff3ff3ffffc07ffe007ffe0":"0","10:10:07ffe007ffe03ffffc3ff3fc3ff3fcffc3ffffc3ffffc3ffffc3ffffc3ffffc3ff3ff3fc3ff3fc3ffffc07ffe007ffe0":"0","10:10:07ffe007ffe03ffffcffcffcffcffcffc3fcffc3ffffc3ffffc3ffffc3ffffc3fcffcffcffcffc3ffffc07ffe007ffe0":"0","18:10:7f81f87f81f8ffe7fe71ff9f71ff9f01ff8f07ef0f07ef0f0fef0f0fef0f1f8f8f7f0f9f7f0f9ffff7fefff1f8fff1f8":"20","16:10:ff8ff8ff8ff8ffbffc1fbf3c1fbf3c1ffe3f1ffe3f1ffe3f1ffe3f1ffe3f1ffe3f1fbf3c1fbf3c1fbffc1f8ff81f8ff8":"10","18:10:7f87f87f87f8ffeffe71ff9f71ff9f01ff1f07ff1f07ff1f0fff1f0fff1f1f9f1f7e0f9f7e0f9ffffffefff7f8fff7f8":"20","16:10:ff8ff8ff8ff8ffbffc1ffefc1ffefc1ffe3c1ffe3f1ffe3f1ffe3f1ffe3f1ffe3c1ffefc1ffefc1fbffc1f8ff81f8ff8":"10","18:10:7f87f87f87f8ffeffe71ff9f71ff9f01ff1f07ff1f07ff1f0fff1f0fff1f1f9f1f7f0f9f7f0f9ffffffefff7f8fff7f8":"20","19:10:1fc3f81fc3f8ffe7fe7be7de7be7de00ff1f03ff1f03ff1f07df1f07df1f0f9f1f1f07de1f07de7ffffe7ffbf87ffbf8":"20","15:10:ff07f8ff07f8ff1ffc1f3f3f1f3f3f1f3f1f1f3c1f1f3c1f1f3c1f1f3c1f1f3f1f1f3f3f1f3f3f1f1ffc1f07f81f07f8":"10","15:10:ffdffcffdffcfffffc1fff001fff001ffff81ffffc1ffffc1fc0ff1fc0ff1fc03f1ffc3c1ffc3c1ffffc1ffff81ffff8":"15","15:10:ff3ffcff3ffcff3ffc1f3f001f3f001f3ff81f3ffc1f3ffc1f00fc1f00fc1f003f1f3cfc1f3cfc1f3ffc1f3ff81f3ff8":"15","15:10:ffdfffffdfffffdfff1fdf001fdf001fdffc1fdfff1fdfff1fc03f1fc03f1fc03f1fdc3f1fdc3f1fffff1fdffc1fdffc":"15","18:10:fffffefffffeffeffe07ef8007ef800f8ff81feffe1feffe0ff07e0ff07e01f01f71ff7e71ff7efffffeffeff8ffeff8":"35","9:10:1fffff1fffff1fffff1fe0001fe0001ffff81fffff1fffff0007ff0007ff0007ff1f07ff1f07ffffffff1ffff81ffff8":"5","17:10:ffe7feffe7feffe7fe03e78003e7800fc7f81fe7fe1fe7fe1fe03f1fe03f01f83ff1ff3ff1ff3ffffffeffdff8ffdff8":"35","17:10:ffe7feffe7fefffffe0fdf800fdf801f1ff81fdffe1fdffe1fe07f1fe07f01e03fe1ff3ee1ff3efffffeffdff8ffdff8":"35","18:10:7ff7fe7ff7fe7ffffe07ef8007ef800f8ff80feffe0feffe0ff07f0ff07f00f01f71ff1e71ff1efffffe7feff87feff8":"35","17:10:ffe7feffe7feffe7fe0fc7800fc7801f07f81fc7fe1fc7fe1fe03f1fe03f01e03fe1ff3fe1ff3ffffffeffdff8ffdff8":"35","10:11:07ffe03fc3fc3fc3fc3e007c3e007c3e007cfe007ffe007ffe007ffe007f3e007c3e007c3e007c3fc3fc3fc3fc07ffe0":"0","18:10:1fe7fe1fe7fefff7fe79f78079f78000f7f801f7fe01f7fe07e01f07e01f0f801f1f0f1f1f0f1f7ffffe7ffff87ffff8":"25","18:10:7fe7fe7fe7fefffffe79ff8079ff8001fff801fffe01fffe07e07f07e07f0f801f1f0f1e1f0f1e7ffffe7ffff87ffff8":"25","9:11:07ffe01fe7f81fe7f8ff00ffff00ffff00fff8001ff8001ff8001ff8001fff00ffff00ffff00ff1fe7f81fe7f807ffe0":"0","10:11:07ffe007c3fc07c3fc3fc07c3e007f3e007f3e007ffe007ffe007f3e007f3e007f3e007f3fc07c07c3fc07c3fc07ffe0":"0","29:10:1e7c7c1e7c7c1efe7e3cefee3cefee38efe636ffe736ffe7767fe7767fe7ff8fe6ffceeeffceee0efe7e0efc7c0efc7c":"490","28:10:7f1e7c7f1e7c7f3cfe6038f76038f77e79e77f7fe77f7fe70fefe70fefe70fffe76ffff76ffff7ff0efe7e0e7c7e0e7c":"540","27:10:0e7c7e0e7c7e1cfe7e38ff7038ff7030ff7c7fff7e7fff7eff7f0fff7f0fff8f0fffefefffefef0f7efe0f7cfc0f7cfc":"495","28:10:7e1e7c7e1e7c7e3cfe6078f66078f67c71e77e7fe77e7fe70fefe70fefe70fffe7effff6effff6fe0efefc0e7cfc0e7c":"540","28:10:7f1e7c7f1e7c7f3cfe6078f76078f77e71e77f7fe77f7fe70fefe70fefe70fffe76ffff76ffff7ff0efe7e0e7c7e0e7c":"540","27:10:0e7e7e0e7e7e1c7f7e38ff7038ff7030ff7c7ffffe7ffffeff7f8fff7f8fff870fffafefffafef0f7efe0f7cfc0f7cfc":"495","28:10:7f1e7c7f1e7c7f3cfe6078f66078f67e71e77f7fe77f7fe70fefe70fefe70fffe76ffff66ffff6ff0efe7e0e7c7e0e7c":"540","28:10:1e7e7e1e7e7e1e7efe1c77f01c77f03877fc377ffe377ffe777f0f777f0fff8707ffe7e6ffe7e60f7efe0f7efc0f7efc":"495","28:10:7e3c7c7e3c7c7e3cfe6078f66078f67c71e77e6fe77e6fe70fefe70fefe70fffe7effff6effff6fe1efefc1e7cfc1e7c":"540","23:10:7ffeff7ffefffffeff77bee077bee007befe07beff07beff0f3e0f0f3e0f1e3e0f3c3ecf3c3ecf7fbfff7fbefe7fbefe":"215","27:10:7e3f7c7e3f7c7e7efe70f0ff70f0ff7cffef7effef7effef0fffef0fffef0ff7efefffffeffffffe7ffefc3e7cfc3e7c":"560","15:10:ffdffcffdffcffdffc1fdf001fdf001fdff81fdffc1fdffc1fc03f1fc03f1fc03f1ffc3f1ffc3f1ffffc1ffff81ffff8":"15","27:10:ff7c7cff7c7cfffefeff6fffff6fffef0fef0e0fef0e0fef0e1fef0e1fef1c3def1c70ff1c70ff18fffe38ff7c38ff7c":"720","6:10:0ffff00ffff00f00ffff00ffff00ffff00ffff00ffff00ffff00ffff00ffff00ffff00ffff00ff0f00ff0ffff00ffff0":"0","19:10:181c0e181c0ef87c3ef87c3ef87c3e181c0e181c0e181c0e181c0e181c0e181c0e181c0e181c0e181c0efc7e3ffc7e3f":"111","19:10:187c3e187c3ef8c637f8c6e7f8c6e71806e71806e71806e7181ce7181ce71838e71860e71860e718c037fcfe3efcfe3e":"120","19:10:187c3e187c3ef8c637f8c6e7f8c6e71806e7183ce7183ce71806e71806e71802e718c2e718c2e718c637fc7c3efc7c3e":"130","6:10:0ffff00ffff0ff00ffff00ffff00ff0000ff00fff000fff00000ff0000ff00000fff000fff000fff00ff0ffff00ffff0":"3","13:10:ffe1fcffe1fc01e18f01e78f01e78f01878f03878f03878f03878f03878f02078f0e078f0e078f0e018f3c01fc3c01fc":"70","13:10:3f81fc3f81fcfde1cff0078ff0078ff0078fffe78fffe78ff1e78ff1e78ff0678ff0678ff0678ffde1cf3f81fc3f81fc":"60","13:10:3f81fc3f81fcf1e18ff1e78ff1e78ff0678ff1e78ff1e78f3fe78f3fe78f00678f01e78f01e78ff1e18f3f81fc3f81fc":"90","12:10:0c03fc0c03fc3c030ffc0f0ffc0f0f0c0f0f0c0f030c0f030c0f030c0f030c0f0f0c0f0f0c0f0f0c030fffc3fcffc3fc":"10","13:10:3f81fc3f81fcf1e18ff1e78ff1e78ff0678ff1ff8ff1ff8f3fe78f3fe78f00678f01e78f01e78ff1e18f3f81fc3f81fc":"90","19:10:107c3e107c3e704627f0c6e7f0c6e71006e7103ce1103ce11006e11006e11002e710c2e710c2e710c627fc7c3efc7c3e":"130","13:10:3f81fc3f81fcf1e18ff1e78ff1e78f01e78f0f878f0f878f01e78f01e78f00678ff0678ff0678ff1e18f3f81fc3f81fc":"30","19:10:107c3e107c3ef0c627f0c6e7f0c6e71006e7103ce7103ce71006e71006e71002e710c2e710c2e710c627fc7c3efc7c3e":"130","13:10:3f81fc3f81fcf1e18ff0078ff0078ff0078fff878fff878ff1e78ff1e78ff0678ff0678ff0678ff1e18f3f81fc3f81fc":"60","6:10:ffffffffffff00000f0000ff0000ff0000f0000ff0000ff0000ff0000ff0000f0000ff0000ff0000ff0000f00000f000":"7","6:10:ffffffffffff0000ff0000ff0000ff0000f0000ff0000ff0000ff0000ff0000f0000ff0000ff0000ff000ff0000ff000":"7","13:10:3fe1fc3fe1fc30018f30078f30078f3f878ff1e78ff1e78f01e78f01e78f01e78ff1e78ff1e78ff1e18f3f81fc3f81fc":"50","13:10:3f81fc3f81fc31e18ff0078ff0078ff0078fff8783ff8783f1e783f1e783f0678ff0678ff0678f31e18f3f81fc3f81fc":"60","13:10:3f81fc3f81fc31e18ff0678ff0678f31e78f3f87833f8783f1e783f1e783f0678ff0678ff0678ff1e18f3f81fc3f81fc":"80","13:10:0e00700e00703f81fcf1e18cf1e18cf0078fff878fff878fffe78fffe78ff1e78ff1e18cf1e18c3f81fc0e00700e0070":"60","6:10:0fffff0fffff0f00000f00000f00000ffff0ff00ffff00ff0000ff0000ff0000ffff00ffff00ffff00ff0ffff00ffff0":"5","13:10:3f81fc3f81fcf1e1cff1e78ff1e78ff0678ff1ff8ff1ff8f3fe78f3fe78f00678f01e78f01e78ff1e1cf3f81fc3f81fc":"90","19:10:181c3f181c3ff87c20f87c20f87c20181c3e181ce7181ce7181c07181c07181c07181ce7181ce7181ce7fc7e3efc7e3e":"115","19:10:187c3f187c3ff8c620f8c620f8c62018063e183ce7183ce718060718060718020718c2e718c2e718c6e7fc7c3efc7c3e":"135","6:10:0ffff00ffff0ff00ffff00ffff00ff0000ff0000ff0000ff000ff0000ff000ff000ff0000ff000ff0000ffffffffffff":"2","13:10:3f81fc3f81fcf1e18ff1e78ff1e78f01e78f01e78f01e78f03878f03878f0e078f3c078f3c078ff0018fffe1fcffe1fc":"20","13:10:ffe070ffe070c1e1fc01818c01818c01878f03878f03878f02078f02078f0e078f0e018c0e018c0c01fc3c00703c0070":"70","30:12:2033cee033dfe033dfe0325b6073db6073df6073df60f34f60fa4360fa5b60fa5bf233dffa33ce020000020000000000":"1489","30:12:207bcee073cfe073cfe0425f60705b6078db6078db6018db6019db60db9f60db9ff2fbcffa73ce020000020000000000":"1520","20:10:7c3c3e7c3c3efe3f3fc6e763c6e763c6073ffe0f3efe0f3e7e0c737e0c73061c63c63863c63863feff7f7cff3e7cff3e":"928","30:12:2073cfe07bcee07bcee0db4c60c20e60f3cf60f3cf60fbc360da4360da5b60da5bf27bdffa73ce020000020000000000":"1665","13:10:3f81fc3f81fcffe1fff1e78ff1e78ff1e00fffe03fffe03f3fe03c3fe03c01e07cf1e1f0f1e1f0ffe7ff3f87ff3f87ff":"92","31:12:7011ce7871ef7871efd8727f18307b3830fb3830fb3030db1831dbd8319fd8319ffb7bef737fee010000010000020000":"3120"};
function knownDigits(pixels,w,h){
 let left=w,right=-1,top=h,bottom=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4]===0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
 if(right<left)return null;const width=right-left+1,height=bottom-top+1;let key=width+':'+height+':';
 for(let j=0;j<16;j++){let bits=0;for(let k=0;k<24;k++){const y=top+Math.floor((j+.5)*height/16),x=left+Math.floor((k+.5)*width/24);bits=bits*2+Number(pixels[(y*w+x)*4]===0)}key+=bits.toString(16).padStart(6,'0')}
 return digitTemplates[key]??null;
}
async function gridRead(getWorker,canvas,expected=0,dayIndex=0){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,src=ctx.getImageData(0,0,w,h);
 const found=detectGrid(src.data,w,h,expected);if(!found)return null;
 const {xs,ys}=found,n=xs.length-1;
 const cells=[];
 for(let r=0;r<25;r++){cells.push([]);
  for(let c=0;c<n;c++){
   const x=xs[c]+3,y=ys[r]+2,width=xs[c+1]-x-2,height=ys[r+1]-y-2;
   if(width<4||height<4)return null;
   const block=ctx.getImageData(x,y,width,height),pixels=block.data,hist=new Uint32Array(256),colors=new Map();
   for(let i=0;i<pixels.length;i+=4){
    hist[Math.round((pixels[i]*3+pixels[i+1]*6+pixels[i+2])/10)]++;
    const key=(pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2];colors.set(key,(colors.get(key)||0)+1);
   }
   const bg=hist.indexOf(Math.max(...hist));
   const knownPixels=new Uint8ClampedArray(pixels);
   for(let i=0;i<knownPixels.length;i+=4){const gray=(knownPixels[i]*3+knownPixels[i+1]*6+knownPixels[i+2])/10;knownPixels[i]=knownPixels[i+1]=knownPixels[i+2]=Math.abs(bg-gray)>50?0:255}
   const known=knownDigits(knownPixels,width,height);
   let bgColor=0,bgCount=-1;
   for(const [key,count] of colors)if(count>bgCount){bgCount=count;bgColor=key}
   const br=bgColor>>16&255,bgc=bgColor>>8&255,bb=bgColor&255;
   const ink=new Uint8Array(width*height);
   for(let i=0;i<width*height;i++)
    ink[i]=Math.max(Math.abs(pixels[i*4]-br),Math.abs(pixels[i*4+1]-bgc),Math.abs(pixels[i*4+2]-bb))>90?1:0;
   const seen=new Uint8Array(width*height),keep=new Uint8Array(width*height);
   for(let i=0;i<width*height;i++){
    if(!ink[i]||seen[i])continue;
    const stack=[i],pts=[];seen[i]=1;
    let minx=width,maxx=0,miny=height,maxy=0;
    while(stack.length){
     const p=stack.pop(),px=p%width,py=(p/width)|0;pts.push(p);
     minx=Math.min(minx,px);maxx=Math.max(maxx,px);miny=Math.min(miny,py);maxy=Math.max(maxy,py);
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const nx=px+dx,ny=py+dy;
      if(nx<0||ny<0||nx>=width||ny>=height)continue;
      const q=ny*width+nx;
      if(ink[q]&&!seen[q]){seen[q]=1;stack.push(q)}
     }
    }
    const cw=maxx-minx+1,ch=maxy-miny+1;
    if(ch>=4&&pts.length>=5&&!(ch<=3&&cw>12))for(const p of pts)keep[p]=1;
   }
   let minx=width,maxx=-1,miny=height,maxy=-1;
   for(let j=0;j<height;j++)for(let i=0;i<width;i++)if(keep[j*width+i]){
    minx=Math.min(minx,i);maxx=Math.max(maxx,i);miny=Math.min(miny,j);maxy=Math.max(maxy,j);
   }
   if(maxx<0){cells[r].push({known,dc:0});continue}
   const bw=maxx-minx+1,bh=maxy-miny+1;
   const dc=Math.max(1,Math.round((bw+2)/(9*bh/12)));
   cells[r].push({known,dc,pixels,width,height,keep,minx,miny,bw,bh,br,bgc,bb});
  }
 }
 const inkCells=cells.flat().filter(cell=>cell.dc);
 if(inkCells.length){
  const ratios=[...new Set(inkCells.map(cell=>cell.bw/cell.bh))].sort((a,b)=>a-b);
  const clusters=[];
  for(const ratio of ratios){
   const last=clusters.at(-1);
   if(last&&ratio-last.at(-1)<=.24)last.push(ratio);else clusters.push([ratio]);
  }
  const centers=clusters.map(cluster=>{
   const values=inkCells.map(cell=>cell.bw/cell.bh).filter(ratio=>cluster.includes(ratio)).sort((a,b)=>a-b);
   return values[Math.floor(values.length/2)];
  });
  let count=centers[0]<=1.02?1:centers[0]<=1.72?2:centers[0]<=2.38?3:4;
  const counts=centers.map((center,i)=>{
   if(i)count+=Math.max(1,Math.round((center-centers[i-1])/.72));
   return count;
  });
  for(const cell of inkCells){
   const ratio=cell.bw/cell.bh;
   const index=clusters.findIndex(cluster=>cluster.includes(ratio));
   cell.dc=cell.known!==null?cell.known.replace(/,/g,'').length:counts[index];
  }
 }
 const columns=n===2?Array.from({length:14},(_,i)=>i===dayIndex*2?0:i===dayIndex*2+1?1:-1):n===6?[0,1,0,1,0,1,0,1,0,1,2,3,4,5]:n===8?[0,1,0,1,0,1,0,1,2,3,4,5,6,7]:Array.from({length:14},(_,i)=>i);
 function finish(text){
  if(n===7){
   const table=[['Hora',...days],...Array.from({length:24},(_,r)=>[hour(r),...text[r]])];
   const totals=text[24].map(v=>v.replace(/,/g,''));
   const sums=days.map((_,c)=>text.slice(0,24).reduce((sum,row)=>sum+(/^\d+$/.test(row[c])?Number(row[c]):0),0));
   return {table,totals,sums,metric:'PIS Necesarios'};
  }
  const table=blank();for(let r=0;r<24;r++)columns.forEach((c,i)=>{if(c>=0)table[r+1][i+1]=text[r][c]});
  const totals=columns.map(c=>c<0?'':text[24][c].replace(/,/g,''));
  return {table,totals};
 }
 if(cells.every(row=>row.every(cell=>cell.known!==null)))
  return finish(cells.map(row=>row.map(cell=>cell.known)));
 function cellCanvas(cell,contrast,gap,digits=cell.dc,invert=false){
  const {pixels,width,keep,minx,miny,bw,bh,br,bgc,bb}=cell;
  const base=document.createElement('canvas');base.width=bw+4;base.height=bh+4;
  const bctx=base.getContext('2d'),image=bctx.createImageData(bw+4,bh+4);
  image.data.fill(invert?0:255);
  for(let i=3;i<image.data.length;i+=4)image.data[i]=255;
  for(let j=0;j<bh;j++)for(let i=0;i<bw;i++){
   const s=((miny+j)*width+minx+i)*4,d=((j+2)*(bw+4)+i+2)*4;
   const dist=Math.max(Math.abs(pixels[s]-br),Math.abs(pixels[s+1]-bgc),Math.abs(pixels[s+2]-bb));
   const gray=invert?Math.min(255,Math.round(dist*contrast)):Math.max(0,255-Math.round(dist*contrast));
   image.data[d]=image.data[d+1]=image.data[d+2]=gray;image.data[d+3]=255;
  }
  bctx.putImageData(image,0,0);
  if(!gap||digits<2)return base;
  const proj=new Array(bw).fill(0);
  for(let i=0;i<bw;i++)for(let j=0;j<bh-2;j++)if(keep[(miny+j)*width+minx+i])proj[i]++;
  const bounds=[0];
  for(let i=1;i<digits;i++){
   const target=Math.round(i*bw/digits);let best=target,bestScore=Infinity;
   for(let x=Math.max(bounds.at(-1)+3,target-3);x<=Math.min(bw-3,target+3);x++){
    const score=proj[x]+Math.abs(x-target)*.6;
    if(score<bestScore){bestScore=score;best=x}
   }
   bounds.push(best);
  }
  bounds.push(bw);
  const out=document.createElement('canvas');
  out.width=bw+gap*(digits-1)+4;out.height=bh+4;
  const octx=out.getContext('2d');octx.fillStyle=invert?'black':'white';octx.fillRect(0,0,out.width,out.height);
  let ox=2;
  for(let i=0;i<digits;i++){
   const sw=bounds[i+1]-bounds[i];
   octx.drawImage(base,bounds[i]+2,2,sw,bh,ox,2,sw,bh);
   ox+=sw+gap;
  }
  return out;
 }
 const worker=await getWorker();
 await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'0123456789,'});
 const cleanRead=v=>String(v??'').replace(/[.,]/g,'').replace(/^0+(?=\d)/,'');
 const configs=expected===7?[
  {cw:336,ch:138,digitH:64,contrast:1.6,gap:5},
  {cw:336,ch:138,digitH:64,contrast:1,gap:8},
  {cw:448,ch:184,digitH:80,contrast:.75,gap:8},
  {cw:336,ch:138,digitH:48,contrast:2.5,gap:5},
  {cw:448,ch:184,digitH:96,contrast:.55,gap:12},
  {cw:224,ch:92,digitH:36,contrast:1,gap:5},
  {cw:336,ch:138,digitH:32,contrast:1.6,gap:3},
  {cw:448,ch:184,digitH:96,contrast:1.6,gap:16},
  {cw:336,ch:138,digitH:64,contrast:.35,gap:5},
  {cw:336,ch:138,digitH:64,contrast:3.5,gap:8}
 ]:[
  {cw:448,ch:184,digitH:80,contrast:1.6,gap:0},
  {cw:336,ch:138,digitH:64,contrast:2.5,gap:0},
  {cw:336,ch:138,digitH:64,contrast:1,gap:0},
  {cw:336,ch:138,digitH:64,contrast:.55,gap:0},
  {cw:224,ch:92,digitH:36,contrast:1.6,gap:0},
  {cw:336,ch:138,digitH:64,contrast:1.6,gap:5}
 ];
 const passes=[];let perfectPass=false;
 for(const config of configs){
  const {cw,ch,digitH,contrast,gap}=config;
  const sheet=document.createElement('canvas');sheet.width=cw*n;sheet.height=ch*25;
  const out=sheet.getContext('2d');out.fillStyle='white';out.fillRect(0,0,sheet.width,sheet.height);
  for(let r=0;r<25;r++)for(let c=0;c<n;c++){
   const cell=cells[r][c];if(!cell.dc)continue;
   const tile=cellCanvas(cell,contrast,gap);
   const scale=Math.min(digitH/tile.height,(cw-24)/tile.width);
   const nw=Math.max(1,Math.round(tile.width*scale)),nh=Math.max(1,Math.round(tile.height*scale));
   out.drawImage(tile,c*cw+(cw-nw)/2,r*ch+(ch-nh)/2,nw,nh);
  }
  const {data:result}=await worker.recognize(sheet);
  const text=Array.from({length:25},()=>Array(n).fill(''));
  const conf=Array.from({length:25},()=>Array(n).fill(0));
  for(const word of result.words){
   const {x0,x1,y0,y1}=word.bbox;
   const c=Math.floor((x0+x1)/(2*cw)),r=Math.floor((y0+y1)/(2*ch));
   if(r>=25||c>=n)continue;
   text[r][c]+=word.text.trim();
   conf[r][c]=Math.max(conf[r][c],word.confidence);
  }
  passes.push({text,conf});
  if(passes.length===2){
   const units=[];
   for(let r=0;r<25;r++)for(let c=0;c<n;c++){
    const cell=cells[r][c];if(!cell.dc)continue;
    if(cell.known!==null){units.push(cell.bw/cell.bh/cell.known.replace(/,/g,'').length);continue}
    let best='',bestConf=0;
    for(const pass of passes){
     const v=cleanRead(pass.text[r][c]);
     if(/^\d+$/.test(v)&&pass.conf[r][c]>bestConf){best=v;bestConf=pass.conf[r][c]}
    }
    if(best&&bestConf>=75){const unit=cell.bw/cell.bh/best.length;if(unit>=.35&&unit<=1.1)units.push(unit)}
   }
   if(units.length>=20){
    units.sort((a,b)=>a-b);
    const unit=units[Math.floor(units.length/2)];
    if(unit>=.4&&unit<=.95)for(const cell of inkCells)
     if(cell.known===null)cell.dc=Math.max(1,Math.min(6,Math.round(cell.bw/cell.bh/unit)));
   }
  }
  const perfect=cells.every((row,r)=>row.every((cell,c)=>
   cell.known!==null||!cell.dc||text[r][c].replace(/,/g,'').length===cell.dc))&&
   Array.from({length:n},(_,c)=>{
    const total=cells[24][c].known??text[24][c].replace(/,/g,'');
    if(!/^\d+$/.test(total))return false;
    const sum=cells.slice(0,24).reduce((s,row,r)=>{
     const v=row[c].known??text[r][c].replace(/,/g,'');
     return s+(/^\d+$/.test(v)?Number(v):0);
    },0);
    return sum===Number(total);
   }).every(Boolean);
  if(perfect){perfectPass=true;break}
 }
 function readingEvidence(r,c){
  const cell=cells[r][c],map=new Map();
  for(const pass of passes){
   const v=cleanRead(pass.text[r][c]);
   if(!/^\d+$/.test(v)||v.length>cell.dc+1)continue;
   const t=map.get(v)||{v,votes:0,conf:0};
   t.votes++;t.conf+=Math.round(pass.conf[r][c]);map.set(v,t);
  }
  const entries=[...map.values()].map(t=>({...t,score:t.votes*100+t.conf-(t.v.length===cell.dc?0:340)}))
   .sort((a,b)=>b.score-a.score||b.votes-a.votes||b.conf-a.conf);
  return {entries,top:entries[0]||null,margin:entries.length?entries[0].score-(entries[1]?.score||0):0};
 }
 function bodyEstimate(c){
  let sum=0,strong=0,weak=0;
  for(let r=0;r<24;r++){
   const cell=cells[r][c];
   if(cell.known!==null){sum+=Number(cell.known.replace(/,/g,''));strong++;continue}
   if(!cell.dc){weak++;continue}
   const {top,margin}=readingEvidence(r,c);
   if(top&&top.v.length===cell.dc&&top.votes>=3&&margin>=150)strong++;else weak++;
   sum+=top?Number(top.v):0;
  }
  return {sum,strong,weak};
 }
 for(let c=0;c<n;c++){
  const cell=cells[24][c];if(cell.known!==null||!cell.dc)continue;
  const readings=passes.map(p=>p.text[24][c].trim());
  const hits=readings.filter(v=>/^\d{1,3}[.,]\d{3}$/.test(v));
  if(hits.length>=2)cell.dc=hits[0].replace(/\D/g,'').length;
  else{
   const long=readings.map(cleanRead).filter(v=>/^\d+$/.test(v)&&v.length===cell.dc+1);
   const partial=readings.filter(v=>/^[.,]\d{3}$/.test(v));
   if(long.length>=3&&cell.bw/cell.bh/(cell.dc+1)>=.42)cell.dc++;
   else if(partial.length>=2&&long.length>=1)cell.dc++;
  }
 }
 function totalsSettled(){
  return cells[24].every((cell,c)=>{
   if(cell.known!==null||!cell.dc)return true;
   const {top,margin}=readingEvidence(24,c);
   if(!top||top.v.length!==cell.dc)return false;
   const body=bodyEstimate(c);
   const close=body.weak>2||body.sum===Number(top.v)||Math.abs(body.sum-Number(top.v))<=Math.max(30,Number(top.v)*.03);
   if(top.votes>=3&&margin>=250)return close||String(body.sum).length!==cell.dc||margin>=700;
   if(top.votes>=2&&margin>=180)return close;
   return false;
  });
 }
 if(!perfectPass&&!totalsSettled()){
  const totalConfigs=[
   {cw:448,ch:184,digitH:96,contrast:.35,gap:0,psm:'6'},
   {cw:336,ch:138,digitH:64,contrast:.75,gap:5,psm:'6'},
   {cw:336,ch:138,digitH:64,contrast:1.6,gap:0,psm:'6'},
   {cw:448,ch:184,digitH:96,contrast:.55,gap:0,invert:true,psm:'6'},
   {cw:448,ch:184,digitH:96,contrast:1,gap:0,invert:true,psm:'11'},
   {cw:336,ch:138,digitH:64,contrast:2.5,gap:0,psm:'6'}
  ];
  for(const config of totalConfigs){
   if(totalsSettled())break;
   const {cw,ch,digitH,contrast,gap}=config;
   await worker.setParameters({tessedit_pageseg_mode:config.psm,tessedit_char_whitelist:'0123456789,'});
   const sheet=document.createElement('canvas');
   sheet.width=cw*n;sheet.height=ch;
   const out=sheet.getContext('2d');out.fillStyle=config.invert?'black':'white';out.fillRect(0,0,sheet.width,sheet.height);
   for(let c=0;c<n;c++){
    const cell=cells[24][c];if(!cell.dc)continue;
    const tile=cellCanvas(cell,contrast,gap,cell.dc+(config.digitsOffset||0),!!config.invert);
    const scale=Math.min(digitH/tile.height,(cw-24)/tile.width);
    const nw=Math.max(1,Math.round(tile.width*scale)),nh=Math.max(1,Math.round(tile.height*scale));
    out.drawImage(tile,c*cw+(cw-nw)/2,(ch-nh)/2,nw,nh);
   }
   const {data:result}=await worker.recognize(sheet);
   const text=Array.from({length:25},()=>Array(n).fill(''));
   const conf=Array.from({length:25},()=>Array(n).fill(0));
   for(const word of [...result.words].sort((a,b)=>a.bbox.x0-b.bbox.x0)){
    const {x0,x1}=word.bbox,c=Math.floor((x0+x1)/(2*cw));
    if(c>=n)continue;
    text[24][c]+=word.text.trim();
    conf[24][c]=Math.max(conf[24][c],word.confidence);
   }
   passes.push({text,conf});
  }
  await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'0123456789,'});
 }
 const confuse={'0':[['9',220],['6',300],['8',300],['7',240]],'1':[['7',240]],'2':[['5',170],['9',110],['7',260]],'3':[['8',260],['9',260],['5',300]],'4':[['9',260]],'5':[['2',170],['6',260],['9',300],['3',300]],'6':[['8',240],['9',260],['0',300],['5',300]],'7':[['1',240]],'8':[['9',240],['6',260],['0',300]],'9':[['2',150],['8',260],['3',300]]};
 function tally(r,c){
  const map=new Map();
  for(const pass of passes){
   const v=cleanRead(pass.text[r][c]);
   if(!/^\d+$/.test(v)||v.length>cells[r][c].dc+1)continue;
   const t=map.get(v)||{votes:0,conf:0};
   t.votes++;t.conf+=Math.round(pass.conf[r][c]);map.set(v,t);
  }
  return map;
 }
 {
  const ambiguous=[];
  for(let r=0;r<25;r++)for(let c=0;c<n;c++){
   const cell=cells[r][c];
   if(cell.known!==null||!cell.dc)continue;
   const scores=[...tally(r,c)].filter(([v])=>v.length===cell.dc)
    .map(([,t])=>t.votes*100+t.conf).sort((a,b)=>b-a);
   if(!scores.length||scores[0]-(scores[1]||0)<170)ambiguous.push([r,c]);
  }
  if(ambiguous.length){
   const cw=336,ch=138,cols=Math.min(14,ambiguous.length),rows=Math.ceil(ambiguous.length/cols);
   const sheet=document.createElement('canvas');sheet.width=cw*cols;sheet.height=ch*rows;
   const out=sheet.getContext('2d');out.fillStyle='white';out.fillRect(0,0,sheet.width,sheet.height);
   ambiguous.forEach(([r,c],i)=>{
    const tile=cellCanvas(cells[r][c],.75,8);
    const scale=Math.min(96/tile.height,(cw-24)/tile.width);
    const nw=Math.max(1,Math.round(tile.width*scale)),nh=Math.max(1,Math.round(tile.height*scale));
    out.drawImage(tile,(i%cols)*cw+(cw-nw)/2,Math.floor(i/cols)*ch+(ch-nh)/2,nw,nh);
   });
   const {data:result}=await worker.recognize(sheet);
   const text=Array.from({length:25},()=>Array(n).fill(''));
   const conf=Array.from({length:25},()=>Array(n).fill(0));
   for(const word of result.words){
    const {x0,x1,y0,y1}=word.bbox;
    const i=Math.floor((y0+y1)/(2*ch))*cols+Math.floor((x0+x1)/(2*cw));
    if(i<0||i>=ambiguous.length)continue;
    const [r,c]=ambiguous[i];
    text[r][c]+=word.text.trim();
    conf[r][c]=Math.max(conf[r][c],word.confidence);
   }
   passes.push({text,conf});
  }
 }
 for(let r=0;r<25;r++)for(let c=0;c<n;c++){
  const cell=cells[r][c];if(cell.known!==null||!cell.dc)continue;
  const readings=passes.map(p=>p.text[r][c].trim());
  const hits=readings.filter(v=>/^\d{1,3}[.,]\d{3}$/.test(v));
  if(hits.length>=2)cell.dc=hits[0].replace(/\D/g,'').length;
  else if(r===24){
   const long=readings.map(cleanRead).filter(v=>/^\d+$/.test(v)&&v.length===cell.dc+1);
   const partial=readings.filter(v=>/^[.,]\d{3}$/.test(v));
   if(long.length>=3&&cell.bw/cell.bh/(cell.dc+1)>=.42)cell.dc++;
   else if(partial.length>=2&&long.length>=1)cell.dc++;
  }
 }
 const lengthPenalty=(v,dc)=>v.length===dc?0:240+100*Math.abs(v.length-dc);
 const peerBonus=Array.from({length:25},()=>Array.from({length:n},()=>new Map()));
 {
  const pop32=x=>{x-=x>>1&0x55555555;x=(x&0x33333333)+(x>>2&0x33333333);return (x+(x>>4)&0x0f0f0f0f)*0x01010101>>24};
  const signature=cell=>{
   const words=new Uint32Array(12);
   for(let j=0;j<16;j++)for(let i=0;i<24;i++){
    let sum=0,count=0;
    const x0=Math.floor(i*cell.bw/24),x1=Math.max(x0+1,Math.floor((i+1)*cell.bw/24));
    const y0=Math.floor(j*cell.bh/16),y1=Math.max(y0+1,Math.floor((j+1)*cell.bh/16));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){sum+=cell.keep[(cell.miny+y)*cell.width+cell.minx+x];count++}
    if(sum/count>=.35){const bit=j*24+i;words[bit>>5]|=1<<(bit&31)}
   }
   return words;
  };
  const peerLimit=expected===7?110:190;
  const items=[];
  for(let r=0;r<25;r++)for(let c=0;c<n;c++){
   const cell=cells[r][c];
   if(cell.dc&&cell.keep)items.push({r,c,dc:cell.dc,sig:signature(cell)});
  }
  for(const item of items){
   const neighbors=[];
   for(const other of items){
    if(other===item)continue;
    let distance=0;
    for(let i=0;i<12;i++)distance+=pop32(item.sig[i]^other.sig[i]);
    if(distance<peerLimit&&(other.dc===item.dc||distance<peerLimit*.72)&&(expected!==7||(other.r===24)===(item.r===24)))neighbors.push({other,distance});
   }
   neighbors.sort((a,b)=>a.distance-b.distance);
   const support=new Map();
   for(const {other,distance} of neighbors.slice(0,10)){
    const weight=(1-distance/peerLimit)**2;
    const entries=cells[other.r][other.c].known!==null
     ?[[cells[other.r][other.c].known.replace(/,/g,''),{votes:passes.length,conf:100*passes.length}]]
     :[...tally(other.r,other.c)].filter(([v])=>Math.abs(v.length-item.dc)<=1);
    const best=Math.max(0,...entries.map(([,t])=>t.votes*100+t.conf));
    if(!best)continue;
    for(const [v,t] of entries)
     support.set(v,(support.get(v)||0)+weight*(t.votes*100+t.conf)/best);
   }
   for(const [v,value] of support)
    if(value>=.8)peerBonus[item.r][item.c].set(v,expected===7?Math.min(600,Math.round(value*160)):Math.min(340,Math.round(value*95)));
  }
 }

 const glyphBonus=Array.from({length:25},()=>Array.from({length:n},()=>new Map()));
 if(expected===7){
  const digitSig=(cell,pos)=>{
   const words=new Uint32Array(4),x0=Math.floor(pos*cell.bw/cell.dc),x1=Math.max(x0+1,Math.floor((pos+1)*cell.bw/cell.dc));
   for(let j=0;j<12;j++)for(let i=0;i<10;i++){
    let sum=0,count=0;
    const ax0=x0+Math.floor(i*(x1-x0)/10),ax1=Math.max(ax0+1,x0+Math.floor((i+1)*(x1-x0)/10));
    const ay0=Math.floor(j*cell.bh/12),ay1=Math.max(ay0+1,Math.floor((j+1)*cell.bh/12));
    for(let y=ay0;y<ay1;y++)for(let x=ax0;x<ax1;x++){sum+=cell.keep[(cell.miny+y)*cell.width+cell.minx+x];count++}
    if(sum/count>=.3){const bit=j*10+i;words[bit>>5]|=1<<(bit&31)}
   }
   return words;
  };
  const pop32=x=>{x-=x>>1&0x55555555;x=(x&0x33333333)+(x>>2&0x33333333);return (x+(x>>4)&0x0f0f0f0f)*0x01010101>>24};
  const instances=[];
  for(let r=0;r<24;r++)for(let c=0;c<n;c++){
   const cell=cells[r][c];if(!cell.dc||!cell.keep)continue;
   for(const [v,t] of tally(r,c)){
    if(v.length!==cell.dc||t.votes<2)continue;
    for(let pos=0;pos<cell.dc;pos++)instances.push({r,c,pos,digit:v[pos],weight:t.votes*100+t.conf,sig:digitSig(cell,pos)});
   }
  }
  for(let r=0;r<25;r++)for(let c=0;c<n;c++){
   const cell=cells[r][c];if(!cell.dc||!cell.keep)continue;
   let value='',confidence=1;
   for(let pos=0;pos<cell.dc;pos++){
    const sig=digitSig(cell,pos),votes=new Map();
    for(const inst of instances){
     if(inst.r===r&&inst.c===c)continue;
     let distance=0;for(let i=0;i<4;i++)distance+=pop32(sig[i]^inst.sig[i]);
     if(distance>32)continue;
     votes.set(inst.digit,(votes.get(inst.digit)||0)+inst.weight/((distance+4)*(distance+4)));
    }
    const ranked=[...votes.entries()].sort((a,b)=>b[1]-a[1]);
    if(!ranked.length){value='';break}
    value+=ranked[0][0];
    confidence=Math.min(confidence,ranked[0][1]/((ranked[0][1]+(ranked[1]?.[1]||0))||1));
   }
   if(value)glyphBonus[r][c].set(value,Math.round(650*confidence));
  }
 }
 const vocabByDc=new Map();
 for(let r=0;r<25;r++)for(let c=0;c<n;c++){
  const cell=cells[r][c];if(!cell.dc)continue;
  const values=cell.known!==null?[cell.known.replace(/,/g,'')]
   :[...tally(r,c)].filter(([,t])=>t.votes>=2).map(([v])=>v);
  for(const v of values){
   if(!vocabByDc.has(v.length))vocabByDc.set(v.length,new Set());
   vocabByDc.get(v.length).add(v);
  }
 }
 function voteWinner(r,c){
  const dc=cells[r][c].dc;
  const list=[...tally(r,c).entries()].map(([v,t])=>({v,...t,score:t.votes*100+t.conf-lengthPenalty(v,dc)+(peerBonus[r][c].get(v)||0)+(glyphBonus[r][c].get(v)||0)}));
  return list.sort((a,b)=>b.score-a.score||b.votes-a.votes||b.conf-a.conf)[0]?.v??'';
 }
 function candidates(r,c){
  const dc=cells[r][c].dc,map=new Map(),entries=[...tally(r,c)];
  const exactVotes=Math.max(0,...entries.filter(([v])=>v.length===dc).map(([,t])=>t.votes));
  const add=(raw,cost)=>{const v=raw.replace(/^0+(?=\d)/,'');if(v.length>=Math.max(1,dc-1)&&v.length<=dc+1&&(!map.has(v)||cost<map.get(v)))map.set(v,cost)};
  for(const [v,t] of entries){
   const base=-(t.votes*100+t.conf);
   if(v.length===dc){
    add(v,base);
    for(let i=0;i<v.length;i++)for(const [d,penalty] of confuse[v[i]]||[])
     add(v.slice(0,i)+d+v.slice(i+1),base+penalty);
   }else if(Math.abs(v.length-dc)===1){
    add(v,base+lengthPenalty(v,dc)+350);
   }
   if(v.length===dc+1&&exactVotes===0)for(let i=0;i<v.length;i++)
    add(v.slice(0,i)+v.slice(i+1),base+430);
   if(v.length<dc){
    const digits=[...new Set([...v,'1'])];let cur=[v];
    for(let k=v.length;k<dc;k++){
     const next=[];
     for(const s of cur)for(const d of digits)for(let i=0;i<=s.length;i++)
      next.push(s.slice(0,i)+d+s.slice(i));
     cur=[...new Set(next)];
    }
    for(const s of cur)add(s,base+190);
    if(dc===v.length+1){
     for(const d of [1,7,9])add(d+v,base+250);
     for(const d of [0,1])add(v+d,base+290);
    }
   }
  }
  for(const [v,bonus] of peerBonus[r][c]){
   if(map.has(v))map.set(v,map.get(v)-Math.min(bonus,expected===7?300:120));
   else if(bonus>=210)map.set(v,180-bonus);
  }
  for(const [v,bonus] of glyphBonus[r][c]){
   if(map.has(v))map.set(v,map.get(v)-Math.round(bonus*.7));
   else map.set(v,220-bonus);
  }
  if(!entries.length){
   for(const [v,bonus] of peerBonus[r][c])add(v,260-bonus);
   for(const v of vocabByDc.get(dc)||[])add(v,360);
   for(const v of vocabByDc.get(dc-1)||[])add(v,650);
   if(!map.size){
    add('0',700);
    if(dc===1)for(let d=1;d<=9;d++)add(String(d),760);
   }
  }
  return [...map.entries()].map(([v,cost])=>({v,cost}));
 }
 const text=Array.from({length:25},()=>Array(n).fill(''));
 for(let c=0;c<n;c++){
  const totalCell=cells[24][c];
  let target=null,targetOptions=new Map();
  if(totalCell.known!==null){
   target=Number(totalCell.known.replace(/,/g,''));
   targetOptions.set(target,0);
  }else{
   const addTarget=(v,cost)=>{
    if(!/^\d+$/.test(v))return;
    const value=Number(v);
    if(!targetOptions.has(value)||cost<targetOptions.get(value))targetOptions.set(value,cost);
   };
   const body=bodyEstimate(c);
   const plausible=value=>value<=Math.max(2500,body.sum*1.8+500);
   const addGenerated=(v,cost)=>{if(plausible(Number(v)))addTarget(v,cost)};
   for(const [v,t] of tally(24,c)){
    const base=-(t.votes*100+t.conf)+lengthPenalty(v,totalCell.dc)-(peerBonus[24][c].get(v)||0);
    addTarget(v,base);
    if(v.length===totalCell.dc)for(let i=0;i<v.length;i++)
     for(const [d,penalty] of confuse[v[i]]||[])
      addGenerated(v.slice(0,i)+d+v.slice(i+1),base+penalty+260);
    if(v.length<totalCell.dc||(v.length===totalCell.dc&&totalCell.dc>=3)){
     const prepend=v.length<totalCell.dc?[1,2,3,4,5,6,7,8,9]:[1];
     for(const d of prepend)addGenerated(d+v,base+(v.length<totalCell.dc?430:560));
     for(const d of [0,1,2,3,4,5,6,7,8,9])addGenerated(v+d,base+(v.length<totalCell.dc?500:620));
     for(let i=1;i<v.length;i++)addGenerated(v.slice(0,i)+'1'+v.slice(i),base+620);
    }
    if(v.length>totalCell.dc)for(let i=0;i<v.length;i++)
     addGenerated(v.slice(0,i)+v.slice(i+1),base+430);
   }
   for(const [v,bonus] of peerBonus[24][c])addTarget(v,180-bonus);
   for(const [v,bonus] of glyphBonus[24][c])addTarget(v,220-bonus);
   const totalEvidenceNow=readingEvidence(24,c);
   const totalWeak=!totalEvidenceNow.top||totalEvidenceNow.top.v.length!==totalCell.dc||totalEvidenceNow.top.votes<=1;
   const sumLength=String(body.sum).length;
   const sumPlausibleLength=sumLength===totalCell.dc||(sumLength===totalCell.dc+1&&totalCell.bw/totalCell.bh/sumLength>=.42);
   if(totalWeak&&body.weak<=2&&sumPlausibleLength)
    addTarget(String(body.sum),240-body.strong*20+body.weak*180);
   for(let other=0;other<n;other++){
    if(other===c)continue;
    const otherBody=bodyEstimate(other),otherWinner=voteWinner(24,other);
    if(totalWeak&&otherWinner&&Number(otherWinner)===body.sum&&otherBody.sum===body.sum&&otherBody.weak<=2&&sumPlausibleLength)
     addTarget(otherWinner,-320);
   }
   const winner=voteWinner(24,c);
   if(winner!=='')target=Number(winner);
   if(targetOptions.size>64){
    const keep=new Set([...targetOptions.entries()].sort((a,b)=>a[1]-b[1]).slice(0,64).map(([v])=>v));
    keep.add(body.sum);if(target!==null)keep.add(target);
    for(const value of targetOptions.keys())if(!keep.has(value))targetOptions.delete(value);
   }
  }
  text[24][c]=totalCell.known??voteWinner(24,c);
  const fixed=new Map();let fixedSum=0;
  for(let r=0;r<24;r++){
   const cell=cells[r][c];
   if(cell.known!==null){fixed.set(r,cell.known);fixedSum+=Number(cell.known)}
   else if(!cell.dc)fixed.set(r,'');
  }
  const rows=Array.from({length:24},(_,r)=>r).filter(r=>!fixed.has(r));
  let solved=null;
  const goals=[...targetOptions.keys()].filter(value=>value>=fixedSum);
  if(goals.length){
   const cap=Math.max(...goals)-fixedSum,candRows=rows.map(r=>candidates(r,c));
   if(candRows.every(list=>list.length)){
    const fwd=[new Map([[0,0]])];
    for(let i=0;i<rows.length;i++){
     const next=new Map();
     for(const [sum,cost] of fwd[i])for(const cand of candRows[i]){
      const ns=sum+Number(cand.v);if(ns>cap)continue;
      const nc=cost+cand.cost;
      if(nc<(next.get(ns)??Infinity))next.set(ns,nc);
     }
     fwd.push(next);
    }
    const scored=goals
     .filter(value=>fwd[rows.length].has(value-fixedSum))
     .map(value=>({value,score:fwd[rows.length].get(value-fixedSum)+targetOptions.get(value)}))
     .sort((a,b)=>a.score-b.score);
    let chosen=scored[0];
    if(chosen&&target!==null&&chosen.value!==target){
     const original=scored.find(item=>item.value===target);
     if(original&&chosen.score>original.score-120)chosen=original;
    }
    if(chosen){
     target=chosen.value;
     text[24][c]=String(target);
     const goal=target-fixedSum,optimum=fwd[rows.length].get(goal);
     const bwd=new Array(rows.length+1);bwd[rows.length]=new Map([[goal,0]]);
     for(let i=rows.length-1;i>=0;i--){
      const prev=new Map();
      for(const [sum,cost] of bwd[i+1])for(const cand of candRows[i]){
       const ps=sum-Number(cand.v);if(ps<0)continue;
       const nc=cost+cand.cost;
       if(nc<(prev.get(ps)??Infinity))prev.set(ps,nc);
      }
      bwd[i]=prev;
     }
     solved=new Map();
     rows.forEach((r,i)=>{
      const opts=candRows[i].filter(cand=>{
       for(const [sum,cost] of fwd[i])
        if(cost+cand.cost+(bwd[i+1].get(sum+Number(cand.v))??Infinity)===optimum)return true;
       return false;
      });
      solved.set(r,opts.length===1?opts[0].v:voteWinner(r,c));
     });
    }
   }
  }
  for(let r=0;r<24;r++)
   text[r][c]=fixed.get(r)??solved?.get(r)??voteWinner(r,c);
 }
 return finish(text);
}

function pisBlocks(canvas){
 const w=canvas.width,h=canvas.height;
 if(w<h*3.5||w<700||h<120)return null;
 const ctx=canvas.getContext('2d'),p=ctx.getImageData(0,0,w,h).data;
 const counts=[new Uint32Array(w),new Uint32Array(h)];
 const diff=(a,b)=>Math.max(Math.abs(p[a]-p[b]),Math.abs(p[a+1]-p[b+1]),Math.abs(p[a+2]-p[b+2]))>26;
 for(let y=1;y<h;y++)for(let x=1;x<w;x++){const i=(y*w+x)*4;if(diff(i,i-4))counts[0][x]++;if(diff(i,i-4*w))counts[1][y]++}
 const axes=counts.map((arr,axis)=>{
  const limit=(axis?w:h)*(axis?.72:.82),groups=[];
  for(let i=0;i<arr.length;i++)if(arr[i]>limit){
   const last=groups.at(-1);
   if(last&&i-last[1]<=1)last[1]=i;else groups.push([i,i]);
  }
  const lines=groups.filter(([a,b])=>b-a<=4).map(([a,b])=>Math.floor((a+b)/2));
  const edge=arr.length-1;
  if(!lines.some(v=>Math.abs(v-edge)<=3))lines.push(edge);
  if(!lines.some(v=>v<=3))lines.unshift(1);
  return lines;
 });
 const near=(lines,target,tolerance)=>lines.find(v=>Math.abs(v-target)<=tolerance);
 let best=null;
 for(const start of axes[0])for(const end of axes[0]){
  const step=(end-start)/7;
  if(step<70||step>w/5)continue;
  const bounds=[],strips=[];let score=0;
  for(let d=0;d<7;d++){
   const left=near(axes[0],start+d*step,Math.max(3,step*.03));
   const right=near(axes[0],start+(d+1)*step,Math.max(3,step*.03));
   if(left===undefined||right===undefined)break;
   const templates=[[.14,.27,.42],[.20,.33,.49]];
   const options=templates.map(ratios=>{
    const inner=ratios.map(ratio=>near(axes[0],left+(right-left)*ratio,Math.max(3,step*.045)));
    return inner.some(v=>v===undefined)?null:{inner,error:inner.reduce((sum,v,i)=>sum+Math.abs(v-(left+(right-left)*ratios[i])),0)};
   }).filter(Boolean).sort((a,b)=>a.error-b.error);
   if(!options.length)break;
   const inner=options[0].inner;
   score+=Math.abs(left-(start+d*step))+options[0].error;
   bounds.push(left);strips.push([inner[1],inner[2]]);
   if(d===6)bounds.push(right);
  }
  if(strips.length===7&&(!best||score<best.score))best={bounds,strips,score,step};
 }
 if(!best)return null;
 let rows=null;
 for(const topLine of axes[1].filter(y=>y<h*.25))for(const totalLine of axes[1].filter(y=>y>h*.75)){
  const dataTop=topLine+1,totalTop=totalLine+1,rowH=(totalTop-dataTop)/24;
  if(rowH<5||rowH>30)continue;
  const bottomLine=axes[1].filter(y=>y>totalLine).at(-1);
  const totalBottom=bottomLine===undefined?h:bottomLine+1,totalH=totalBottom-totalTop;
  if(totalH<rowH*.65||totalH>rowH*1.9)continue;
  const shift=[8,16].filter(k=>near(axes[1],dataTop+k*rowH-1,Math.max(2,rowH*.25))!==undefined).length;
  const score=Math.abs(totalH-rowH)*3-shift*rowH;
  if(!rows||score<rows.score)rows={dataTop,totalTop,totalBottom,rowH,score,cropped:totalH<rowH*.85};
 }
 if(!rows)return null;
 const pisW=Math.min(...best.strips.map(([a,b])=>b-a));
 if(pisW<14||pisW>best.step*.3)return null;
 const cellW=Math.max(112,Math.min(176,Math.round(pisW*4)));
 const cellH=Math.max(34,Math.min(56,Math.round(rows.rowH*4.5)));
 const sheet=document.createElement('canvas');sheet.width=cellW*7+4;sheet.height=cellH*25+4;
 const out=sheet.getContext('2d');out.fillStyle='white';out.fillRect(0,0,sheet.width,sheet.height);
 for(let d=0;d<7;d++)for(let r=0;r<25;r++){
  const [left,right]=best.strips[d];
  const sy=r<24?rows.dataTop+r*rows.rowH:rows.totalTop;
  const sh=r<24?rows.rowH:rows.totalBottom-rows.totalTop;
  const croppedTotal=r===24&&rows.cropped;
  out.drawImage(canvas,left+4,croppedTotal?sy:sy+1,Math.max(1,right-left-7),Math.max(1,croppedTotal?sh:sh-2),d*cellW+8,r*cellH+8,cellW-12,cellH-12);
 }
 const pixels=out.getImageData(0,0,sheet.width,sheet.height);
 for(let i=0;i<pixels.data.length;i+=4){
  const gray=(pixels.data[i]*3+pixels.data[i+1]*6+pixels.data[i+2])/10;
  const x=i/4%sheet.width,y=Math.floor(i/4/sheet.width);
  let value=Math.max(0,Math.min(255,Math.round((gray-180)*255/65)));
  if(y>=24*cellH+8&&y<25*cellH-4&&x%cellW>=8&&x%cellW<cellW-4)value=Math.max(0,Math.min(255,Math.round((235-gray)*255/145)));
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
 }
 out.putImageData(pixels,0,0);
 out.fillStyle='black';
 for(let d=0;d<=7;d++)out.fillRect(1+d*cellW,0,3,sheet.height);
 for(let r=0;r<=25;r++)out.fillRect(0,1+r*cellH,sheet.width,3);
 return sheet;
}
async function pisBlocksRead(getWorker,canvas){
 const sheet=pisBlocks(canvas);
 if(!sheet)return null;
 const result=await gridRead(getWorker,sheet,7);
 return result?.metric==='PIS Necesarios'?result:null;
}
async function maniobrasRead(getWorker,canvas){
 const w=canvas.width,h=canvas.height;
 if(w<180||h<300)return null;
 const ctx=canvas.getContext('2d'),p=ctx.getImageData(0,0,w,h).data;
 if(detectGrid(p,w,h))return null;
 const counts=[new Uint32Array(w),new Uint32Array(h)];
 const diff=(a,b)=>Math.max(Math.abs(p[a]-p[b]),Math.abs(p[a+1]-p[b+1]),Math.abs(p[a+2]-p[b+2]))>18;
 for(let y=1;y<h;y++)for(let x=1;x<w;x++){const i=(y*w+x)*4;if(diff(i,i-4))counts[0][x]++;if(diff(i,i-4*w))counts[1][y]++}
 const axes=counts.map((arr,axis)=>{
  const groups=[];
  for(let i=0;i<arr.length;i++)if(arr[i]>(axis?w:h)*.30){
   const last=groups.at(-1);
   if(last&&i-last[1]<=3)last[1]=i;else groups.push([i,i]);
  }
  return groups.filter(([a,b])=>b-a<=5).map(([a,b])=>Math.floor((a+b)/2));
 });
 const near=(lines,target,tolerance)=>{
  let best,bestError=Infinity;
  for(const line of lines){const error=Math.abs(line-target);if(error<=tolerance&&error<bestError){best=line;bestError=error}}
  return best;
 };
 const nearStrong=(lines,target,tolerance,arr,denom)=>{
  let best,bestError=Infinity;
  for(const line of lines){
   const error=Math.abs(line-target);
   let peak=0;
   for(let i=Math.max(0,line-2);i<=Math.min(arr.length-1,line+2);i++)peak=Math.max(peak,arr[i]);
   if(error<=tolerance&&error<bestError&&peak/denom>=.38){best=line;bestError=error}
  }
  return best;
 };
 const support=(arr,pos,denom)=>{
  let best=0;
  for(let i=Math.max(0,pos-2);i<=Math.min(arr.length-1,pos+2);i++)best=Math.max(best,arr[i]);
  return Math.min(1,best/denom);
 };
 let bestRows=null;
 for(const top of axes[1])for(let step=11;step<=34;step+=.2){
  const bottom=top+step*25;
  if(bottom>h||h-bottom>step*2.5)continue;
  let headerLines=0,lastHeader=-Infinity;
  for(let y=0;y<top-step*.5;y++)if(support(counts[1],y,w)>=.5&&y-lastHeader>step*.45){headerLines++;lastHeader=y}
  if(headerLines<3)continue;
  const ys=[];let error=0,matched=0,lineSupport=0;
  for(let i=0;i<26;i++){
   const target=top+step*i,tolerance=Math.max(2.5,step*.30);
   const line=nearStrong(axes[1],target,tolerance,counts[1],w);
   if(line===undefined){error+=tolerance;ys.push(Math.round(target))}
   else{error+=Math.abs(line-target);matched++;ys.push(line)}
   lineSupport+=support(counts[1],Math.round(target),w);
  }
  if(matched<18||lineSupport<13)continue;
  if(ys.some((y,i)=>i&&(y-ys[i-1]<step*.62||y-ys[i-1]>step*1.45)))continue;
  const score=error*2+(26-lineSupport)*14+Math.max(0,h-bottom-step)*.5;
  if(!bestRows||score<bestRows.score)bestRows={ys,score};
 }
 if(!bestRows)return null;
 const ys=bestRows.ys,rowH=(ys[25]-ys[0])/25;
 const above=axes[1].filter(y=>y<ys[0]-rowH*.45&&support(counts[1],y,w)>=.38);
 const opTop=above.filter(y=>ys[0]-y>=rowH*.5&&ys[0]-y<=rowH*1.7).at(-1)??Math.round(ys[0]-rowH);
 const dayTop=above.filter(y=>opTop-y>=rowH*.5&&opTop-y<=rowH*1.7).at(-1)??Math.round(opTop-rowH);
 const titleTop=above.filter(y=>y<dayTop&&dayTop-y<=rowH*3.2)[0]??Math.max(0,Math.round(dayTop-rowH*1.4));
 if(dayTop-titleTop<rowH*.7)return null;
 function colCandidates(n){
  const out=[];
  for(const left of axes[0])for(const right of axes[0]){
   const step=(right-left)/n;
   if(step<24||step<rowH*1.55||step>rowH*4.2)continue;
   const xs=[];let error=0;
   for(let i=0;i<=n;i++){
    const target=left+step*i,line=nearStrong(axes[0],target,Math.max(2.5,step*.09),counts[0],h);
    if(line===undefined)break;
    error+=Math.abs(line-target);xs.push(line);
   }
   if(xs.length!==n+1||new Set(xs).size!==n+1)continue;
   const horaLeft=axes[0].filter(x=>left-x>=step*1.15&&left-x<=step*3.2)[0]
    ??axes[0].filter(x=>left-x>=step*1.15&&left-x<=step*4).at(-1)
    ??Math.max(0,Math.round(left-step*1.7));
   out.push({xs,step,horaLeft,score:error+Math.abs(step-rowH*2.6)*.35});
  }
  return out.sort((a,b)=>a.score-b.score);
 }
 const cols14=colCandidates(14),cols2=cols14.length?[]:colCandidates(2);
 const chosen=cols14.length?{n:14,...cols14[0]}:cols2.length?{n:2,...cols2[0]}:null;
 if(!chosen)return null;
 const {n,xs,step,horaLeft}=chosen;
 const worker=await getWorker();
 const distance=(a,b)=>{
  const rows=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
  for(let j=1;j<=b.length;j++)rows[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
   rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return rows[a.length][b.length];
 };
 const cleanToken=t=>norm(t).replace(/[^A-Z0-9]/g,'').replace(/0/g,'O').replace(/1/g,'I');
 const dayNames=['LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO','DOMINGO'];
 const dayShort=['LUN','MAR','MIE','JUE','VIE','SAB','DOM'];
 const dayToken=t=>{
  for(let i=0;i<7;i++)if(t.startsWith(dayNames[i])||t===dayShort[i])return i;
  for(let i=0;i<7;i++)if(distance(t,dayNames[i])<=(dayNames[i].length>6?2:1))return i;
  return -1;
 };
 const opToken=t=>{
  if(t.startsWith('IMP')||distance(t,'IMP')<=1)return 0;
  if(t.startsWith('EXP')||distance(t,'EXP')<=1)return 1;
  return -1;
 };
 const opW=168,dayW=opW*2,titleW=opW*n;
 const titleH=Math.max(64,Math.min(168,Math.round(titleW*(dayTop-titleTop)/Math.max(1,xs[n]-horaLeft))));
 const dayH=68,opH=68;
 const headerGrays=[];
 for(let y=titleTop;y<ys[0];y+=3)for(let x=horaLeft;x<xs[n];x+=3){
  const i=(y*w+x)*4;
  headerGrays.push((p[i]*3+p[i+1]*6+p[i+2])/10);
 }
 headerGrays.sort((a,b)=>a-b);
 const headerDark=headerGrays[Math.floor(headerGrays.length/2)]<128;
 let accepted=null;
 for(const [lo,hi] of [[45,150],[80,190],[20,235]]){
  const sheet=document.createElement('canvas');
  sheet.width=titleW;sheet.height=titleH+dayH+opH;
  const out=sheet.getContext('2d');
  out.fillStyle=headerDark?'black':'white';out.fillRect(0,0,sheet.width,sheet.height);
  out.drawImage(canvas,horaLeft+2,titleTop+1,Math.max(1,xs[n]-horaLeft-4),Math.max(1,dayTop-titleTop-2),6,4,titleW-12,titleH-8);
  for(let d=0;d<n/2;d++)
   out.drawImage(canvas,xs[d*2]+2,dayTop+1,Math.max(1,xs[d*2+2]-xs[d*2]-4),Math.max(1,opTop-dayTop-2),d*dayW+6,titleH+5,dayW-12,dayH-10);
  for(let c=0;c<n;c++)
   out.drawImage(canvas,xs[c]+2,opTop+1,Math.max(1,xs[c+1]-xs[c]-4),Math.max(1,ys[0]-opTop-2),c*opW+6,titleH+dayH+5,opW-12,opH-10);
  const pixels=out.getImageData(0,0,sheet.width,sheet.height);
  const grays=[];
  for(let i=0;i<pixels.data.length;i+=28)grays.push((pixels.data[i]*3+pixels.data[i+1]*6+pixels.data[i+2])/10);
  grays.sort((a,b)=>a-b);
  const dark=grays[Math.floor(grays.length/2)]<128;
  for(let i=0;i<pixels.data.length;i+=4){
   const gray=(pixels.data[i]*3+pixels.data[i+1]*6+pixels.data[i+2])/10;
   const value=Math.max(0,Math.min(255,Math.round((gray-lo)*255/(hi-lo))));
   const shown=dark?255-value:value;
   pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=shown;pixels.data[i+3]=255;
  }
  out.putImageData(pixels,0,0);
  await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789()'});
  const {data:result}=await worker.recognize(sheet);
  const titleTokens=[],dayCells=Array.from({length:n/2},()=>[]),opCells=Array.from({length:n},()=>[]);
  for(const word of result.words){
   const token=cleanToken(word.text);
   if(!token)continue;
   const cx=(word.bbox.x0+word.bbox.x1)/2,cy=(word.bbox.y0+word.bbox.y1)/2;
   if(cy<titleH)titleTokens.push(token);
   else if(cy<titleH+dayH)dayCells[Math.max(0,Math.min(n/2-1,Math.floor(cx/dayW)))].push(token);
   else opCells[Math.max(0,Math.min(n-1,Math.floor(cx/opW)))].push(token);
  }
  const titleOk=titleTokens.some(t=>t.includes('SPAC')||distance(t,'ESPACIOS')<=2)&&
   titleTokens.some(t=>t.includes('PIS')||distance(t,'PIS')<=1||t.includes('MANIO')||distance(t,'MANIOBRAS')<=2);
  const foundDays=dayCells.map(tokens=>{
   const hits=tokens.map(dayToken).filter(v=>v>=0);
   return hits.length?hits[0]:-1;
  });
  const foundOps=opCells.map(tokens=>{
   const hits=tokens.map(opToken).filter(v=>v>=0);
   return hits.length?hits[0]:-1;
  });
  const joinedDays=dayCells.flat().join('');
  let dayPos=0,mergedDays=0;
  for(const name of dayNames){
   const at=joinedDays.indexOf(name,dayPos);
   if(at<0)break;
   mergedDays++;dayPos=at+name.length;
  }
  if(n===14&&mergedDays===7)for(let d=0;d<7;d++)foundDays[d]=d;
  const joinedOps=opCells.flat().join('');
  const opSequence=[...joinedOps.matchAll(/IMP|EXP|MP|XP/g)].map(m=>m[0]==='IMP'||m[0]==='MP'?0:1);
  if(opSequence.length>=n&&opSequence.slice(0,n).every((v,i)=>v===i%2))
   for(let c=0;c<n;c++)foundOps[c]=c%2;
  const daysCorrect=n===14?foundDays.filter((v,i)=>v===i).length:(foundDays[0]>=0?1:0);
  const opsCorrect=foundOps.filter((v,i)=>v===i%2).length;
  const perfect=titleOk&&daysCorrect===n/2&&opsCorrect===n;
  const ok=n===14?(titleOk&&daysCorrect>=6&&opsCorrect>=12)||(daysCorrect===7&&opsCorrect===14)
   :foundDays[0]>=0&&opsCorrect>=1&&(titleOk||opsCorrect===2);
  if(ok&&(!accepted||perfect)){
   accepted={dayIndex:n===2?foundDays[0]:0};
   if(perfect)break;
  }
 }
 if(!accepted)return null;
 const samples=[[],[],[]];
 for(let r=0;r<25;r++)for(let c=0;c<n;c++){
  const x=Math.min(w-1,xs[c]+4),y=Math.min(h-1,ys[r]+3),i=(y*w+x)*4;
  samples[0].push(p[i]);samples[1].push(p[i+1]);samples[2].push(p[i+2]);
 }
 const fill=samples.map(list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)]);
 const cellW=Math.max(96,Math.min(176,Math.round(step*3)));
 const cellH=Math.max(42,Math.min(64,Math.round(rowH*3)));
 const sheet=document.createElement('canvas');
 sheet.width=cellW*n+4;sheet.height=cellH*25+4;
 const out=sheet.getContext('2d');
 out.fillStyle='rgb('+fill[0]+','+fill[1]+','+fill[2]+')';
 out.fillRect(0,0,sheet.width,sheet.height);
 for(let r=0;r<25;r++)for(let c=0;c<n;c++){
  const sw=Math.max(1,xs[c+1]-xs[c]-4),sh=Math.max(1,ys[r+1]-ys[r]-2);
  const scale=Math.min((cellW-18)/sw,(cellH-16)/sh);
  const dw=Math.round(sw*scale),dh=Math.round(sh*scale);
  out.drawImage(canvas,xs[c]+2,ys[r]+1,sw,sh,c*cellW+Math.round((cellW-dw)/2),r*cellH+Math.round((cellH-dh)/2),dw,dh);
 }
 out.fillStyle=(fill[0]*3+fill[1]*6+fill[2])/10<128?'#c8c8c8':'#202020';
 for(let c=0;c<=n;c++)out.fillRect(1+c*cellW,0,3,sheet.height);
 for(let r=0;r<=25;r++)out.fillRect(0,1+r*cellH,sheet.width,3);
 const result=await gridRead(getWorker,sheet,n,accepted.dayIndex);
 if(!result)return null;
 result.note=n===2?'Se importó solo '+days[accepted.dayIndex]+' (IMP/EXP); los demás días quedaron vacíos para completarlos antes de validar.'
  :'Se importaron Lunes a Domingo (IMP/EXP, 14 columnas).';
 return result;
}

function cleanPixels(p,w,h){
  
 const gray=new Uint8Array(w*h),mask=new Uint8Array(w*h);
 for(let i=0;i<gray.length;i++)gray[i]=(p[i*4]*3+p[i*4+1]*6+p[i*4+2])/10;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const samples=[];for(const dy of [-5,0,5])for(const dx of [-8,-4,0,4,8])samples.push(gray[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))]);
  samples.sort((a,b)=>a-b);const bg=samples[7],i=y*w+x;mask[i]=Math.abs(gray[i]-bg)>55?1:0;
 }
 for(let y=0;y<h;y++){let start=0;for(let x=0;x<=w;x++){if(x<w&&mask[y*w+x])continue;if(x-start>28)mask.fill(0,y*w+start,y*w+x);start=x+1}}
 for(let x=0;x<w;x++){let start=0;for(let y=0;y<=h;y++){if(y<h&&mask[y*w+x])continue;if(y-start>19)for(let z=start;z<y;z++)mask[z*w+x]=0;start=y+1}}
 for(let i=0;i<gray.length;i++)p[i*4]=p[i*4+1]=p[i*4+2]=mask[i]?0:255;
}
async function cleanImage(image){
 const bitmap=image instanceof Blob?await createImageBitmap(image):image;
 const w=bitmap.width,h=bitmap.height;if(w*h>16000000)throw Error('Recorta la imagen a la tabla antes de importarla.');
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(bitmap,0,0);bitmap.close?.();
 const pixels=ctx.getImageData(0,0,w,h);cleanPixels(pixels.data,w,h);ctx.putImageData(pixels,0,0);
 const scale=Math.min(2,3200/Math.max(w,h));const large=document.createElement('canvas');large.width=Math.round(w*scale);large.height=Math.round(h*scale);large.getContext('2d').drawImage(canvas,0,0,large.width,large.height);return large;
}

async function ocr(image){let worker;async function getWorker(){if(worker)return worker;const T=await lib('Tesseract','https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');worker=await T.createWorker('eng');return worker}try{const bitmap=image instanceof Blob?await createImageBitmap(image):image;
 const original=document.createElement('canvas');original.width=bitmap.width;original.height=bitmap.height;const originalCtx=original.getContext('2d');originalCtx.fillStyle='white';originalCtx.fillRect(0,0,original.width,original.height);originalCtx.drawImage(bitmap,0,0);if(image instanceof Blob)bitmap.close();
 q('Original').src=original.toDataURL();q('Original').hidden=false;
 const pisResult=await pisBlocksRead(getWorker,original);
 if(pisResult){sourceTotals=pisResult.totals;excelPreview=pisResult;return pisResult.table}
 const maniobrasResult=await maniobrasRead(getWorker,original);
 if(maniobrasResult){sourceTotals=maniobrasResult.totals;imageNote=maniobrasResult.note||'';return maniobrasResult.table}
 const gridResult=await gridRead(getWorker,original);
 if(gridResult){sourceTotals=gridResult.totals;return gridResult.table}
 await getWorker();await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:''});const {data:r}=await worker.recognize(await cleanImage(image));return asRows(r.words.map(w=>({t:w.text,x:(w.bbox.x0+w.bbox.x1)/2,y:(w.bbox.y0+w.bbox.y1)/2,h:w.bbox.y1-w.bbox.y0})))}finally{await worker?.terminate()}}
 
function excelMatrix(input, sheet){
 const present=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
 const rows=input.filter(row=>row.some(present));
 if(!rows.length)throw Error('La hoja está vacía.');
 const left=Math.min(...rows.map(row=>row.findIndex(present)));
 const cells=rows.map(row=>row.slice(left)),out=blank(),used=new Set(),totals=Array(14).fill('');
 const daily=v=>dayGroup(v);
 function put(day,op,h,value){
  const c=header.indexOf(day+' '+op),key=h+'|'+c;
  if(used.has(key))throw Error('Hay dos asignaciones para '+day+' '+hour(h)+' '+op+'. Separa las programaciones antes de importarlas.');
  used.add(key);out[h+1][c]=String(value??'').trim();
 }
 const dailyHeaders=[];
 cells.forEach((row,i)=>{const filled=row.filter(present);if(filled.length===1&&daily(filled[0]).length)dailyHeaders.push([i,daily(filled[0])])});
 if(!dailyHeaders.length&&daily(sheet).length)dailyHeaders.push([-1,daily(sheet)]);
  
 if(dailyHeaders.length){
 for(let b=0;b<dailyHeaders.length;b++){
  const [start,group]=dailyHeaders[b],block=cells.slice(start+1,dailyHeaders[b+1]?.[0]??cells.length);
  let layout=[],lastCols=[];
  for(let i=0;i<block.length;i++){
   const row=block[i],opsAt=row.map((v,c)=>({op:operation(v),c})).filter(x=>x.op);
   if(opsAt.length){
    lastCols=opsAt;layout=[];continue;
   }
   if(!lastCols.length)continue;
   const hourCols=row.flatMap((v,c)=>/^HOR(?:A|ARIO)S?$/.test(norm(v))?[c]:[]);
   if(hourCols.length){layout=[];continue}
   if(!layout.length){
    const hints=block.slice(0,i).reverse().find(r=>r.some(v=>/^HOR(?:A|ARIO)S?$/.test(norm(v))));
    const timeCols=row.flatMap((v,c)=>hourIndex(v)>=0&&(/:/.test(String(v))||/^HOR(?:A|ARIO)S?$/.test(norm(hints?.[c])))?[c]:[]);
    if(!timeCols.length)continue;
    layout=lastCols.map(({op,c},j)=>{
     const end=lastCols[j+1]?.c??row.length;
     const own=timeCols.find(k=>k>=c&&k<end);
     const h=own??(timeCols.length===1?timeCols[0]:undefined);
     if(h===undefined)throw Error('No se identificó el horario de '+op+'.');
     let valueCol=c;
     if(h===c||own!==undefined){
      const values=[];for(let k=c;k<end;k++){if(k===h)continue;const populated=block.slice(i).some(r=>hourIndex(r[h])>=0&&present(r[k]));if(populated)values.push(k);else if(values.length)break}
      if(values.length!==1)throw Error('Hay varias columnas posibles para '+op+'. Revisa los encabezados de la hoja.');
      valueCol=values[0];
     }
     return {op,h,valueCol}
    });
   }
   for(const {op,h,valueCol} of layout){
    if(/^TOTAL(?:ES)?$/.test(norm(row[h]))){for(const d of group)totals[header.indexOf(d+' '+op)-1]=String(row[valueCol]??'').replace(/,/g,'');continue}
    const hourRow=hourIndex(row[h]);if(hourRow>=0)for(const d of group)put(d,op,hourRow,row[valueCol]);
   }
  }
 }
 if(used.size)return {table:out,totals:totals.some(present)?totals:null};
 }
  
 for(let i=0;i<cells.length;i++){
  const labels=cells[i].map(norm),d=labels.findIndex(x=>/^DIA$/.test(x)),h=labels.findIndex(x=>/^(HORA|HORARIO)$/.test(x)),op=labels.findIndex(x=>/^(TIPO DE )?OPERACION$/.test(x)),v=labels.findIndex(x=>/^(ESPACIOS|CANTIDAD|CUPO|CITAS)$/.test(x));
  if(Math.min(d,h,op,v)<0)continue;
  for(const row of cells.slice(i+1)){if(/^TOTAL/.test(norm(row[0])))continue;const group=daily(row[d]),o=operation(row[op]),hh=hourIndex(row[h]);if(!group.length||!o||hh<0)throw Error('Hay un registro con día, operación u horario sin identificar.');for(const day of group)put(day,o,hh,row[v])}
  return {table:out,totals:null}
 }
 const table=normalizeRows(cells),total=cells.find(row=>norm(row[0])==='TOTAL');
 if(!total)return {table,totals:null};
 const i=cells.findIndex(row=>row.filter(operation).length>=2);
 return {table,totals:normalizeRows([...cells.slice(0,i+1),[0,...total.slice(1)]] )[1].slice(1).map(v=>v.replace(/,/g,''))};
}

 
async function localWorkbook(file){
 const zip=await window.JSZip.loadAsync(await file.arrayBuffer());
 const elements=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
 async function xml(path){const entry=zip.file(path);if(!entry)throw Error('Falta '+path+' en el libro.');const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');if(elements(doc,'parsererror').length)throw Error('El archivo contiene XML inválido.');return doc}
 const [wb,rels]=await Promise.all([xml('xl/workbook.xml'),xml('xl/_rels/workbook.xml.rels')]);
 const links=elements(rels,'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External');
 const path=x=>new URL(x.getAttribute('Target'),'https://xlsx.invalid/xl/workbook.xml').pathname.slice(1);
 const paths=new Map(links.map(x=>[x.getAttribute('Id'),path(x)]));
 const sheets=new Map(elements(wb,'sheet').map(s=>[s.getAttribute('name'),paths.get(s.getAttribute('r:id'))]).filter(([,v])=>v));
 const stringsRel=links.find(x=>x.getAttribute('Type').endsWith('/sharedStrings'));
 const text=node=>elements(node,'t').filter(t=>!t.closest('rPh')).map(t=>t.textContent).join('');
 const strings=stringsRel?elements(await xml(path(stringsRel)),'si').map(text):[];
 const stylesRel=links.find(x=>x.getAttribute('Type').endsWith('/styles'));
 const styles=stylesRel?await xml(path(stylesRel)):null;
 const codes=styles?new Map(elements(styles,'numFmt').map(x=>[x.getAttribute('numFmtId'),x.getAttribute('formatCode')])):new Map();
 const formats=styles?elements(elements(styles,'cellXfs')[0]||styles,'xf').map(x=>x.getAttribute('numFmtId')):[];
 async function readRows(name){
  const doc=await xml(sheets.get(name)),rows=[];
  for(const row of elements(doc,'row')){
   const values=[];
   for(const cell of elements(row,'c')){
    const t=cell.getAttribute('t'),ref=cell.getAttribute('r')||'',letters=/^[A-Z]+/.exec(ref)?.[0];if(!letters)continue;
    const raw=elements(cell,'v')[0]?.textContent;let v=t==='inlineStr'?text(cell):t==='s'?strings[Number(raw)]:raw;
    if(v===undefined||v==='')continue;
    const fmt=formats[Number(cell.getAttribute('s')||0)],code=codes.get(fmt)||'';
    if((t===null||t==='n')&&(+v>=0&&+v<1)&&([18,19,20,21,45,46,47].includes(+fmt)||/h.*m/i.test(code))){
     const minutes=Math.round(Number(v)*1440);v=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
    }
    let c=0;for(const letter of letters)c=c*26+letter.charCodeAt(0)-64;values[c-1]=v;
   }
   if(values.length){const r=Number(row.getAttribute('r'));if(r>6001||values.length>151)throw Error('Hoja demasiado extensa para una matriz.');rows[r-1]=Array.from(values,v=>v??'')}
  }
  const point=address=>{const m=/^([A-Z]+)([0-9]+)$/.exec(address);let c=0;for(const a of m[1])c=c*26+a.charCodeAt(0)-64;return {r:Number(m[2])-1,c:c-1}};
  const merges=elements(doc,'mergeCell').map(node=>{const [a,b]=node.getAttribute('ref').split(':');return {s:point(a),e:point(b||a)}});
  return {rows:Array.from(rows,v=>v||[]),merges};
 }
 return {SheetNames:[...sheets.keys()],readRows};
}

function matchWorksheet(rows,merges=[],sheetName=''){
 const label=(r,c)=>{
  const v=rows[r]?.[c];if(v!==undefined&&v!=='')return v;
  const m=merges.find(m=>r>=m.s.r&&r<=m.e.r&&c>=m.s.c&&c<=m.e.c);
  return m?rows[m.s.r]?.[m.s.c]:'';
 };
 const dayList=v=>dayGroup(v).map(d=>days.indexOf(d));
 const opOf=v=>{const s=norm(v);return /\b(?:IMP|IMPO|IMPORTACION|IMPORTACIONES)\b/.test(s)?0:/\b(?:EXP|EXPO|EXPORTACION|EXPORTACIONES)\b/.test(s)?1:-1};
 const time=(v,r,c)=>{
  if(typeof v==='number'){
   return Number.isInteger(v)&&v>=0&&v<24?v:-1;
  }
  const m=String(v).trim().match(/^(\d{1,2})(?::00(?::00)?)?(?:\s*(?:[-–—]|A)\s*\d{1,2}:00(?::00)?)?(?:\s*(?:H|HRS?)\.?)?$/i);
  return m&&+m[1]<24?+m[1]:-1;
 };
 const indices=(row,fn)=>row.flatMap((v,c)=>fn(v)?[c]:[]);
 const totals=Array(14).fill(''),out=blank(),mapped=new Set(),written=new Set();
 const cellText=v=>String(v??'').trim();
 const save=(h,t,v)=>{const k=h+':'+t;if(written.has(k))throw Error('Se repite '+header[t+1]+' a las '+hour(h)+'. Selecciona una hoja con una sola programación.');written.add(k);out[h+1][t+1]=cellText(v)};
 const snapshot=()=>{
  const sums=Array(14).fill(0);
  for(const row of out.slice(1))row.slice(1).forEach((v,c)=>{if(/^\d+$/.test(v))sums[c]+=Number(v)});
  return {table:out,totals:totals.some(v=>v!=='')?totals:null,sums};
 };
  
 const caption=v=>norm(v).replace(/\s+/g,' ');
 const mandatoryHeader=rows.findIndex(row=>row.some(v=>caption(v)==='PIS NECESARIOS'));
 if(mandatoryHeader>=0){
  const grid=[['Hora',...days],...Array.from({length:24},(_,h)=>[hour(h),...Array(7).fill('')])];
  const sums=Array(7).fill(0),totals=Array(7).fill(''),seenDays=new Set();
  const titles=rows[mandatoryHeader],timeCols=indices(titles,v=>/^(HORA|HORARIO)$/.test(caption(v)));
  for(const col of indices(titles,v=>caption(v)==='PIS NECESARIOS')){
   const hc=timeCols.filter(c=>c<=col).pop();if(hc===undefined)throw Error('Falta el horario correspondiente a PIS Necesarios.');
   let ds=[];for(let r=mandatoryHeader-1;r>=0&&!ds.length;r--)ds=dayList(label(r,hc));
   if(ds.length!==1||seenDays.has(ds[0]))throw Error('No se reconoce un día único para cada columna PIS Necesarios.');
   const d=ds[0];seenDays.add(d);const hours=new Set();
   for(let r=mandatoryHeader+1;r<rows.length;r++){
    const line=rows[r];if(/^TOTAL(?:ES)?\b/.test(caption(line[hc]))){totals[d]=cellText(line[col]).replace(/,/g,'');break}
    const h=time(line[hc],r,hc);if(h<0)continue;
    if(hours.has(h))throw Error('Hora repetida en '+days[d]+': '+hour(h));
    hours.add(h);const v=cellText(line[col]);grid[h+1][d+1]=v;if(/^\d+$/.test(v))sums[d]+=Number(v);
   }
  }
  return {table:grid,sums,totals:totals.some(Boolean)?totals:null,metric:'PIS Necesarios'};
 }
 const singleHeadings=rows.flatMap((row,r)=>{
  const nonempty=row.filter(v=>cellText(v)!=='');
  return nonempty.length===1&&dayList(nonempty[0]).length===1&&opOf(nonempty[0])<0?[{r,d:dayList(nonempty[0])[0]}]:[];
 });
 const split=singleHeadings.flatMap(({r,d},j)=>{
  const end=singleHeadings[j+1]?.r??rows.length;
  for(let opRow=r+1;opRow<Math.min(end,r+9);opRow++){
   const opCols=indices(rows[opRow],v=>opOf(v)>=0);
   if(!opCols.length)continue;
   for(let hrRow=opRow+1;hrRow<Math.min(end,opRow+7);hrRow++){
    const hs=indices(rows[hrRow],v=>/^(HORA(?:RIO|S)?|BLOQUE|INTERVALO)$/.test(norm(v)));
    if(!hs.length)continue;
    const cols=opCols.flatMap((c,i)=>{
     const merged=merges.find(m=>m.s.r<=opRow&&opRow<=m.e.r&&m.s.c===c&&m.e.c>c);
     const edge=opCols[i+1]??(merged?merged.e.c+1:Math.max(...rows.slice(hrRow,end).map(row=>row.length))),hc=hs.filter(h=>h>=c&&h<edge);
     if(hc.length!==1)return [];
     const h=hc[0], explicit=indices(rows[hrRow],v=>/^(CANTIDAD|ESPACIOS|CITAS|CUPO)(?:\s|$)/.test(norm(v))).filter(k=>k>h&&k<edge);
     if(explicit.length>1||h+1>=edge)throw Error('Hay más de una columna posible para '+days[d]+' '+ops[opOf(rows[opRow][c])]+'.');
     return [{h,c:explicit[0]??h+1,t:d*2+opOf(rows[opRow][c])}];
    });
    if(cols.length===opCols.length)return [{cols,start:hrRow+1,end}];
   }
  }
  return [];
 });
 if(split.length){
  if(split.length!==singleHeadings.length)throw Error('No se pudieron interpretar todos los bloques diarios. Revisa la hoja de origen.');
  for(const block of split)for(const {h,c,t} of block.cols){
   if(mapped.has(t))throw Error('Hay dos bloques para '+header[t+1]+'. Selecciona una hoja con una sola programación.');
   mapped.add(t);let count=0;
   for(let i=block.start;i<block.end;i++){
    const row=rows[i];if(/^TOTAL(?:ES)?\b/.test(norm(row[h]))){totals[t]=cellText(row[c]).replace(/,/g,'');break;}
    const n=time(row[h],i,h);if(n>=0){save(n,t,row[c]);count++;}
   }
   if(!count)throw Error('No se reconocieron los horarios de '+header[t+1]+'.');
  }
  return snapshot();
 }
  
 for(let r=0;r<rows.length;r++){
  const opCols=indices(rows[r],v=>opOf(v)>=0);
  if(opCols.length<2)continue;
  const cols=[];let group=[];
  for(const c of opCols){
   let ds=dayList(rows[r][c]);
   for(let dr=1;!ds.length&&dr<=3&&r-dr>=0;dr++)ds=dayList(label(r-dr,c));
   if(ds.length)group=ds;
   if(!group.length)break;
   for(const d of group)cols.push([c,d*2+opOf(rows[r][c])]);
  }
  if(!cols.length||new Set(cols.map(x=>x[0])).size!==opCols.length)continue;
  const first=opCols[0];
  const hc=Array.from({length:first},(_,i)=>i).filter(c=>rows.slice(Math.max(0,r-3),r+2).some(row=>/^(HORA(?:RIO|S)?|BLOQUE|INTERVALO)$/.test(norm(row[c]))));
  if(!hc.length){
   for(let c=0;c<first;c++)if(rows.slice(r+1,r+35).filter((row,i)=>time(row[c],r+1+i,c)>=0).length>=2)hc.push(c);
  }
  if(hc.length!==1)throw Error('No se pudo identificar una sola columna de horarios.');
  if(new Set(cols.map(x=>x[1])).size!==cols.length)throw Error('Hay columnas de día y operación duplicadas. Revisa el encabezado.');
  for(let i=r+1;i<rows.length;i++){
   const row=rows[i],h=time(row[hc[0]],i,hc[0]);
   if(/^TOTAL(?:ES)?\b/.test(norm(row[hc[0]])))for(const [c,t] of cols)totals[t]=cellText(row[c]).replace(/,/g,'');
   if(h>=0)for(const [c,t] of cols)save(h,t,row[c]);
  }
  if(written.size)return snapshot();
 }
 const alternative=excelMatrix(rows,sheetName);
 const sums=header.slice(1).map((_,c)=>alternative.table.slice(1).reduce((n,row)=>n+(/^\d+$/.test(row[c+1])?Number(row[c+1]):0),0));
 return {...alternative,sums};
}
let excelPreview=null,pisOnly=false;
const opLabel=document.createElement('label');opLabel.hidden=true;opLabel.append('Operación para enviar PIS Necesarios ');
const opSelect=document.createElement('select');opSelect.append(new Option('Selecciona IMPO o EXPO',''),new Option('IMPO','Impo'),new Option('EXPO','Expo'));opLabel.append(opSelect);q('Validate').before(opLabel);
opSelect.onchange=changed;

async function extract(){
 if(book){
  const name=q('Sheet').value;let rows,merges;
  if(book.readRows){({rows,merges}=await book.readRows(name))}
  else{const X=window.XLSX,ws=book.Sheets[name];rows=X.utils.sheet_to_json(ws,{header:1,range:0,raw:false,defval:''});merges=ws['!merges']||[]}
  const result=matchWorksheet(rows,merges,name);sourceTotals=result.totals;excelPreview=result;return result.table
 }
 if(pdf){const p=await pdf.getPage(Number(q('Sheet').value)),vp=p.getViewport({scale:2}),txt=await p.getTextContent();try{return asRows(txt.items.filter(x=>x.str?.trim()).map(x=>{const [a,b]=vp.convertToViewportPoint(x.transform[4],x.transform[5]);return {t:x.str,x:a+x.width,y:b-x.height,h:x.height*2}}))}catch{}const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await p.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;return ocr(cv)}
 return ocr(sourceFile)
}
function options(items){q('Sheet').replaceChildren(...items.map(([label,val])=>new Option(label,val)));q('Sheet').hidden=items.length<2}
async function read(newFile){if(q('File').disabled)return;const previousTotals=sourceTotals,previousImage=q('Original').getAttribute('src'),previousHidden=q('Original').hidden;const owner=window.ccttCurrentNavUser;q('File').disabled=q('Sheet').disabled=true;q('Validate').disabled=true;changed();sourceTotals=null;q('Original').hidden=true;say('Leyendo la matriz…');try{
 if(newFile){sourceFile=q('File').files[0];if(!sourceFile)return;book=pdf=null;options([]);
 if(/\.xlsx?$/i.test(sourceFile.name)){if(/\.xlsx$/i.test(sourceFile.name)&&window.JSZip){book=await localWorkbook(sourceFile)}else{const X=await lib('XLSX','https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');book=X.read(await sourceFile.arrayBuffer(),{type:'array'})}options(book.SheetNames.map(n=>[n,n]))}
 else if(/\.pdf$/i.test(sourceFile.name)){if(!window.pdfjsLib)throw Error('El lector PDF no está disponible.');pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';pdf=await pdfjsLib.getDocument({data:await sourceFile.arrayBuffer()}).promise;options(Array.from({length:pdf.numPages},(_,i)=>['Página '+(i+1),i+1]))}}
 excelPreview=null;imageNote='';const result=await extract();if(owner!==window.ccttCurrentNavUser)return;data=result;pisOnly=excelPreview?.metric==='PIS Necesarios';opLabel.hidden=!pisOnly;opSelect.value='';sourceName=sourceFile.name+(pisOnly&&(book||pdf)?' · '+q('Sheet').value:'');q('Totals').value=sourceTotals?formatTotals(sourceTotals):'';anchor=end=[0,0];render();say('Matriz importada. Contrasta los horarios, cantidades y totales con el documento original.'+(imageNote?' '+imageNote:'')+' · espacios 20261230h');
 if(pisOnly){q('Summary').textContent=days.map((d,i)=>d+' · '+excelPreview.sums[i]).join('\n');say('PIS Necesarios importado'+(book?' desde la hoja «'+q('Sheet').value+'»':pdf?' desde la página '+q('Sheet').value:'')+'. Verifica las cantidades y elige la operación de destino antes de enviar. · espacios 20261230h')}
 else if(excelPreview){const {sums,totals}=excelPreview; const notes=days.map((d,i)=>d+' · IMPO '+sums[2*i]+' / EXPO '+sums[2*i+1]);const gaps=data.slice(1).flatMap(row=>row.slice(1)).filter(x=>x==='').length;if(gaps)notes.push('Celdas vacías pendientes de revisión: '+gaps+'.');const diff=totals?.flatMap((v,i)=>/^\d+$/.test(v)&&Number(v)!==sums[i]?[header[i+1]+': '+sums[i]+' calculado / '+v+' en Excel']:[])??[];if(diff.length)notes.push('Diferencias con los totales del Excel: '+diff.join('; '));q('Summary').textContent=notes.join('\n');}
 }catch(e){sourceTotals=previousTotals;if(previousImage)q('Original').src=previousImage;q('Original').hidden=previousHidden;say('No se importó el archivo. La hoja anterior se conserva. '+e.message)}finally{q('File').disabled=q('Sheet').disabled=q('Validate').disabled=false;if(owner===window.ccttCurrentNavUser)scheduleMatrixDraft()}}
q('File').onchange=()=>read(true);q('Sheet').onchange=()=>read(false);
function validated(){const terminal=norm(q('Terminal').value);if(!terminal||terminal.length>80)throw Error('Selecciona o escribe el nombre exacto del cesionario en PIS.');
 if(pisOnly){
  const op=opSelect.value;if(!ops.includes(op))throw Error('Selecciona la operación que recibirá PIS Necesarios.');
  const cols=days.map(d=>data[0].findIndex(v=>norm(v)===norm(d)));
  if(cols.some(c=>c<1)||days.some(d=>data[0].filter(v=>norm(v)===norm(d)).length!==1))throw Error('Revisa los siete encabezados de día.');
  const records=[],totals=Array(7).fill(0),hours=new Set();
  for(const row of data.slice(1)){
   if(row.every(v=>!String(v).trim()))continue;
   const h=hourIndex(row[0]);if(h<0||hours.has(h))throw Error('Revisa el horario '+row[0]+'.');hours.add(h);
   for(let d=0;d<7;d++){const v=String(row[cols[d]]??'').trim();if(!/^\d{1,6}$/.test(v))throw Error('Revisa '+days[d]+' '+hour(h)+'.');totals[d]+=Number(v);records.push({day:d,hour:hour(h),terminal,op,value:String(Number(v))})}
  }
  if(hours.size!==24)throw Error('Se requieren los 24 horarios.');
  if(sourceTotals)for(let d=0;d<7;d++)if(/^\d+$/.test(sourceTotals[d])&&Number(sourceTotals[d])!==totals[d])throw Error('Revisa '+days[d]+': suma '+totals[d]+', total del documento '+sourceTotals[d]+'.');
  return {terminal,zone:q('Zone').value,records,totals,name:sourceName,operation:op};
 }
 const rows=normalizeRows(data),records=[],totals=Array(14).fill(0);for(let h=0;h<24;h++)for(let c=0;c<14;c++){const v=rows[h+1][c+1];if(!/^\d{1,6}$/.test(v))throw Error('Revisa '+header[c+1]+' a las '+hour(h)+'. Se requiere una cantidad entera, incluido el cero.');records.push({day:Math.floor(c/2),hour:hour(h),terminal,op:ops[c%2],value:String(Number(v))});totals[c]+=Number(v)}
 if(sourceTotals){for(let i=0;i<14;i++){if(/^\d+$/.test(sourceTotals[i]) && totals[i]!==Number(sourceTotals[i]))throw Error(header[i+1]+': suma '+totals[i]+', total leído '+sourceTotals[i]+'. Verifica ambos contra el original. Si el total leído es incorrecto, corrígelo en «Totales del documento».')}}
 return {terminal,zone:q('Zone').value,records,totals,name:sourceName||'Captura manual'}}
function parseTotals(text){
 const expected=pisOnly?7:14,raw=String(text??'').trim();
 if(!raw)return null;
 const clean=t=>/^\d{1,3}(?:[.,]\d{3})+$/.test(t)?t.replace(/[.,]/g,''):t;
 const spaced=raw.split(/[\s;]+/).filter(Boolean);
 if(spaced.length===expected)return spaced.map(clean);
 const atoms=raw.split(/[\s;,]+/).filter(Boolean);
 if(atoms.length===expected)return atoms.map(clean);
 const found=[],dead=new Set();
 (function walk(i,acc){
  if(found.length>1||acc.length>expected)return;
  const need=expected-acc.length,rem=atoms.length-i;
  if(rem<need||rem>need*3)return;
  if(i===atoms.length){if(!need)found.push(acc.slice());return}
  const key=i+':'+acc.length;if(dead.has(key))return;
  const before=found.length;
  walk(i+1,[...acc,clean(atoms[i])]);
  if(/^\d{1,3}$/.test(atoms[i])){
   let value=atoms[i],j=i;
   while(j+1<atoms.length&&/^\d{3}$/.test(atoms[j+1])&&Number(value+atoms[j+1])<=99999){j++;value+=atoms[j];walk(j+1,[...acc,value])}
  }
  if(found.length===before)dead.add(key);
 })(0,[]);
 if(found.length===1)return found[0];
 return spaced.length>1?spaced.map(clean):atoms.map(clean);
}
const formatTotals=list=>list.every(v=>/^\d+$/.test(v))?list.map(v=>Number(v).toLocaleString('es-MX')).join('  '):list.join('\t');
q('Totals').oninput=()=>{sourceTotals=parseTotals(q('Totals').value);changed()};
q('Totals').onchange=()=>{const parsed=parseTotals(q('Totals').value);if(parsed&&parsed.length===(pisOnly?7:14)&&parsed.every(v=>/^\d+$/.test(v)))q('Totals').value=formatTotals(parsed)};
q('Validate').onclick=()=>{try{if(sourceTotals && sourceTotals.length!==(pisOnly?7:14))throw Error('Revisa la cantidad de totales esperados: '+(pisOnly?7:14)+'.');batch=validated();q('Summary').textContent=days.map((d,i)=>pisOnly?d+' · '+batch.operation+' '+batch.totals[i]:d+' · IMPO '+batch.totals[i*2]+' / EXPO '+batch.totals[i*2+1]).join('\n');q('Send').disabled=false;say(batch.records.length+' cantidades válidas. Compara los totales por día antes de enviar.')}catch(e){changed();say(e.message)}};
q('Terminal').oninput=()=>{const t=norm(q('Terminal').value);q('Zone').value=['HAZESA','CONTECON'].includes(t)?'norte':'sur';changed()};q('Zone').onchange=changed;
async function api(action,body={}){const token=await window.ccttCloudGetToken();const r=await fetch('https://cctt-admin.bryanwebhub.workers.dev/',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,...body})});const d=await r.json();if(!r.ok)throw Error(d.error||'Solicitud rechazada');return d}
q('Send').onclick=async()=>{if(!batch)return;const rev=revision;try{await api('spaces-access');if(rev!==revision)return;const nonce=crypto.randomUUID(),result=new Promise((resolve,reject)=>{const done=e=>{if(e.source!==window||e.origin!==location.origin||e.data?.type!=='cctt-matrix-result'||e.data.nonce!==nonce)return;clearTimeout(timer);window.removeEventListener('message',done);e.data.error?reject(Error(e.data.error)):resolve()};const timer=setTimeout(()=>{window.removeEventListener('message',done);reject(Error('La extensión no confirmó la recepción. Comprueba que esté actualizada y recarga la página.'))},4000);window.addEventListener('message',done)});window.postMessage({type:'cctt-matrix-send',nonce,batch},location.origin);await result;say('Matriz recibida. En Replicar espacios selecciona «Usar matriz validada» y compara con el destino.')}catch(e){say(e.message)}};
function reset(){pisOnly=false;opLabel.hidden=true;opSelect.value='';q('Original').removeAttribute('src');q('Original').hidden=true;q('Totals').value='';sourceTotals=null;data=blank();sourceName='';sourceFile=pdf=book=null;anchor=end=[0,0];q('File').value=q('Terminal').value='';options([]);changed();render();say('')}
const clearButton=document.createElement('button');
clearButton.type='button';clearButton.className='btn';clearButton.textContent='Limpiar tabla';
q('DelCol').after(clearButton);
clearButton.onclick=()=>{
 if(q('File').disabled){say('Espera a que termine la lectura del documento.');return}
 const terminal=q('Terminal').value;
 reset();q('Terminal').value=terminal;excelPreview=null;
 say('Tabla limpia. Puedes volver a seleccionar el mismo archivo o importar otra programación.');
};
let draftOwner='',queued=false,restoring=false;
function matrixKey(){return 'cctt:matriz:borrador:1:'+encodeURIComponent(draftOwner)}
function canDraft(){return draftOwner&&draftOwner===window.ccttCurrentNavUser&&window.ccttCanAccess?.(ID)}
function saveMatrixDraft(){
 if(!canDraft()||restoring||q('File').disabled)return;
 try{localStorage.setItem(matrixKey(),JSON.stringify({data,sourceName,sourceTotals,pisOnly,operation:opSelect.value,terminal:q('Terminal').value,zone:q('Zone').value,totalsText:q('Totals').value}))}
 catch{say('No se pudo guardar el borrador en este navegador.')}
}
function scheduleMatrixDraft(){
 if(queued||!canDraft()||restoring)return;queued=true;const user=draftOwner;
 queueMicrotask(()=>{queued=false;if(user===draftOwner)saveMatrixDraft()})
}
function restoreMatrixDraft(){
 const user=window.ccttCurrentNavUser;if(!user||user===draftOwner||!window.ccttCanAccess?.(ID))return;
 restoring=true;draftOwner=user;
 try{reset();const raw=localStorage.getItem(matrixKey());if(!raw)return;
 const d=JSON.parse(raw);if(!Array.isArray(d.data)||!d.data.length||!d.data.every(r=>Array.isArray(r)&&r.length===d.data[0].length))return;
 data=d.data;sourceName=d.sourceName||'';sourceTotals=d.sourceTotals??null;pisOnly=d.pisOnly===true;opLabel.hidden=!pisOnly;opSelect.value=d.operation||'';q('Terminal').value=d.terminal||'';q('Zone').value=d.zone==='norte'?'norte':'sur';q('Totals').value=d.totalsText||'';if(sourceTotals&&sourceTotals.length===(pisOnly?7:14)&&sourceTotals.every(v=>/^\d+$/.test(v)))q('Totals').value=formatTotals(sourceTotals);render();say('Borrador recuperado'+(sourceName?' · '+sourceName:'')+'. Son datos guardados de una importación anterior; para reprocesar el documento, selecciónalo de nuevo en «Documento». Valida la matriz antes de enviarla. · espacios 20261230h');
 }catch{say('No se pudo recuperar el borrador de matriz.')}finally{restoring=false}
}
grid.addEventListener('input',e=>{const t=e.target;if(t.isContentEditable&&t.matches('td')){data[t.parentNode.rowIndex][t.cellIndex]=t.textContent;scheduleMatrixDraft();updateSums()}});
window.addEventListener('pagehide',saveMatrixDraft);
for(const event of ['cctt:cloud-account','cctt:access-updated','cctt:draft-page'])window.addEventListener(event,restoreMatrixDraft);
window.addEventListener('cctt:logout',()=>{draftOwner='';reset()});
render();restoreMatrixDraft();
})();
