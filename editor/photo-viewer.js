(()=>{'use strict';
 const $=selector=>document.querySelector(selector),dialog=$('#photo-viewer'),image=$('#viewer-image'),viewport=$('#viewer-viewport');
 const status=$('#viewer-status'),original=$('#viewer-original'),zoomLabel=$('#viewer-zoom');
 let photos=[],position=0,name='',trigger=null,removePhoto=null,scale=1,fitScale=1,ready=false,sequence=0,controller=null,objectURL=null;

 function cancelRequest(){
  sequence++;controller?.abort();controller=null;
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}
 }
 function controls(){
  $('#viewer-previous').disabled=$('#viewer-next').disabled=photos.length<2;
  $('#viewer-zoom-in').disabled=!ready||scale>=4;
  $('#viewer-zoom-out').disabled=!ready||scale<=fitScale+.001;
  $('#viewer-fit').disabled=!ready;
  zoomLabel.textContent=ready?Math.round(scale*100)+'%':'—';
  image.style.cursor=ready?(scale>fitScale+.001?'zoom-out':'zoom-in'):'default';
 }
 function resize(next,center=true){
  if(!ready)return;
  const x=(viewport.scrollLeft+viewport.clientWidth/2-image.offsetLeft)/scale;
  const y=(viewport.scrollTop+viewport.clientHeight/2-image.offsetTop)/scale;
  scale=Math.max(fitScale,Math.min(4,next));
  image.style.width=Math.round(image.naturalWidth*scale)+'px';
  image.style.height=Math.round(image.naturalHeight*scale)+'px';
  if(center){viewport.scrollLeft=x*scale-viewport.clientWidth/2;viewport.scrollTop=y*scale-viewport.clientHeight/2;}
  else{viewport.scrollLeft=0;viewport.scrollTop=0;}
  controls();
 }
 function fit(){
  if(!ready)return;
  fitScale=Math.min(viewport.clientWidth/image.naturalWidth,viewport.clientHeight/image.naturalHeight,1);
  resize(fitScale,false);
 }
 function load(src,kind,ticket){
  ready=false;image.hidden=true;controls();status.textContent='Загрузка фотографии…';
  image.onload=()=>{
   if(ticket!==sequence||!dialog.open)return;
   image.hidden=false;ready=true;fit();
   status.textContent=kind+' · '+image.naturalWidth+' × '+image.naturalHeight+' пикселей';
  };
  image.onerror=()=>{
   if(ticket!==sequence||!dialog.open)return;
   ready=false;image.hidden=true;original.disabled=false;controls();
   status.textContent='Не удалось загрузить фото. Попробуйте открыть оригинал или другой снимок.';
  };
  image.alt=name+' — фото '+(position+1);image.src=src;
 }
 function show(){
  cancelRequest();original.disabled=false;original.textContent='Оригинал';
  $('#photo-viewer-title').textContent=(name||'Фотография')+' — фото '+(position+1)+' из '+photos.length;
  load(photos[position],'Версия для сайта',sequence);
 }
 function step(delta){position=(position+delta+photos.length)%photos.length;show();}
 window.EditorPhotoViewer={open(items,index,dogName,source,onRemove){
  if(!items?.length||!Number.isInteger(index)||index<0||index>=items.length)return;
  photos=items.slice();position=index;name=dogName;trigger=source;removePhoto=onRemove;
  $('#viewer-delete').disabled=typeof removePhoto!=='function';
  if(!dialog.open)dialog.showModal();
  document.documentElement.classList.add('photo-viewing');show();$('#viewer-close').focus();
 }};
 $('#viewer-close').addEventListener('click',()=>dialog.close());
 $('#viewer-previous').addEventListener('click',()=>step(-1));
 $('#viewer-next').addEventListener('click',()=>step(1));
 $('#viewer-zoom-in').addEventListener('click',()=>resize(scale*1.5));
 $('#viewer-zoom-out').addEventListener('click',()=>resize(scale/1.5));
 $('#viewer-fit').addEventListener('click',fit);
 $('#viewer-delete').addEventListener('click',()=>{
  if(typeof removePhoto!=='function')return;
  if(!removePhoto(photos[position])){status.textContent='Не удалось убрать фото. Закройте просмотр и дождитесь завершения текущей операции.';return;}
  photos.splice(position,1);
  if(!photos.length){dialog.close();return;}
  position=Math.min(position,photos.length-1);show();
 });
 image.addEventListener('click',()=>resize(scale>fitScale+.001?fitScale:(fitScale<1?1:2)));
 original.addEventListener('click',async()=>{
  controller?.abort();controller=new AbortController();const ticket=sequence;
  original.disabled=true;status.textContent='Загружаем оригинал в полном качестве…';
  try{
   const response=await fetch('/api/photo-original?'+new URLSearchParams({asset:photos[position]}),{
    headers:{'X-Editor-Token':$('meta[name="editor-token"]').content},signal:controller.signal,cache:'no-store'
   });
   if(!response.ok){const error=await response.json();throw Error(error.error||'Не удалось открыть оригинал.');}
   const blob=await response.blob();if(ticket!==sequence||!dialog.open)return;
   if(objectURL)URL.revokeObjectURL(objectURL);
   objectURL=URL.createObjectURL(blob);original.textContent='Оригинал открыт';load(objectURL,'Оригинал',ticket);
  }catch(error){
   if(error.name==='AbortError'||ticket!==sequence||!dialog.open)return;
   status.textContent=error.message;original.disabled=false;
  }
 });
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{
  cancelRequest();ready=false;image.onload=image.onerror=null;image.removeAttribute('src');
  document.documentElement.classList.remove('photo-viewing');
  const focusTarget=trigger?.isConnected?trigger:($('#photos .photo-preview')||$('#photos'));
  focusTarget?.focus();photos=[];removePhoto=null;
 });
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();dialog.close();}
  else if(event.key==='ArrowRight'){event.preventDefault();step(1);}
  else if(event.key==='ArrowLeft'){event.preventDefault();step(-1);}
  else if(event.key==='+'||event.key==='='){event.preventDefault();resize(scale*1.5);}
  else if(event.key==='-'){event.preventDefault();resize(scale/1.5);}
  else if(event.key==='0'){event.preventDefault();fit();}
 });
 window.addEventListener('resize',()=>{if(dialog.open&&ready)fit();});
})();
