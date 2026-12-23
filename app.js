
'use strict';
const $=id=>document.getElementById(id), C=$('preview'), ctx=C.getContext('2d');
let img=null, crop=null, mode='crop', view=null, drag=null, fileName='painel', busy=false, customMode=false, customValue=100;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2}), mm=n=>n*72/25.4;
const label=(r,c)=>{let s='',n=r+1;while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s+(c+1)};
function diameter(){return clamp(Number($('diameter').value)||100,1,1000)*10}
function config(){
 const d=diameter(), landscape=$('orientation').value==='landscape', w=landscape?297:210,h=landscape?210:297,m=Number($('margin').value),o=Number($('overlap').value),pw=w-2*m,ph=h-2*m,sx=pw-o,sy=ph-o;
 const nx=Math.max(1,Math.ceil(d/sx)),ny=Math.max(1,Math.ceil(d/sy)),x0=(d-nx*sx)/2,y0=(d-ny*sy)/2,tiles=[];
 for(let r=0;r<ny;r++)for(let c=0;c<nx;c++){const x=x0+c*sx,y=y0+r*sy,dx=clamp(d/2,x,x+sx)-d/2,dy=clamp(d/2,y,y+sy)-d/2;if(!$('omit').checked||dx*dx+dy*dy<(d/2)**2)tiles.push({r,c,x,y,id:label(r,c)});}
 const ids=new Set(tiles.map(t=>t.id));for(const t of tiles){t.left= t.c>0&&ids.has(label(t.r,t.c-1));t.top=t.r>0&&ids.has(label(t.r-1,t.c));t.right=t.c<nx-1&&ids.has(label(t.r,t.c+1));t.bottom=t.r<ny-1&&ids.has(label(t.r+1,t.c));}
 return {d,w,h,m,o,pw,ph,sx,sy,nx,ny,x0,y0,tiles};
}
function showMode(m){mode=m;$('cropTab').classList.toggle('active',m==='crop');$('gridTab').classList.toggle('active',m==='grid');render()}
$('cropTab').onclick=()=>showMode('crop');$('gridTab').onclick=()=>showMode('grid');
function center(){crop={x:img.width/2,y:img.height/2,r:Math.min(img.width,img.height)/2};syncCrop()}
function syncCrop(){if(!img)return;const max=Math.min(img.width,img.height)/2;crop.r=clamp(crop.r,max*.05,max);crop.x=clamp(crop.x,crop.r,img.width-crop.r);crop.y=clamp(crop.y,crop.r,img.height-crop.r);$('radius').value=crop.r/max*100;$('radiusText').textContent=Math.round(crop.r/max*100)+'%';render()}
function detect(){
 if(!img)return;const s=Math.min(1,420/Math.max(img.width,img.height)),w=Math.max(1,Math.round(img.width*s)),h=Math.max(1,Math.round(img.height*s)); const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const data=g.getImageData(0,0,w,h).data;
 const pixel=(x,y)=>{let a=(y*w+x)*4;return [data[a],data[a+1],data[a+2],data[a+3]]};const corners=[pixel(0,0),pixel(w-1,0),pixel(0,h-1),pixel(w-1,h-1)];const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 let bg=corners.find(p=>corners.filter(q=>dist(p,q)<45).length>=3),alpha=corners.filter(p=>p[3]<40).length>=3;
 if(!bg&&!alpha){center();$('status').textContent='Sem fundo uniforme: recorte central aplicado. Ajuste o círculo manualmente.';return}
 let xs=new Array(w).fill(0),ys=new Array(h).fill(0),n=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){let p=pixel(x,y);if(alpha?p[3]>70:p[3]>70&&dist(p,bg)>48){xs[x]++;ys[y]++;n++;}}
 function bounds(a,threshold){let lo=a.findIndex(v=>v>=threshold),hi=a.length-1;while(hi>=0&&a[hi]<threshold)hi--;return [lo,hi]}
 let [l,r]=bounds(xs,Math.max(2,h*.025)),[t,b]=bounds(ys,Math.max(2,w*.025)),bw=r-l+1,bh=b-t+1,fill=n/(bw*bh);
 if(l>=0&&t>=0&&bw>15&&bh>15&&Math.min(bw,bh)/Math.max(bw,bh)>.84&&fill>.37&&fill<.91){
  crop={x:(l+r+1)/2/s,y:(t+b+1)/2/s,r:Math.min(bw,bh)/2/s};syncCrop();$('status').textContent='Círculo identificado. Confira o contorno e ajuste se necessário.';
 }else{center();$('status').textContent='Recorte circular central aplicado. Ajuste a posição e o tamanho se necessário.';}
}
async function load(file){if(!file)return;if(!file.type.startsWith('image/')&&!/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name)){$('status').textContent='Escolha um arquivo de imagem (JPG, PNG ou WebP).';return}const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();img=image;fileName=file.name.replace(/\.[^.]+$/,'');$('fileTitle').textContent=file.name;$('fileInfo').textContent=img.width+' × '+img.height+' pixels · Toque para trocar';for(let id of ['detect','reset','radius','download'])$(id).disabled=false;$('empty').style.display='none';showMode('crop');detect()}catch(e){$('status').textContent='Não foi possível abrir a imagem. Tente JPG ou PNG.'}finally{URL.revokeObjectURL(url)}}
$('file').onchange=e=>{load(e.target.files[0]);e.target.value=''};const drop=$('drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')};drop.ondragleave=()=>drop.classList.remove('drag');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');load(e.dataTransfer.files[0])};
$('detect').onclick=()=>{showMode('crop');detect()};$('reset').onclick=()=>{showMode('crop');center();$('status').textContent='Recorte centralizado.'};$('radius').oninput=()=>{crop.r=Math.min(img.width,img.height)/2*Number($('radius').value)/100;syncCrop()};
$('sizes').onclick=e=>{const button=e.target.closest('button');if(!button)return;let v=button.dataset.value;if(v){if(customMode)customValue=diameter()/10;customMode=false;$('diameter').value=v;render()}else if(button.id==='customSize'){if(!customMode){customMode=true;$('diameter').value=customValue;render()}$('diameter').focus();$('diameter').select()}};for(let id of ['diameter','orientation','margin','overlap','guide','omit'])$(id).addEventListener('input',render);$('diameter').onchange=()=>{$('diameter').value=diameter()/10;render()};
function circular(g,x,y,d,srcImg,srcCrop){srcImg=srcImg||img;srcCrop=srcCrop||crop;g.save();g.beginPath();g.arc(x+d/2,y+d/2,d/2,0,Math.PI*2);g.clip();g.fillStyle='white';g.fillRect(x,y,d,d);g.drawImage(srcImg,srcCrop.x-srcCrop.r,srcCrop.y-srcCrop.r,2*srcCrop.r,2*srcCrop.r,x,y,d,d);g.restore()}
function render(){
 let q=config();document.querySelectorAll('#sizes button').forEach(b=>{let selected=customMode?b.id==='customSize':Number(b.dataset.value)*10===q.d;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});$('customField').hidden=!customMode;$('customSize').setAttribute('aria-expanded',String(customMode));$('metricSize').textContent=fmt(q.d/1000)+' m';$('metricGrid').textContent=q.nx+' × '+q.ny;$('metricPages').textContent=q.tiles.length+($('guide').checked?1:0)+' folhas';$('metricDpi').textContent=img&&crop?Math.round(crop.r*2/(q.d/25.4))+' dpi':'—';
 ctx.clearRect(0,0,C.width,C.height);if(!img||!crop)return;
 if(mode==='crop'){ $('previewHelp').textContent='Arraste o círculo para mover o recorte.';let s=Math.min((C.width-55)/img.width,(C.height-55)/img.height),x=(C.width-img.width*s)/2,y=(C.height-img.height*s)/2;view={s,x,y};ctx.drawImage(img,x,y,img.width*s,img.height*s);ctx.fillStyle='rgba(18,31,22,.62)';ctx.beginPath();ctx.rect(x,y,img.width*s,img.height*s);ctx.arc(x+crop.x*s,y+crop.y*s,crop.r*s,0,Math.PI*2,true);ctx.fill('evenodd');ctx.beginPath();ctx.arc(x+crop.x*s,y+crop.y*s,crop.r*s,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='#6c4de6';ctx.lineWidth=2;ctx.setLineDash([8,7]);ctx.stroke();ctx.setLineDash([]);for(let a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){ctx.beginPath();ctx.arc(x+(crop.x+Math.cos(a)*crop.r)*s,y+(crop.y+Math.sin(a)*crop.r)*s,6,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#6c4de6';ctx.stroke()}C.style.cursor='grab';
 }else{$('previewHelp').textContent=q.tiles.length+' folhas de arte, numeradas para montagem.';view=null;C.style.cursor='default';const s=Math.min((C.width-50)/(q.nx*q.sx),(C.height-50)/(q.ny*q.sy)),x=(C.width-q.d*s)/2,y=(C.height-q.d*s)/2;circular(ctx,x,y,q.d*s);ctx.strokeStyle='#243c30';ctx.lineWidth=.9;for(const t of q.tiles){let tx=x+t.x*s,ty=y+t.y*s;ctx.strokeRect(tx,ty,q.sx*s,q.sy*s);ctx.fillStyle='rgba(255,255,255,.94)';ctx.fillRect(tx+2,ty+2,29,16);ctx.fillStyle='#264d38';ctx.font='bold 11px sans-serif';ctx.fillText(t.id,tx+5,ty+14)}}
}
function pt(e){const r=C.getBoundingClientRect();return {x:(e.clientX-r.left)*C.width/r.width,y:(e.clientY-r.top)*C.height/r.height}}
C.onpointerdown=e=>{if(!view||!crop)return;const p=pt(e),ix=(p.x-view.x)/view.s,iy=(p.y-view.y)/view.s,d=Math.hypot(ix-crop.x,iy-crop.y);drag={dx:ix-crop.x,dy:iy-crop.y,resize:Math.abs(d-crop.r)*view.s<16};if(d>crop.r&&!drag.resize){crop.x=ix;crop.y=iy;drag.dx=drag.dy=0;syncCrop()}C.setPointerCapture(e.pointerId);C.style.cursor='grabbing'};
C.onpointermove=e=>{if(!drag||!view)return;let p=pt(e),x=(p.x-view.x)/view.s,y=(p.y-view.y)/view.s;if(drag.resize)crop.r=Math.hypot(x-crop.x,y-crop.y);else{crop.x=x-drag.dx;crop.y=y-drag.dy}syncCrop();C.style.cursor='grabbing'};C.onpointerup=C.onpointercancel=()=>{drag=null;C.style.cursor='grab'};
/* Minimal PDF writer. One shared JPEG, vector clipping and A4 media boxes. */
const enc=new TextEncoder(),str=s=>enc.encode(s),num=n=>Number(n.toFixed(3)),esc=s=>Array.from(String(s),c=>{let n=c.charCodeAt(0);return n>255?'?':n>126?'\\'+n.toString(8).padStart(3,'0'):['\\','(',')'].includes(c)?'\\'+c:c}).join('');
// Mensagens originais do PDF fornecido, com medidas reais das fontes do PDF.
const messages = [["Obrigado pela preferência!", "Que sua comemoração seja cheia de alegria e boas memórias."], ["Feito com carinho", "Cada detalhe foi pensado para tornar seu momento ainda mais especial."], ["Minha gratidão!", "Obrigado pela confiança e por permitir que eu faça parte desta celebração."], ["Celebre a vida", "Que nunca faltem motivos para sorrir, agradecer e comemorar."], ["Pequenos detalhes", "Que os pequenos detalhes se transformem em grandes lembranças."], ["Que Deus abençoe!", "Que sua celebração seja iluminada por paz, amor e felicidade."], ["Memórias felizes", "Que os sorrisos de hoje se tornem as mais belas lembranças de amanhã."], ["Um toque especial", "Mais do que decoração, carinho em cada detalhe."], ["Espalhe alegria", "Colecione sorrisos, compartilhe abraços e celebre a felicidade."], ["Até a próxima!", "Espero fazer parte de muitas outras comemorações suas."], ["Viva o agora", "Aproveite cada instante e guarde com carinho o que realmente importa."], ["Momentos que encantam", "Que este dia seja tão especial quanto as pessoas que o celebram."], ["Muito obrigado!", "Sua confiança torna meu trabalho ainda mais gratificante."], ["Dias inesquecíveis", "Que esta ocasião seja lembrada sempre com um sorriso."], ["O melhor da festa", "Estar junto de quem amamos é o maior motivo para celebrar."], ["Sorrisos de sobra", "Que a alegria de hoje acompanhe você por muito tempo."], ["Gratidão e alegria", "Que cada nova conquista seja motivo de uma linda celebração."], ["Um dia especial", "Desejo que tudo aconteça com leveza, amor e muita felicidade."], ["Tudo feito com amor", "O carinho transforma coisas simples em momentos extraordinários."], ["Celebre cada conquista", "Cada passo merece ser reconhecido e comemorado."], ["Alegria compartilhada", "A felicidade fica ainda maior quando é dividida com quem amamos."], ["Boas lembranças", "Que as melhores histórias comecem com momentos como este."], ["Um mundo de sorrisos", "Que não faltem alegria, boas companhias e motivos para sorrir."], ["Com muito carinho", "Espero que este pequeno detalhe deixe seu dia ainda mais bonito."], ["Obrigado pela escolha!", "É uma alegria contribuir para um momento tão importante."], ["A vida merece festa", "Que cada ocasião seja uma oportunidade de reunir pessoas queridas."], ["O valor dos momentos", "O tempo passa, mas as lembranças felizes permanecem."], ["Sonhos e realizações", "Que este dia renove sua esperança e inspire novas conquistas."], ["Felicidade em cada detalhe", "Que tudo ao seu redor seja motivo de alegria e gratidão."], ["Um abraço de gratidão", "Receba meu agradecimento sincero por confiar no meu trabalho."], ["Que seja lindo!", "Desejo que sua comemoração supere suas melhores expectativas."], ["O encanto de celebrar", "Que a beleza deste momento permaneça viva em sua memória."], ["Paz e felicidade", "Que este dia seja cercado de afeto, união e boas energias."], ["Valorize o presente", "Aproveite as pessoas, os abraços e a felicidade de estar aqui."], ["Criando boas memórias", "Que esta celebração seja mais uma página feliz da sua história."], ["Seu momento, sua história", "Cada comemoração é única e merece ser vivida intensamente."], ["Que venham novas alegrias", "Desejo muitos outros dias especiais para você e sua família."], ["A arte de celebrar", "Que a simplicidade dos bons momentos faça seu coração sorrir."], ["Um agradecimento especial", "Obrigado por valorizar meu trabalho e acreditar no que faço."], ["Felicidades sempre!", "Que a vida reserve muitos motivos para você continuar comemorando."]];
const messageWidths = {"Helvetica": {" ": 278, "!": 278, ",": 278, ".": 278, ":": 278, "A": 667, "B": 667, "C": 722, "D": 722, "E": 667, "F": 611, "G": 778, "L": 556, "M": 833, "O": 778, "P": 667, "Q": 778, "R": 722, "S": 667, "T": 611, "U": 722, "V": 667, "a": 556, "b": 556, "c": 500, "d": 556, "e": 556, "f": 278, "g": 556, "h": 556, "i": 222, "j": 222, "l": 222, "m": 833, "n": 556, "o": 556, "p": 556, "q": 556, "r": 333, "s": 500, "t": 278, "u": 556, "v": 500, "x": 500, "z": 500, "É": 667, "á": 556, "ã": 556, "ç": 500, "é": 556, "ê": 556, "í": 278, "ó": 556, "õ": 556, "ú": 556}, "Helvetica-Bold": {" ": 278, "!": 333, ",": 278, ".": 278, ":": 333, "A": 722, "B": 722, "C": 722, "D": 722, "E": 667, "F": 611, "G": 778, "L": 611, "M": 833, "O": 778, "P": 667, "Q": 778, "R": 722, "S": 667, "T": 611, "U": 722, "V": 667, "a": 556, "b": 611, "c": 556, "d": 611, "e": 556, "f": 333, "g": 611, "h": 611, "i": 278, "j": 278, "l": 278, "m": 889, "n": 611, "o": 611, "p": 611, "q": 611, "r": 389, "s": 556, "t": 333, "u": 611, "v": 556, "x": 556, "z": 500, "É": 667, "á": 556, "ã": 556, "ç": 556, "é": 556, "ê": 556, "í": 278, "ó": 611, "õ": 611, "ú": 611}};
const messageSignature='Ass.: Tarcisio o Lago';
function textWidth(s,size,bold=false){
 const widths=messageWidths[bold?'Helvetica-Bold':'Helvetica'];
 return mm(1)**-1*size*Array.from(s).reduce((sum,c)=>sum+(widths[c]??600),0)/1000;
}
function wrapMessage(s,width,size,bold=false){
 const lines=[];let line='';
 for(const word of s.split(' ')){
  if(textWidth(word,size,bold)>width)return null;
  const next=line?line+' '+word:word;
  if(textWidth(next,size,bold)>width){lines.push(line);line=word}else line=next;
 }
 if(line)lines.push(line);
 return lines;
}
function shuffleMessages(){
 const order=messages.slice();
 for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 return order;
}
// Only the waste inside the main tile is eligible. Insets keep away from
// every cut, glue strip, footer ruler and header, even on landscape pages.
function wasteRects(q,t){
 const inset=5,L=q.m+inset,R=q.m+q.sx-inset,B=q.h-q.m-q.sy+inset,T=q.h-q.m-inset;
 const cx=q.m-t.x+q.d/2,cy=q.h-q.m+t.y-q.d/2,rad=q.d/2+4;
 const safe=(x,y,w,h)=>{
  const dx=clamp(cx,x,x+w)-cx,dy=clamp(cy,y,y+h)-cy;
  return dx*dx+dy*dy>=rad*rad;
 };
 const out=[];
 for(const right of [false,true])for(const upper of [false,true]){
  for(let w=38;w<=Math.min(120,R-L);w+=3){
   const x=right?R-w:L;
   let lo=0,hi=T-B;
   for(let k=0;k<15;k++){const h=(lo+hi)/2,y=upper?T-h:B;if(safe(x,y,w,h))lo=h;else hi=h}
   const h=Math.min(lo,50);
   if(h>=19)out.push({x,y:upper?T-h:B,w,h});
  }
 }
 return out;
}
function fitMessage(q,t,order){
 const rects=wasteRects(q,t);
 if(!rects.length)return null;
 for(let i=0;i<order.length;i++){
  const message=order[i];
  let best=null;
  for(const r of rects){
   const title=wrapMessage(message[0],r.w-6,12,true),body=wrapMessage(message[1],r.w-6,10);
   if(!title||!body||textWidth(messageSignature,9)>r.w-6)continue;
   const rows=[...title.map(text=>({text,size:12,bold:true,step:5.3})),...body.map(text=>({text,size:10,bold:false,step:4.4})),{text:messageSignature,size:9,bold:false,step:4.1}];
   const height=rows.reduce((s,row)=>s+row.step,0)+3;
   if(height+4>r.h)continue;
   const score=r.w-2*height;
   if(!best||score>best.score)best={r,rows,height,score};
  }
  if(best){order.splice(i,1);return best;}
 }
 return null;
}

// Os brasões ocupam somente sobras descartáveis da folha, sem alterar a frase.
const schoolLogoPaths=[window.LAGO_ASSETS.brasaoVinho,window.LAGO_ASSETS.brasaoAzul,window.LAGO_ASSETS.brasaoColorido];
let schoolLogoCache=null;
async function loadSchoolLogos(){
 if(!schoolLogoCache){
  schoolLogoCache=Promise.all(schoolLogoPaths.map(async src=>{
   const image=new Image();image.src=src;await image.decode();
   const w=image.naturalWidth,h=image.naturalHeight;
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const g=canvas.getContext('2d',{alpha:false});g.fillStyle='white';g.fillRect(0,0,w,h);g.drawImage(image,0,0);
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Brasão indisponível')),'image/jpeg',.96));
   const jpeg=new Uint8Array(await blob.arrayBuffer());canvas.width=canvas.height=1;
   return {w,h,jpeg};
  })).catch(e=>{schoolLogoCache=null;throw e});
 }
 return schoolLogoCache;
}
function shuffleLogoIndices(count){
 const order=Array.from({length:count},(_,i)=>i);
 for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 return order;
}
function fitSchoolLogo(q,t,logo,card){
 // PDF em milímetros, origem inferior esquerda. A caixa inteira deve estar
 // no núcleo da folha, fora do círculo e fora da caixa reservada à mensagem.
 const gap=6,L=q.m+gap,R=q.m+q.sx-gap,B=q.h-q.m-q.sy+gap,T=q.h-q.m-gap;
 const cx=q.m-t.x+q.d/2,cy=q.h-q.m+t.y-q.d/2,rad=q.d/2+gap;
 const box=card?.r;
 const safe=(x,y,w,h)=>{
  if(x<L-1e-6||y<B-1e-6||x+w>R+1e-6||y+h>T+1e-6)return false;
  const dx=clamp(cx,x,x+w)-cx,dy=clamp(cy,y,y+h)-cy;
  if(dx*dx+dy*dy<rad*rad)return false;
  if(box&&x<box.x+box.w+4&&x+w>box.x-4&&y<box.y+box.h+4&&y+h>box.y-4)return false;
  return true;
 };
 // Se até o ponto mais distante está dentro da arte, não há sobra.
 const farX=Math.max(Math.abs(L-cx),Math.abs(R-cx)),farY=Math.max(Math.abs(B-cy),Math.abs(T-cy));
 if(farX*farX+farY*farY<rad*rad)return null;
 const positions=(min,max)=>{if(max<min)return [];const coords=[];for(let p=min;p<=max;p+=5)coords.push(p);if(max-coords[coords.length-1]>.01)coords.push(max);return coords};
 for(const size of [46,40,35,30]){
  const w=size*logo.w/Math.max(logo.w,logo.h),h=size*logo.h/Math.max(logo.w,logo.h);
  if(w>R-L||h>T-B)continue;
  let best=null,bestScore=-Infinity;
  for(const x of positions(L,R-w))for(const y of positions(B,T-h)){
   if(!safe(x,y,w,h))continue;
   const dx=clamp(cx,x,x+w)-cx,dy=clamp(cy,y,y+h)-cy;
   // Prefira as sobras mais distantes da arte, com pequena variação por folha.
   const score=Math.hypot(dx,dy)+Math.random()*4;
   if(score>bestScore){bestScore=score;best={x,y,w,h}}
  }
  if(best)return best;
 }
 return null;
}
async function makePdf(q,jpeg,px,guide,schoolLogos=[],onPage=null,title='Painel circular A4'){
 let order=shuffleMessages(),logoOrder=shuffleLogoIndices(schoolLogos.length);
 const totalPages=q.tiles.length+(guide?1:0);let donePages=0;
 const objs=[null];function add(o){objs.push(o);return objs.length-1}const catalog=add(''),pages=add(''),font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 const info=add('<< /Title ('+esc(title)+') /Author (Lago Painel Circular) /Creator (Lago Painel Circular) /Producer (Lago Painel Circular) /Subject (Painel circular em tamanho real para imprimir em A4) >>');
 const image=add([str('<< /Type /XObject /Subtype /Image /Width '+px+' /Height '+px+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,str('\nendstream')]);const schoolImageRefs=schoolLogos.map(logo=>add([str('<< /Type /XObject /Subtype /Image /Width '+logo.w+' /Height '+logo.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+logo.jpeg.length+' >>\nstream\n'),logo.jpeg,str('\nendstream')]));
 const refs=[],previewPages=[];
 function stream(s){const b=str(s);return add([str('<< /Length '+b.length+' >>\nstream\n'),b,str('\nendstream')])}
 function page(s,w,h){const content=stream(s);refs.push(add('<< /Type /Page /Parent '+pages+' 0 R /MediaBox [0 0 '+num(mm(w))+' '+num(mm(h))+'] /Resources << /Font << /F '+font+' 0 R /B '+bold+' 0 R >> /XObject << /Im '+image+' 0 R '+schoolImageRefs.map((id,i)=>'/School'+i+' '+id+' 0 R').join(' ')+' >> >> /Contents '+content+' 0 R >>'))}
 function txt(x,y,s,size=9,bold=false){return 'BT /'+(bold?'B':'F')+' '+size+' Tf '+num(mm(x))+' '+num(mm(y))+' Td ('+esc(s)+') Tj ET\n'}
 function line(x,y,X,Y){return [x,y,X,Y].map(v=>num(mm(v))).join(' ').replace(/^([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+)$/,'$1 $2 m $3 $4 l S')+'\n'}
 function rect(x,y,w,h){return [x,y,w,h].map(v=>num(mm(v))).join(' ')+' re '}
 function circ(x,y,d){let r=d/2,cx=x+r,cy=y+r,k=r*.5522847498;const p=(a,b)=>num(mm(a))+' '+num(mm(b));return p(cx+r,cy)+' m '+p(cx+r,cy+k)+' '+p(cx+k,cy+r)+' '+p(cx,cy+r)+' c '+p(cx-k,cy+r)+' '+p(cx-r,cy+k)+' '+p(cx-r,cy)+' c '+p(cx-r,cy-k)+' '+p(cx-k,cy-r)+' '+p(cx,cy-r)+' c '+p(cx+k,cy-r)+' '+p(cx+r,cy-k)+' '+p(cx+r,cy)+' c h '}
 function art(x,y,d){return 'q '+circ(x,y,d)+'W n '+num(mm(d))+' 0 0 '+num(mm(d))+' '+num(mm(x))+' '+num(mm(y))+' cm /Im Do Q\n'}
 function centerText(x,y,v,size=10,b=false){return txt(x-v.length*size*.48/2/2.83465,y,v,size,b)}
 function scissor(x,y,rot=0){const k=Math.PI*rot/180,cs=Math.cos(k),sn=Math.sin(k),X=(a,b)=>x+a*cs-b*sn,Y=(a,b)=>y+a*sn+b*cs;let s='0 0 0 RG 0.65 w [] 0 d\n';s+=circ(X(-1.15,1.05)-.75,Y(-1.15,1.05)-.75,1.5)+'S\n'+circ(X(-1.15,-1.05)-.75,Y(-1.15,-1.05)-.75,1.5)+'S\n';s+=line(X(-.42,.8),Y(-.42,.8),X(3,-1.7),Y(3,-1.7))+line(X(-.42,-.8),Y(-.42,-.8),X(3,1.7),Y(3,1.7));return s}
 function glue(x,y,w,h,vertical,ax,ay,d){if(w<=0||h<=0)return '';let s='q '+circ(ax,ay,d)+'W n '+rect(x,y,w,h)+'W n\n1 1 1 rg '+rect(x,y,w,h)+'f\n0 0 .55 RG .35 w [] 0 d\n';
 for(let p=x-h;p<x+w;p+=4.7)s+=line(p,y,p+h,y+h);
 const blue='0 0 .55 rg\n',white='1 1 1 rg\n';
 for(let fraction of [.25,.75]){
  if(vertical){let cx=x+w/2,cy=y+h*fraction;const fontSize=Math.min(12,w*1.9);s+=white+rect(cx-2.35,cy-7,4.7,14)+'f\n'+blue+'q 0 1 -1 0 '+num(mm(cx+1.45))+' '+num(mm(cy-fontSize*.65))+' cm BT /B '+fontSize+' Tf 0 0 Td (COLA) Tj ET Q\n';}
  else{let cx=x+w*fraction,cy=y+h/2;const fontSize=Math.min(12,h*1.9);s+=white+rect(cx-7,cy-2.35,14,4.7)+'f\n'+blue+centerText(cx,cy-1.5,'COLA',fontSize,true);}
 }return s+'Q\n'}
 if(guide){let s='0 0 0 rg\n'+centerText(105,283,'Painel redondo '+fmt(q.d/1000)+' m - Guia de montagem',16,true);
 const scale=Math.min(180/(q.nx*q.sx),177/(q.ny*q.sy));let x=(210-q.d*scale)/2,y=179-q.d*scale/2;s+=art(x,y,q.d*scale);s+='0.5 0.5 0.5 RG 0.8 w\n';for(const t of q.tiles){let tx=x+t.x*scale,ty=y+(q.d-t.y-q.sy)*scale;s+=rect(tx,ty,q.sx*scale,q.sy*scale)+'S\n';s+='1 1 1 rg '+rect(tx+1,ty+1,8,4.5)+'f\n0 0 0 rg\n'+txt(tx+2,ty+2,t.id,9,true)}
 const count=q.tiles.length,cm=fmt(q.o/10);
 s+=txt(15,63,count+' folhas + este guia. Imprima em A4, escala 100% (tamanho real), sem "ajustar à página".',10)+txt(15,57.7,'Confira: a régua de 10 cm nas folhas deve medir exatamente 10 cm.',10)+txt(15,52.4,'1. Corte somente a margem de CIMA e a da ESQUERDA (no pontilhado com tesoura).',10);
 s+=q.o>0?txt(15,47.1,'2. Cole essa borda sobre a folha anterior, cobrindo a faixa listrada COLA ('+cm+' cm).',10):txt(15,47.1,'2. Una as bordas cortadas com fita adesiva pelo verso.',10);
 s+=txt(15,41.8,'3. Monte a fileira A da esquerda para a direita (A1, A2...), depois B, C e assim por diante.',10)+txt(15,36.5,q.o>0?'Pode aparar o branco no tracejado abaixo e à direita das faixas COLA.':'Siga a numeração de cada folha e as indicações de corte.',10)+txt(15,31.2,'4. Com tudo colado e seco, recorte o contorno redondo (borda do círculo).',10);
 if(count<q.nx*q.ny)s+=txt(15,24,'As posições vazias do mapa foram omitidas para economizar papel.',9);
 page(s,210,297);previewPages.push({type:'guide'});donePages++;if(onPage)await onPage(donePages,totalPages)}
 for(const t of q.tiles){let x=q.m-t.x,y=q.h-q.m+t.y-q.d;const left=q.m,top=q.h-q.m,right=left+q.sx,bottom=top-q.sy;let s='q '+rect(left,bottom,q.sx,q.sy)+'W n\n'+art(x,y,q.d)+'Q\n';
 if(t.right&&q.o>0)s+=glue(right,bottom-(t.bottom?q.o:0),q.o,q.sy+(t.bottom?q.o:0),true,x,y,q.d);
 if(t.bottom&&q.o>0)s+=glue(left,bottom-q.o,q.sx,q.o,false,x,y,q.d);
 // Blue dashed outer edge of the glue tab (optional trimming).
 s+='0 0 .75 RG .65 w [5 3] 0 d\n';
 if(t.right&&q.o>0)s+=line(right+q.o,0,right+q.o,q.h);
 if(t.bottom&&q.o>0)s+=line(0,bottom-q.o,q.w,bottom-q.o);
 // Black dotted guides: cut only the top and left incoming edges.
 s+='0 0 0 RG .95 w [1 3] 0 d\n';
 if(t.left)s+=line(left,0,left,q.h);
 if(t.top)s+=line(0,top,q.w,top);
 s+='[] 0 d 0 0 0 rg\n';
 if(t.left)s+=scissor(left,top+q.m/2,90);
 if(t.top)s+=scissor(q.w-q.m/2,top,0);
 let instructions=[];
 if(t.left)instructions.push('corte a esquerda e '+(q.o?'cole sobre ':'una a ')+label(t.r,t.c-1));
 if(t.top)instructions.push('corte o topo e '+(q.o?'cole sobre ':'una a ')+label(t.r-1,t.c));
 const headerY=q.h-q.m/2-1.3;
 s+=txt(q.m+4,headerY,'Folha '+t.id,11,true)+txt(q.m+32,headerY,instructions.join(' | '),8);
 const rulerY=Math.max(2,q.m/2-1),rulerX=(q.w-100)/2;
 s+=txt(q.m+4,rulerY-1,t.id+'  -  10 cm:',8)+'0 0 0 RG .65 w\n'+line(rulerX,rulerY,rulerX+100,rulerY)+line(rulerX,rulerY-2,rulerX,rulerY+2)+line(rulerX+100,rulerY-2,rulerX+100,rulerY+2);
 // Mensagens assinadas são obrigatórias: sempre tentam ocupar uma sobra descartável.
 if(!order.length)order=shuffleMessages();
 const card=fitMessage(q,t,order);
 if(card){
  const {r,rows,height}=card;
  let baseline=r.y+(r.h+height)/2-1;
  s+='0.18 0.18 0.18 rg\n';
  for(let i=0;i<rows.length;i++){
   const row=rows[i];baseline-=row.step;
   if(i>0&&rows[i-1].bold&&!row.bold)baseline-=1.5;
   if(i===rows.length-1)baseline-=1.5;
   s+=txt(r.x+(r.w-textWidth(row.text,row.size,row.bold))/2,baseline,row.text,row.size,row.bold);
  }
 }
 let chosenLogo=null;
 if(schoolLogos.length){
  if(!logoOrder.length)logoOrder=shuffleLogoIndices(schoolLogos.length);
  for(let j=0;j<logoOrder.length;j++){
   const index=logoOrder[j],box=fitSchoolLogo(q,t,schoolLogos[index],card);
   if(!box)continue;
   logoOrder.splice(j,1);chosenLogo={index,box};
   s+='q '+num(mm(box.w))+' 0 0 '+num(mm(box.h))+' '+num(mm(box.x))+' '+num(mm(box.y))+' cm /School'+index+' Do Q\n';
   break;
  }
 }
 page(s,q.w,q.h);previewPages.push({type:'tile',t,card,logo:chosenLogo});donePages++;if(onPage)await onPage(donePages,totalPages)}
 objs[catalog]='<< /Type /Catalog /Pages '+pages+' 0 R >>';objs[pages]='<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.map(r=>r+' 0 R').join(' ')+'] >>';
 let chunks=[str('%PDF-1.4\n%PDF\n')],offsets=[0],length=chunks[0].length;function push(v){chunks.push(v);length+=v.length}
 for(let i=1;i<objs.length;i++){offsets.push(length);push(str(i+' 0 obj\n'));let v=objs[i];if(Array.isArray(v))v.forEach(push);else push(str(v));push(str('\nendobj\n'))}
 const start=length;push(str('xref\n0 '+objs.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objs.length+' /Root '+catalog+' 0 R /Info '+info+' 0 R >>\nstartxref\n'+start+'\n%%EOF\n'));return {pdf:new Blob(chunks,{type:'application/pdf'}),preview:{q,guide,pages:previewPages}};
}
// Barra de carregamento: a porcentagem conta etapas reais concluídas
// (imagem preparada, brasões, cada página gerada e finalização).
function setProgress(done,total,text){
 const percent=total>0?clamp(Math.round(done/total*100),0,100):0;
 $('progress').hidden=false;
 $('progressText').textContent=text;
 $('progressPercent').textContent=percent+'%';
 $('progressFill').style.width=percent+'%';
 $('progressBar').setAttribute('aria-valuenow',String(percent));
}
const yieldToBrowser=()=>new Promise(resolve=>setTimeout(resolve,0));
// Baixar/Abrir sem aba nova: no celular (Brave/Chrome), abrir o arquivo
// gerado em nova aba mostra tela preta. "Abrir PDF" mostra a prévia das
// folhas dentro da própria página; "Baixar PDF" usa o salvar/compartilhar
// do aparelho quando existe e, se não, o download direto na mesma página.
let readyPdfUrl=null,readyPdfFile=null,readyPreview=null,readyCanShare=false;
let printUrls=[],printBuiltFor=null,printing=false;
function clearPrintPages(){
 printBuiltFor=null;
 for(const url of printUrls)URL.revokeObjectURL(url);
 printUrls=[];
 const area=$('printArea');if(area)area.innerHTML='';
}
function clearPdfActions(){
 $('pdfActions').hidden=true;
 readyPdfFile=null;readyPreview=null;readyCanShare=false;
 clearPrintPages();
 closePreview();
 if(readyPdfUrl){URL.revokeObjectURL(readyPdfUrl);readyPdfUrl=null}
}
function showPdfActions(pdf,name,preview){
 readyPdfFile=new File([pdf],name,{type:'application/pdf',lastModified:Date.now()});
 readyPdfUrl=URL.createObjectURL(readyPdfFile);
 readyPreview=preview;
 try{readyCanShare=!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[readyPdfFile]}))}catch(e){readyCanShare=false}
 $('pdfNote').textContent=readyCanShare
  ? '“Abrir PDF” mostra as folhas aqui para conferir. “Baixar PDF” abre as opções do aparelho; “Imprimir / salvar PDF” salva ou imprime em A4.'
  : '“Abrir PDF” mostra as folhas aqui para conferir. Para salvar no celular, toque em “Imprimir / salvar PDF” e escolha “Salvar como PDF” (papel A4).';
 $('pdfActions').hidden=false;
}
function directDownload(){
 const a=document.createElement('a');
 a.href=readyPdfUrl;a.download=readyPdfFile.name;
 document.body.appendChild(a);a.click();a.remove();
}
async function downloadPdf(){
 if(!readyPdfFile)return;
 if(readyCanShare){
  try{
   await navigator.share({files:[readyPdfFile],title:readyPdfFile.name.replace(/\.pdf$/i,'')});
   return;
  }catch(e){
   if(e&&e.name==='AbortError')return;
   readyCanShare=false;
  }
 }
 directDownload();
 $('pdfNote').textContent='Se o download não começar neste navegador, toque em “Imprimir / salvar PDF” e escolha “Salvar como PDF” (papel A4).';
}
$('savePdf').onclick=downloadPdf;
$('previewDownload').onclick=downloadPdf;

// ----- Prévia das folhas renderizada na página -----
let previewObserver=null,logoImageCache=null;
function loadLogoImages(){
 if(!logoImageCache){
  logoImageCache=Promise.all(schoolLogoPaths.map(async src=>{
   const image=new Image();image.src=src;
   try{await image.decode()}catch(e){return null}
   return image;
  }));
 }
 return logoImageCache;
}
function drawPreviewPage(page,canvas,preview,targetLongEdge){
 const q=preview.q,isGuide=page.type==='guide';
 const W=isGuide?210:q.w,H=isGuide?297:q.h;
 const scale=(targetLongEdge||1188)/Math.max(W,H);
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
 const g=canvas.getContext('2d');
 const X=x=>x*scale,Y=y=>(H-y)*scale,pt=p=>p*25.4/72*scale;
 g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);
 g.fillStyle='#111';g.strokeStyle='#111';g.textBaseline='alphabetic';
 const text=(x,y,str,size,bold,align)=>{
  g.font=(bold?'700 ':'400 ')+pt(size)+'px Helvetica, Arial, sans-serif';
  g.textAlign=align||'left';g.fillText(str,X(x),Y(y));
 };
 const line=(x,y,X2,Y2)=>{g.beginPath();g.moveTo(X(x),Y(y));g.lineTo(X(X2),Y(Y2));g.stroke()};
 if(isGuide){
  text(105,283,'Painel redondo '+fmt(q.d/1000)+' m - Guia de montagem',16,true,'center');
  const sg=Math.min(180/(q.nx*q.sx),177/(q.ny*q.sy));
  const ax=(210-q.d*sg)/2,ay=179-q.d*sg/2;
  circular(g,X(ax),Y(ay+q.d*sg),q.d*sg*scale,preview.img,preview.crop);
  g.strokeStyle='#808080';g.lineWidth=Math.max(1,scale*.3);
  for(const t of q.tiles){
   const tx=ax+t.x*sg,ty=ay+(q.d-t.y-q.sy)*sg;
   g.strokeRect(X(tx),Y(ty+q.sy*sg),q.sx*sg*scale,q.sy*sg*scale);
   g.fillStyle='white';g.fillRect(X(tx+1),Y(ty+5.5),8*scale,4.5*scale);
   g.fillStyle='#111';text(tx+2,ty+2,t.id,9,true);
  }
  const count=q.tiles.length,cm=fmt(q.o/10);
  g.fillStyle='#111';
  text(15,63,count+' folhas + este guia. Imprima em A4, escala 100% (tamanho real), sem "ajustar à página".',10);
  text(15,57.7,'Confira: a régua de 10 cm nas folhas deve medir exatamente 10 cm.',10);
  text(15,52.4,'1. Corte somente a margem de CIMA e a da ESQUERDA (no pontilhado com tesoura).',10);
  text(15,47.1,q.o>0?'2. Cole essa borda sobre a folha anterior, cobrindo a faixa listrada COLA ('+cm+' cm).':'2. Una as bordas cortadas com fita adesiva pelo verso.',10);
  text(15,41.8,'3. Monte a fileira A da esquerda para a direita (A1, A2...), depois B, C e assim por diante.',10);
  text(15,36.5,q.o>0?'Pode aparar o branco no tracejado abaixo e à direita das faixas COLA.':'Siga a numeração de cada folha e as indicações de corte.',10);
  text(15,31.2,'4. Com tudo colado e seco, recorte o contorno redondo (borda do círculo).',10);
  if(count<q.nx*q.ny)text(15,24,'As posições vazias do mapa foram omitidas para economizar papel.',9);
  return;
 }
 const t=page.t,x=q.m-t.x,y=q.h-q.m+t.y-q.d;
 const left=q.m,top=q.h-q.m,right=left+q.sx,bottom=top-q.sy;
 g.save();g.beginPath();g.rect(X(left),Y(top),q.sx*scale,q.sy*scale);g.clip();
 circular(g,X(x),Y(y+q.d),q.d*scale,preview.img,preview.crop);
 g.restore();
 const glue=(gx,gy,gw,gh,vertical)=>{
  if(gw<=0||gh<=0)return;
  g.save();
  g.beginPath();g.arc(X(x+q.d/2),Y(y+q.d/2),q.d/2*scale,0,Math.PI*2);g.clip();
  g.beginPath();g.rect(X(gx),Y(gy+gh),gw*scale,gh*scale);g.clip();
  g.fillStyle='white';g.fillRect(X(gx),Y(gy+gh),gw*scale,gh*scale);
  g.strokeStyle='#00008c';g.lineWidth=Math.max(1,scale*.18);g.setLineDash([]);
  for(let p=gx-gh;p<gx+gw;p+=4.7)line(p,gy,p+gh,gy+gh);
  g.fillStyle='#00008c';
  for(const fraction of [.25,.75]){
   if(vertical){
    const cx=gx+gw/2,cy=gy+gh*fraction;
    g.save();g.translate(X(cx),Y(cy));g.rotate(-Math.PI/2);
    g.fillStyle='white';g.fillRect(-7*scale,-2.35*scale,14*scale,4.7*scale);
    g.fillStyle='#00008c';g.font='700 '+pt(Math.min(12,gw*1.9))+'px Helvetica, Arial, sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.fillText('COLA',0,0);g.restore();
   }else{
    const cx=gx+gw*fraction,cy=gy+gh/2;
    g.fillStyle='white';g.fillRect(X(cx-7),Y(cy+2.35),14*scale,4.7*scale);
    g.fillStyle='#00008c';text(cx,cy-1.5,'COLA',Math.min(12,gh*1.9),true,'center');
   }
  }
  g.restore();
 };
 if(t.right&&q.o>0)glue(right,bottom-(t.bottom?q.o:0),q.o,q.sy+(t.bottom?q.o:0),true);
 if(t.bottom&&q.o>0)glue(left,bottom-q.o,q.sx,q.o,false);
 g.strokeStyle='#0000bf';g.lineWidth=Math.max(1,scale*.25);g.setLineDash([5*scale/2.83,3*scale/2.83]);
 if(t.right&&q.o>0)line(right+q.o,0,right+q.o,q.h);
 if(t.bottom&&q.o>0)line(0,bottom-q.o,q.w,bottom-q.o);
 g.strokeStyle='#111';g.lineWidth=Math.max(1,scale*.35);g.setLineDash([scale/2.83,3*scale/2.83]);
 if(t.left)line(left,0,left,q.h);
 if(t.top)line(0,top,q.w,top);
 g.setLineDash([]);g.fillStyle='#111';
 if(t.left)text(left,top+q.m/2-1.6,'✂',11,false,'center');
 if(t.top)text(q.w-q.m/2,top-1.6,'✂',11,false,'center');
 const instructions=[];
 if(t.left)instructions.push('corte a esquerda e '+(q.o?'cole sobre ':'una a ')+label(t.r,t.c-1));
 if(t.top)instructions.push('corte o topo e '+(q.o?'cole sobre ':'una a ')+label(t.r-1,t.c));
 const headerY=q.h-q.m/2-1.3;
 text(q.m+4,headerY,'Folha '+t.id,11,true);
 text(q.m+32,headerY,instructions.join(' | '),8);
 const rulerY=Math.max(2,q.m/2-1),rulerX=(q.w-100)/2;
 text(q.m+4,rulerY-1,t.id+'  -  10 cm:',8);
 g.strokeStyle='#111';g.lineWidth=Math.max(1,scale*.25);
 line(rulerX,rulerY,rulerX+100,rulerY);
 line(rulerX,rulerY-2,rulerX,rulerY+2);
 line(rulerX+100,rulerY-2,rulerX+100,rulerY+2);
 if(page.card){
  const {r,rows,height}=page.card;
  let baseline=r.y+(r.h+height)/2-1;
  g.fillStyle='#2e2e2e';
  for(let i=0;i<rows.length;i++){
   const row=rows[i];baseline-=row.step;
   if(i>0&&rows[i-1].bold&&!row.bold)baseline-=1.5;
   if(i===rows.length-1)baseline-=1.5;
   text(r.x+(r.w-textWidth(row.text,row.size,row.bold))/2,baseline,row.text,row.size,row.bold);
  }
 }
 if(page.logo&&preview.logoImages&&preview.logoImages[page.logo.index]){
  const box=page.logo.box;
  g.drawImage(preview.logoImages[page.logo.index],X(box.x),Y(box.y+box.h),box.w*scale,box.h*scale);
 }
}
async function openPreview(){
 if(!readyPreview)return;
 const preview=readyPreview;
 preview.logoImages=await loadLogoImages();
 const scroll=$('previewScroll');
 scroll.innerHTML='';scroll.scrollTop=0;
 $('previewTitle').textContent='Prévia do PDF · '+preview.pages.length+' páginas';
 if(previewObserver)previewObserver.disconnect();
 previewObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   previewObserver.unobserve(entry.target);
   drawPreviewPage(preview.pages[Number(entry.target.dataset.page)],entry.target,preview);
  }
 },{root:scroll,rootMargin:'600px 0px'});
 preview.pages.forEach((page,i)=>{
  const figure=document.createElement('figure');figure.className='pdf-page';
  const canvas=document.createElement('canvas');
  const q=preview.q,W=page.type==='guide'?210:q.w,H=page.type==='guide'?297:q.h;
  canvas.width=W<=H?840:1188;canvas.height=Math.round(canvas.width*H/W);
  canvas.dataset.page=String(i);
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',page.type==='guide'?'Guia de montagem':'Folha '+page.t.id);
  const caption=document.createElement('figcaption');
  caption.textContent='Página '+(i+1)+' de '+preview.pages.length+' · '+(page.type==='guide'?'Guia de montagem':'Folha '+page.t.id);
  figure.appendChild(canvas);figure.appendChild(caption);
  scroll.appendChild(figure);
  previewObserver.observe(canvas);
 });
 $('pdfPreview').hidden=false;
 document.body.style.overflow='hidden';
 $('previewBack').focus();
}
function closePreview(){
 const overlay=$('pdfPreview');
 if(!overlay||overlay.hidden)return;
 overlay.hidden=true;
 document.body.style.overflow='';
 if(previewObserver){previewObserver.disconnect();previewObserver=null}
 $('previewScroll').innerHTML='';
}
$('openPdf').onclick=openPreview;
$('previewBack').onclick=()=>{closePreview();$('openPdf').focus()};
// ----- Imprimir / salvar PDF pela tela do sistema (Android: Salvar como PDF) -----
// Cada folha vira uma imagem A4 em tamanho exato (210×297 mm, ou 297×210 em
// paisagem), uma por página, sem interface. Renderiza uma folha por vez em
// ~200 dpi e guarda como JPEG, para não estourar a memória do celular.
async function buildPrintPages(onProgress){
 const preview=readyPreview,q=preview.q;
 preview.logoImages=await loadLogoImages();
 clearPrintPages();
 const area=$('printArea');
 const canvas=document.createElement('canvas');
 for(let i=0;i<preview.pages.length;i++){
  const page=preview.pages[i];
  drawPreviewPage(page,canvas,preview,2339);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
  if(!blob)throw new Error('Não foi possível preparar a folha '+(i+1));
  const url=URL.createObjectURL(blob);printUrls.push(url);
  const div=document.createElement('div');div.className='print-page';
  div.style.width=q.w+'mm';div.style.height=q.h+'mm';
  const image=new Image();image.src=url;image.alt='';
  div.appendChild(image);area.appendChild(div);
  try{await image.decode()}catch(e){}
  if(onProgress)onProgress(i+1,preview.pages.length);
  await yieldToBrowser();
 }
 canvas.width=canvas.height=1;
 printBuiltFor=preview;
}
async function printPdf(){
 if(!readyPreview||printing)return;
 printing=true;
 const buttons=[$('printPdf'),$('previewPrint')];
 const labels=buttons.map(b=>b.textContent);
 buttons.forEach(b=>{b.disabled=true});
 try{
  if(printBuiltFor!==readyPreview){
   await buildPrintPages((done,total)=>{
    buttons.forEach(b=>{b.textContent='Preparando '+done+'/'+total+'…'});
   });
  }
  const q=readyPreview.q;
  $('printPageStyle').textContent='@page{size:A4 '+(q.w>q.h?'landscape':'portrait')+';margin:0}';
  buttons.forEach((b,i)=>{b.textContent=labels[i]});
  $('pdfNote').textContent='Na tela que abrir, escolha “Salvar como PDF” ou a impressora, com papel A4. Cada folha sai em tamanho real.';
  await yieldToBrowser();
  window.print();
 }catch(e){
  console.error(e);
  clearPrintPages();
  $('pdfNote').textContent='Não foi possível preparar a impressão. Toque em “Imprimir / salvar PDF” de novo.';
 }finally{
  printing=false;
  buttons.forEach((b,i)=>{b.disabled=false;b.textContent=labels[i]});
 }
}
$('printPdf').onclick=printPdf;
$('previewPrint').onclick=printPdf;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePreview()});
async function encodeArtwork(){
 const full=Math.max(1,Math.min(6000,Math.round(2*crop.r)));
 const sizes=[...new Set([full,Math.min(full,4000),Math.min(full,3000),Math.min(full,2000)])];
 let lastError=null;
 for(const size of sizes){
  const cv=document.createElement('canvas');
  try{
   cv.width=cv.height=size;
   const g=cv.getContext('2d',{alpha:false});
   g.fillStyle='white';g.fillRect(0,0,size,size);
   g.drawImage(img,crop.x-crop.r,crop.y-crop.r,crop.r*2,crop.r*2,0,0,size,size);
   const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',.96));
   if(!blob)throw new Error('Imagem muito grande para este aparelho');
   return {bytes:new Uint8Array(await blob.arrayBuffer()),size};
  }catch(e){lastError=e}
  finally{cv.width=cv.height=1}
 }
 throw lastError||new Error('Não foi possível preparar a imagem');
}
$('download').onclick=async()=>{
 if(!img||busy)return;
 busy=true;$('download').disabled=true;
 clearPdfActions();
 $('progress').classList.remove('error');
 try{
  const q=config(),totalPages=q.tiles.length+($('guide').checked?1:0),totalSteps=totalPages+3;
  setProgress(0,totalSteps,'Preparando a imagem...');
  $('progress').scrollIntoView({block:'nearest'});
  await yieldToBrowser();
  const {bytes,size}=await encodeArtwork();
  setProgress(1,totalSteps,'Preparando o PDF...');
  await yieldToBrowser();
  // Brasão é enfeite das sobras: se falhar, o PDF sai sem ele em vez de falhar inteiro.
  let schoolLogos=[];
  try{schoolLogos=await loadSchoolLogos()}catch(e){console.warn('Brasões indisponíveis; PDF sem brasão.',e)}
  setProgress(2,totalSteps,'Gerando as páginas do PDF...');
  await yieldToBrowser();
  const safeName=((fileName||'').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,60).trim());
  const diameterLabel=String(q.d/10).replace('.',',')+' cm';
  const title='Painel circular'+(safeName?' - '+safeName:'')+' - '+diameterLabel+' - A4';
  const name=title+'.pdf';
  const {pdf,preview}=await makePdf(q,bytes,size,$('guide').checked,schoolLogos,async(done,total)=>{
   setProgress(2+done,totalSteps,done<total?'Gerando página '+done+' de '+total+'...':'Finalizando o PDF...');
   await yieldToBrowser();
  },title);
  preview.img=img;preview.crop={...crop};
  showPdfActions(pdf,name,preview);
  setProgress(totalSteps,totalSteps,'PDF pronto! Imprima em tamanho real (100%).');
  $('pdfActions').scrollIntoView({block:'nearest'});
 }catch(e){
  clearPdfActions();
  $('progress').hidden=false;
  $('progress').classList.add('error');
  $('progressText').textContent='Não foi possível gerar o PDF. Tente uma imagem menor ou em JPG/PNG e toque em “Gerar PDF” de novo.';
  $('progressPercent').textContent='Erro';
  $('progressFill').style.width='0%';
  $('progressBar').setAttribute('aria-valuenow','0');
  console.error(e);
 }finally{busy=false;$('download').disabled=false}
};
render();

