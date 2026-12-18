(()=>{'use strict';
if(location.protocol==='file:'){
 const folder=decodeURIComponent(new URL('../',location.href).pathname).replace(/^\/([A-Za-z]:)/,'$1').replaceAll('/','\\');
 const main=document.createElement('main');main.style.cssText='max-width:720px;margin:10vh auto;padding:28px;font:17px/1.6 Segoe UI,Arial,sans-serif;color:#453342';
 const heading=document.createElement('h1');heading.textContent='Сначала запустите редактор';
 const intro=document.createElement('p');intro.textContent='Вы открыли HTML-страницу напрямую. Для карточек и сборки архива нужно запустить программу «Редактор собак.cmd».';
 const steps=document.createElement('ol');for(const text of ['Откройте Проводник Windows: нажмите Win + E.','Вставьте путь ниже в адресную строку Проводника и нажмите Enter.','В этой папке дважды щёлкните «Редактор собак.cmd». Откроется рабочее окно с адресом http://127.0.0.1:…']){const li=document.createElement('li');li.textContent=text;steps.append(li);}
 const input=document.createElement('input');input.readOnly=true;input.value=folder;input.style.cssText='width:100%;padding:12px;border:1px solid #d9c6d2;border-radius:8px;font:14px Segoe UI';input.setAttribute('aria-label','Папка редактора');
 const button=document.createElement('button');button.textContent='Скопировать путь к папке';button.style.cssText='margin-top:14px;padding:12px 18px;background:#453342;color:white;border:0;border-radius:8px;cursor:pointer';button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(folder);button.textContent='Путь скопирован';}catch{input.focus();input.select();button.textContent='Нажмите Ctrl + C, чтобы скопировать';}});
 main.append(heading,intro,steps,input,button);document.body.replaceChildren(main);return;
}
const $=s=>document.querySelector(s),token=$('meta[name="editor-token"]').content;let all=[],current=null,selected=new Set(),dirty=false,busy=false,activeJob=null;const norm=s=>String(s).toLowerCase().replaceAll('ё','е');
const element=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
async function api(path,payload){const response=await fetch(path,{method:payload===undefined?'GET':'POST',headers:{'X-Editor-Token':token,...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)})});const result=await response.json();if(!response.ok)throw Error(result.error||'Ошибка операции.');return result;}
function message(text){$('#message').textContent=text;}
function changed(){dirty=true;$('#dirty-note').textContent='Есть несохранённые изменения';}
function toggleBoldText(value,start,end){
 const selected=value.slice(start,end);
 if(start>=2&&value.slice(start-2,start)==='**'&&value.slice(end,end+2)==='**')return {from:start-2,to:end+2,text:selected,start:start-2,end:end-2};
 if(selected.startsWith('**')&&selected.endsWith('**')&&selected.length>4)return {from:start,to:end,text:selected.slice(2,-2),start,end:end-4};
 const text=selected||'текст';return {from:start,to:end,text:'**'+text+'**',start:start+2,end:start+2+text.length};
}
function boldDescription(){const input=$('#character-description'),change=toggleBoldText(input.value,input.selectionStart,input.selectionEnd);input.focus();input.setRangeText(change.text,change.from,change.to,'end');input.setSelectionRange(change.start,change.end);changed();}
$('#bold-description').addEventListener('click',boldDescription);
$('#character-description').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.code==='KeyB'){e.preventDefault();boldDescription();}});
function discard(){return !dirty||confirm('В форме есть несохранённые изменения. Продолжить без их сохранения?');}
function options(){const q=norm($('#search').value),picker=$('#picker');picker.replaceChildren();all.filter(d=>norm([d.name,d.id,d.tag_number].join(' ')).includes(q)).forEach(d=>{const option=element('option',d.name+' · '+d.id);option.value=d.id;picker.append(option);});if(current?.id)picker.value=current.id;}
async function refresh(id){const state=await api('/api/state');if(state.description_fields_version!==8){message('Запущена старая версия редактора. Нажмите «Завершить работу редактора», затем снова запустите «Редактор собак.cmd».');return;}$('#coat-colors').replaceChildren(...state.coat_dictionary.map(entry=>{const label=element('label'),input=document.createElement('input');input.type='checkbox';input.name='coat-color';input.value=entry.value;label.append(input,document.createTextNode(entry.value));return label;}));all=state.cards.sort((a,b)=>a.name.localeCompare(b.name,'ru'));$('#original-count').textContent=state.originals+' фото связаны с оригиналами';if(/^https:\/\//.test(state.site_url))$('#public-site').href=state.site_url;options();choose(all.find(d=>d.id===id)||all[0]);}
function choose(card){current=card?JSON.parse(JSON.stringify(card)):{name:'',description:'',character_description:'',special_features:'',short_info:'',sex:'unknown',age:'4 года',size:'medium',search_coat_colors:[],tag_number:'',tag_colors:[],status:'unknown',photos:[]};selected.clear();clearDrag();$('#photo-status').textContent='';dirty=false;$('#dirty-note').textContent='';$('#card-id').textContent=current.id?'Карточка '+current.id:'Новая карточка';$('#card-title').textContent=current.name||'Новая собака';$('#delete-card').disabled=!current.id;$('#name').value=current.name;$('#tag').value=current.tag_number;$('#status').value=current.status;$('#sex').value=current.sex||'unknown';$('#age').value=current.age||'';$('#special-features').value=current.special_features||'';$('#short-info').value=current.short_info||'';$('#size').value=current.size||'unknown';$('#description').value=current.description;$('#character-description').value=current.character_description||'';$('.service-description').open=false;document.querySelectorAll('[name="coat-color"]').forEach(n=>n.checked=(current.search_coat_colors||[]).includes(n.value));document.querySelectorAll('[name="color"]').forEach(n=>n.checked=current.tag_colors.includes(n.value));$('#picker').value=current.id||'';$('#target').replaceChildren(element('option','Выберите собаку…'));$('#target').firstChild.value='';all.filter(d=>d.id!==current.id).forEach(d=>{const o=element('option',d.name+' · '+d.id);o.value=d.id;$('#target').append(o);});renderPhotos();}
let draggedPhoto=null,suppressPhotoClickUntil=0;
function reorderedPhotos(photos,asset,targetIndex){
 const from=photos.indexOf(asset);
 if(from<0||!Number.isInteger(targetIndex)||targetIndex<0||targetIndex>=photos.length||from===targetIndex)return photos;
 const result=photos.slice();result.splice(from,1);result.splice(targetIndex,0,asset);return result;
}
function reorderPhoto(asset,targetIndex){
 const photos=reorderedPhotos(current.photos,asset,targetIndex);
 if(photos===current.photos)return;
 current.photos=photos;changed();renderPhotos();
 $('#photo-status').textContent=targetIndex===0?'Обложка выбрана. Нажмите «Сохранить карточку».':'Порядок изменён. Нажмите «Сохранить карточку».';
}
function removePhoto(asset){
 if(busy||activeJob)return false;
 const index=current?.photos.indexOf(asset)??-1;
 if(index<0)return false;
 current.photos.splice(index,1);selected.delete(asset);changed();renderPhotos();
 $('#photo-status').textContent=current.photos.length?'Фото убрано из карточки. Оригинал сохранён. Нажмите «Сохранить карточку».':'В карточке не осталось фотографий. Оригиналы сохранены. Добавьте фото перед сохранением или удалите карточку.';
 return true;
}
function clearDrag(){draggedPhoto=null;document.querySelectorAll('.tile.dragging,.tile.drop-target').forEach(tile=>tile.classList.remove('dragging','drop-target'));}
function updatePhotoSelection(){
 const total=current?.photos.length||0;
 $('#select-all-photos').disabled=!total||selected.size===total;
 $('#clear-photo-selection').disabled=!selected.size;
 $('#photo-selection-count').textContent=total?'Выбрано: '+selected.size+' из '+total:'Фотографий пока нет';
}
function renderPhotos(){
 const grid=$('#photos');grid.replaceChildren();
 current.photos.forEach((asset,index)=>{
  const tile=element('div',undefined,'tile'+(selected.has(asset)?' selected':'')+(index===0?' cover-tile':'')),top=element('div',undefined,'tile-top'),label=element('label'),box=document.createElement('input');
  tile.draggable=true;tile.title='Перетащите фото, чтобы изменить порядок';
  box.type='checkbox';box.checked=selected.has(asset);box.addEventListener('change',()=>{box.checked?selected.add(asset):selected.delete(asset);tile.classList.toggle('selected',box.checked);updatePhotoSelection();});
  label.append(box,document.createTextNode('Фото '+(index+1)));top.append(label);
  if(index===0)top.append(element('span','Обложка','cover-badge'));else top.append(element('span','⠿','drag-handle'));
  const img=document.createElement('img');img.src=asset.replace('/media/','/thumbs/');img.alt=current.name+' — фото '+(index+1);img.loading='lazy';img.draggable=false;img.onerror=()=>{img.onerror=null;img.src=asset;};
  const preview=element('button',undefined,'photo-preview');preview.type='button';preview.setAttribute('aria-label','Рассмотреть фото '+(index+1));preview.title='Нажмите, чтобы рассмотреть фото';preview.append(img);preview.addEventListener('click',()=>{if(Date.now()<suppressPhotoClickUntil)return;const openedCard=current;window.EditorPhotoViewer.open(current.photos,index,current.name,preview,asset=>current===openedCard&&removePhoto(asset));});
  const cover=element('button',index===0?'✓ Обложка':'На обложку','cover-button');cover.type='button';cover.disabled=index===0;cover.setAttribute('aria-label',index===0?'Фото '+(index+1)+' уже на обложке':'Выбрать фото '+(index+1)+' на обложку');cover.addEventListener('click',()=>reorderPhoto(asset,0));
  const tools=element('div',undefined,'tile-tools');
  for(const [title,text,action] of [['Раньше','←',-1],['Позже','→',1],['Убрать из карточки','×',0]]){
   const b=element('button',text);b.type='button';b.setAttribute('aria-label',title+' фото '+(index+1));b.disabled=action===-1&&index===0||action===1&&index===current.photos.length-1;
   b.addEventListener('click',()=>{if(action===0)removePhoto(asset);else reorderPhoto(asset,index+action);});tools.append(b);
  }
  tile.addEventListener('dragstart',event=>{if(busy||activeJob||event.target.closest('input,label,button:not(.photo-preview)')){event.preventDefault();return;}suppressPhotoClickUntil=Date.now()+10000;draggedPhoto=asset;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',asset);tile.classList.add('dragging');});
  tile.addEventListener('dragover',event=>{if(draggedPhoto&&draggedPhoto!==asset){event.preventDefault();event.dataTransfer.dropEffect='move';tile.classList.add('drop-target');}});
  tile.addEventListener('dragleave',event=>{if(!tile.contains(event.relatedTarget))tile.classList.remove('drop-target');});
  tile.addEventListener('drop',event=>{if(!draggedPhoto)return;event.preventDefault();const source=draggedPhoto;clearDrag();reorderPhoto(source,current.photos.indexOf(asset));});
  tile.addEventListener('dragend',()=>{suppressPhotoClickUntil=Date.now()+250;clearDrag();});tile.append(top,preview,cover,tools);grid.append(tile);
 });
 updatePhotoSelection();
}
$('#select-all-photos').addEventListener('click',()=>{if(!current)return;selected=new Set(current.photos);renderPhotos();});
$('#clear-photo-selection').addEventListener('click',()=>{selected.clear();renderPhotos();});
async function save(){if(busy)throw Error('Дождитесь загрузки фотографий.');if(!current)throw Error('Выберите карточку.');if(!$('#name').value.trim())throw Error('Введите кличку.');const payload={...current,name:$('#name').value.trim(),tag_number:$('#tag').value.trim(),status:$('#status').value,sex:$('#sex').value,age:$('#age').value.trim(),size:$('#size').value,special_features:$('#special-features').value.trim(),short_info:$('#short-info').value.trim(),search_coat_colors:[...document.querySelectorAll('[name="coat-color"]:checked')].map(n=>n.value),description:$('#description').value.trim(),character_description:$('#character-description').value.trim(),tag_colors:[...document.querySelectorAll('[name="color"]:checked')].map(n=>n.value)};const result=await api('/api/save',payload);dirty=false;await refresh(result.id);message(result.notice||'Карточка сохранена. Для публикации нажмите Push origin в GitHub Desktop.');return result.id;}
$('#form').addEventListener('input',e=>{if(e.target.matches('#name,#tag,#status,#sex,#age,#size,#special-features,#short-info,#description,#character-description,[name="color"],[name="coat-color"]'))changed();});$('#form').addEventListener('submit',async e=>{e.preventDefault();try{await save();}catch(error){message(error.message);}});
$('#search').addEventListener('input',options);$('#picker').addEventListener('change',e=>{if(busy){e.target.value=current?.id||'';return;}if(!discard()){e.target.value=current?.id||'';return;}choose(all.find(d=>d.id===e.target.value));});$('#new-card').addEventListener('click',()=>{if(busy)return;if(discard()){choose(null);$('#name').focus();}});
$('#delete-card').addEventListener('click',async()=>{
 if(busy||activeJob){message('Дождитесь завершения текущей операции.');return;}
 if(!current?.id){message('Выберите сохранённую карточку.');return;}
 const name=all.find(d=>d.id===current.id)?.name||current.name;
 if(!confirm('Удалить карточку «'+name+'» ('+current.id+')?\nФотографии и оригиналы останутся в хранилище.'+(dirty?'\nНесохранённые изменения этой карточки будут отменены.':'')))return;
 const button=$('#delete-card');button.disabled=true;busy=true;
 try{const result=await api('/api/delete',{id:current.id,_revision:current._revision,confirmed:true});dirty=false;await refresh();message(result.notice||'Карточка удалена. Резервная копия и оригиналы сохранены. Для публикации нажмите Push origin в GitHub Desktop.');}
 catch(error){message(error.message);}
 finally{busy=false;button.disabled=!current?.id;}
});

function readFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Не удалось прочитать файл.'));reader.readAsDataURL(file);});}
$('#upload').addEventListener('change',async e=>{if(busy)return;busy=true;try{const files=[...e.target.files];for(let i=0;i<files.length;i++){const file=files[i];if(file.size>60*1024*1024)throw Error('Файл '+file.name+' больше 60 МБ.');message('Сохраняем оригинал '+(i+1)+' из '+files.length+'…');const result=await api('/api/upload',{filename:file.name,data:await readFile(file)});if(!current.photos.includes(result.asset))current.photos.push(result.asset);changed();renderPhotos();}message('Оригиналы сохранены. Нажмите «Сохранить карточку», затем Push origin в GitHub Desktop.');}catch(error){message(error.message);}finally{busy=false;e.target.value='';}});
$('#move').addEventListener('click',async()=>{
 const feedback=text=>{message(text);$('#move-status').textContent=text;};
 try{
  if(!current?.id)throw Error('Сначала сохраните новую карточку.');
  if(dirty)throw Error('Сначала сохраните изменения карточки, затем выберите фото для переноса.');
  if(!selected.size||!$('#target').value)throw Error('Отметьте фото галочкой и выберите другую собаку.');
  let removeEmpty=$('#remove-empty').checked;
  if(selected.size===current.photos.length&&!removeEmpty){
   const target=all.find(d=>d.id===$('#target').value);
   if(!confirm('Вы переносите все фото из «'+current.name+'» в «'+target.name+'». Пустая карточка '+current.id+' будет удалена. Фотографии и их оригиналы сохранятся. Перенести?')){feedback('Перенос отменён. Карточки остались прежними.');return;}
   removeEmpty=true;
  }
  $('#move').disabled=true;feedback('Переносим фотографии…');
  const result=await api('/api/move',{source:current.id,target:$('#target').value,photos:[...selected],_revision:current._revision,remove_empty:removeEmpty});
  await refresh(result.id);feedback(result.notice||'Фото перенесены. Оригиналы сохранились. Нажмите Push origin в GitHub Desktop.');
 }catch(error){feedback(error.message);}finally{$('#move').disabled=false;}
});
$('#bind').addEventListener('click',()=>{if(selected.size!==1){message('Выберите ровно одно фото для привязки оригинала.');return;}$('#bind-file').click();});$('#bind-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>60*1024*1024)throw Error('Файл больше 60 МБ.');await api('/api/bind',{asset:[...selected][0],filename:file.name,data:await readFile(file)});message('Оригинал привязан к фотографии.');}catch(error){message(error.message);}finally{e.target.value='';}});
async function followJob(id){activeJob=id;$('#export').disabled=true;$('#sync').disabled=true;$('#download').hidden=true;$('#archive-location').textContent='';try{while(true){const job=await api('/api/job/'+id);$('#job-status').textContent=job.message+(job.total?' '+job.done+' / '+job.total:'');$('#progress').hidden=!job.total;if(job.total){$('#progress').max=job.total;$('#progress').value=job.done;}if(job.state==='error')throw Error(job.message);if(job.state==='done'){if(job.result){$('#download').href='/download/'+id;$('#download').hidden=false;$('#archive-location').textContent='Архив уже сохранён на компьютере: '+job.result.file;message('Готово: '+job.result.cards+' карточки, '+job.result.photos+' оригиналов.');}else{await refresh(current?.id);message(job.message);}break;}await new Promise(resolve=>setTimeout(resolve,1200));}}catch(error){message(error.message);$('#job-status').textContent=error.message;}finally{activeJob=null;$('#export').disabled=false;$('#sync').disabled=false;}}
$('#export').addEventListener('click',async()=>{try{if(busy)throw Error('Дождитесь сохранения оригиналов.');if(dirty)throw Error('Сначала сохраните изменения карточки.');$('#export').disabled=true;$('#job-status').textContent='Запускаем сборку архива…';const result=await api('/api/export',{source:$('#export-source').value});await followJob(result.job);}catch(error){message(error.message);$('#job-status').textContent=error.message;}finally{if(!activeJob)$('#export').disabled=false;}});
$('#sync').addEventListener('click',async()=>{if(busy){message('Дождитесь загрузки фотографий.');return;}if(!discard())return;try{const result=await api('/api/sync',{});await followJob(result.job);}catch(error){message(error.message);}});
$('#stop').addEventListener('click',async()=>{if(busy||activeJob){message('Дождитесь завершения текущей операции.');return;}if(!discard())return;try{await api('/api/stop',{});document.querySelectorAll('button,input,select,textarea').forEach(n=>n.disabled=true);dirty=false;message('Работа завершена. Можно закрыть эту вкладку.');}catch(error){message(error.message);}});
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue='';}});refresh().catch(error=>message(error.message));
})();
