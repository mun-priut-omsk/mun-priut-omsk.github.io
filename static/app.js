(()=>{'use strict';
 const $=s=>document.querySelector(s),base=new URL('./',location.href),practiceKey='dog-catalog-practice-v1';
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const unnamed=d=>!String(d.name||'').trim()||/^(?:Собака|Серия)(?:\s|$)|^Без\s+клички(?:\s|$)/iu.test(String(d.name).trim()),norm=s=>String(s).toLowerCase().replaceAll('ё','е');
 const nameOrder=new Intl.Collator('ru',{sensitivity:'base',numeric:true});
 const compareByName=(a,b)=>Number(unnamed(a))-Number(unnamed(b))||nameOrder.compare(String(a.name).trim(),String(b.name).trim())||nameOrder.compare(a.id,b.id);
 const M=CatalogModel;
 const readSearchState=url=>{const selection=M.read(url);if(M.isCardQuery(selection.q))selection.tab='all';return selection;};
 let state=readSearchState(location.href),draft=null,searchTimer=null,lockedY=0,restoring=false;
 let dogs=[],shown=state.page*24,current=null,index=0,trigger=null,practiceEnabled=false;
 function findDog(id){return dogs.find(d=>d.id===id||(d.previous_ids||[]).includes(id));}
 function imageURL(path){return new URL(path,base).href;}
 function featureBadge(text){
  const badge=node('span','card-feature-badge'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
  for(const data of ['M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z','m12 5.67-2 3.8 4 3-3 3.5 1 5.26']){
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',data);svg.append(path);
  }
  badge.append(svg,node('span','card-feature-text',text));return badge;
 }
 function enablePhotoSwipe(surface,onStep,onSwiped=()=>{}){
  let start=null;
  surface.addEventListener('touchstart',event=>{
   start=event.touches.length===1&&!event.target.closest('.card-gallery-arrow,.photo-arrow,.card-feature-badge')?{x:event.touches[0].clientX,y:event.touches[0].clientY,time:Date.now()}:null;
  },{passive:true});
  surface.addEventListener('touchend',event=>{
   const first=start;start=null;if(!first||!event.changedTouches.length)return;
   const dx=event.changedTouches[0].clientX-first.x,dy=event.changedTouches[0].clientY-first.y;
   if(Date.now()-first.time<900&&Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.3){onSwiped();onStep(dx<0?1:-1);}
  },{passive:true});
  surface.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 }
 function card(d){
  const article=node('article','dog-card'),button=node('button','card-open'),describedBy=[];button.type='button';button.setAttribute('aria-label','Открыть карточку: '+d.name);
  const photo=node('div','card-photo'),img=node('img');img.src=imageURL(d.photos[0].thumb);img.alt=d.name;img.loading='lazy';img.decoding='async';photo.append(img);
  const features=String(d.special_features||'').trim();if(features){const badge=featureBadge(features);badge.id='card-features-'+d.id;photo.append(badge);describedBy.push(badge.id);}
  if(d.status==='home')photo.append(node('span','home-badge','Дома'));
  photo.append(node('span','photo-amount',d.photos.length+' фото'));
  const body=node('div','card-body'),heading=node('div','card-heading');heading.append(node('h3','',d.name));body.append(heading);
  const shortInfo=String(d.short_info||'').trim();
  if(shortInfo){const info=node('p','card-short-info',shortInfo);info.id='card-short-info-'+d.id;body.append(info);describedBy.push(info.id);}
  const profile=M.profileLabels(d),traits=[profile.sex,profile.age,profile.size].filter(Boolean);
  if(traits.length){
   const summary=node('p','card-summary');summary.id='card-summary-'+d.id;summary.setAttribute('aria-label',traits.join(' · '));
   for(const trait of traits){
    const item=node('span','card-trait'),separator=node('span','card-trait-separator','·');separator.setAttribute('aria-hidden','true');
    item.append(separator,node('span','',trait));item.setAttribute('aria-hidden','true');summary.append(item);
   }
   body.append(summary);describedBy.push(summary.id);
  }
  const more=node('span','card-more'),surface=node('span','card-more-surface'),arrow=node('span','card-more-arrow','→');arrow.setAttribute('aria-hidden','true');
  surface.append(node('span','','Подробнее'),arrow);more.append(surface);body.append(more);
  if(describedBy.length)button.setAttribute('aria-describedby',describedBy.join(' '));
  let photoIndex=0,suppressClickUntil=0;
  button.append(photo,body);button.addEventListener('click',event=>{if(Date.now()<suppressClickUntil){event.preventDefault();return;}openDog(d,button,photoIndex);});article.append(button);
  if(d.photos.length>1){
   const controls=node('div','card-gallery-controls'),previous=node('button','card-gallery-arrow card-gallery-previous'),next=node('button','card-gallery-arrow card-gallery-next'),indicator=node('span','card-gallery-indicator');
   controls.setAttribute('role','group');controls.setAttribute('aria-label','Фотографии: '+d.name);
   indicator.setAttribute('aria-live','polite');indicator.setAttribute('aria-atomic','true');
   const status=node('span','sr-only'),dots=Array.from({length:Math.min(5,d.photos.length)},()=>{const dot=node('span','card-gallery-dot');dot.setAttribute('aria-hidden','true');indicator.append(dot);return dot;});indicator.append(status);
   function showPhoto(delta){
    photoIndex=(photoIndex+delta+d.photos.length)%d.photos.length;img.src=imageURL(d.photos[photoIndex].thumb);img.alt=d.name+' — фото '+(photoIndex+1);img.draggable=false;
    status.textContent='Фото '+(photoIndex+1)+' из '+d.photos.length;
    const offset=Math.max(0,Math.min(photoIndex-2,d.photos.length-dots.length));
    dots.forEach((dot,i)=>dot.classList.toggle('active',offset+i===photoIndex));
   }
   for(const [arrow,delta,label] of [[previous,-1,'Предыдущее фото'],[next,1,'Следующее фото']]){
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))icon.setAttribute(key,value);
    path.setAttribute('d',delta<0?'M19 12H5m6-6-6 6 6 6':'M5 12h14m-6-6 6 6-6 6');icon.append(path);arrow.append(icon);
    arrow.type='button';arrow.setAttribute('aria-label',label+': '+d.name);arrow.addEventListener('click',()=>showPhoto(delta));
   }
   controls.append(previous,indicator,next);article.append(controls);showPhoto(0);
   controls.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();showPhoto(event.key==='ArrowLeft'?-1:1);}});
   enablePhotoSwipe(photo,showPhoto,()=>{suppressClickUntil=Date.now()+500;});
  }
  return article;
 }
 function filtered(selection=state){
  const list=dogs.filter(d=>M.matches(d,selection));
  return list.sort((a,b)=>selection.sort==='name'?compareByName(a,b):selection.sort==='newest'?b.id.localeCompare(a.id,'ru',{numeric:true}):a.id.localeCompare(b.id,'ru',{numeric:true}));
 }
 function render(){const list=filtered(),grid=$('#dog-grid');grid.replaceChildren(...list.slice(0,shown).map(card));$('#result-count').textContent='Найдено: '+list.length;$('#empty-state').hidden=!!list.length;$('#load-more').hidden=list.length<=shown;renderChips();syncControls();}
 function syncControls(){
  $('#search').value=state.q;$('#sort').value=state.sort;
  document.querySelectorAll('[data-filter]').forEach(b=>{const active=b.dataset.filter===state.tab;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  document.querySelectorAll('#desktop-fields input').forEach(i=>i.checked=i.name==='desktop-sex'?state.sex===i.value:state[i.dataset.group].includes(i.value));
  $('#open-filters').textContent='Фильтры'+(M.count(state)?' · '+M.count(state):'');
 }
 function renderChips(){
  const area=$('#active-filters');area.replaceChildren();
  for(const [group,values] of [['sex',state.sex?[state.sex]:[]],['ages',state.ages],['sizes',state.sizes]])for(const value of values){
   const b=node('button','active-chip',M.labels[value]);b.type='button';b.setAttribute('aria-label','Убрать: '+M.labels[value]);b.append(node('span','','×'));b.addEventListener('click',()=>{if(group==='sex')state.sex='';else state[group]=state[group].filter(v=>v!==value);apply();});area.append(b);
  }
  $('#clear-profile').hidden=!M.count(state);
 }
 function persist(){clearTimeout(searchTimer);const url=M.write(location.href,state);if(url.href!==location.href)history.pushState(null,'',url);}
 function showResults(){const target=$('#results-start'),rect=target.getBoundingClientRect(),top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--catalog-top'))||16;const offset=top+12;if(rect.top<offset||rect.top>innerHeight-80)window.scrollBy({top:rect.top-offset,behavior:'auto'});}
 function apply(){state.page=1;shown=24;persist();render();showResults();}
 function resetProfile(){Object.assign(state,M.empty());apply();}
 function makeFields(container,prefix){
  for(const [key,title,options,type] of [['sex','Пол',[['','Любой'],['male','Мальчик'],['female','Девочка']],'radio'],['ages','Возраст',[['puppy',M.labels.puppy],['adult',M.labels.adult],['senior',M.labels.senior]],'checkbox'],['sizes','Размер',[['small','Небольшой'],['medium','Средний'],['large','Крупный']],'checkbox']]){
   const field=node('fieldset','profile-group');field.append(node('legend','',title));for(const [value,label] of options){const item=node('label','profile-option'),input=node('input');input.type=type;input.name=prefix+'-'+key;input.value=value;input.dataset.group=key;item.append(input,node('span','',label));field.append(item);}container.append(field);
  }
  container.addEventListener('change',e=>{const i=e.target;if(!i.matches('input'))return;const selection=prefix==='desktop'?state:draft;if(i.dataset.group==='sex')selection.sex=i.value;else selection[i.dataset.group]=[...container.querySelectorAll('input[data-group="'+i.dataset.group+'"]:checked')].map(n=>n.value);if(prefix==='desktop')apply();else updateDraftCount();});
 }
 function updateDraftCount(){$('#apply-filters').textContent='Показать '+filtered({...state,...draft}).length+' '+M.dogWord(filtered({...state,...draft}).length);}
 function syncDraft(){document.querySelectorAll('#mobile-fields input').forEach(i=>i.checked=i.dataset.group==='sex'?draft.sex===i.value:draft[i.dataset.group].includes(i.value));updateDraftCount();}
 function openFilters(){clearTimeout(searchTimer);persist();draft=M.clean(state);syncDraft();lockedY=scrollY;document.body.style.setProperty('--locked-scroll',-lockedY+'px');document.body.classList.add('filters-open');$('#filters-dialog').showModal();$('#close-filters').focus();}
 function finishFilters(){if(!document.body.classList.contains('filters-open'))return;draft=null;document.body.classList.remove('filters-open');document.body.style.removeProperty('--locked-scroll');window.scrollTo({top:lockedY,behavior:'instant'});$('#open-filters').focus({preventScroll:true});}
 function closeFilters(){$('#filters-dialog').close();finishFilters();}
 makeFields($('#desktop-fields'),'desktop');makeFields($('#mobile-fields'),'mobile');
 $('#open-filters').addEventListener('click',openFilters);$('#close-filters').addEventListener('click',closeFilters);
 $('#mobile-reset').addEventListener('click',()=>{draft=M.empty();syncDraft();});
 $('#apply-filters').addEventListener('click',()=>{Object.assign(state,M.clean(draft));closeFilters();apply();});
 $('#filters-dialog').addEventListener('close',finishFilters);
 $('#filters-dialog').addEventListener('keydown',e=>{if(e.key!=='Tab')return;const focusable=[...$('#filters-dialog').querySelectorAll('button,input')].filter(n=>!n.disabled);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
 $('#filters-dialog').addEventListener('click',e=>{if(e.target===$('#filters-dialog'))closeFilters();});
 $('#desktop-reset').addEventListener('click',resetProfile);$('#clear-profile').addEventListener('click',resetProfile);
 function restore(){clearTimeout(searchTimer);if($('#filters-dialog').open)closeFilters();state=readSearchState(location.href);shown=state.page*24;render();const id=new URL(location.href).searchParams.get('dog');if(current&&!id){restoring=true;$('#dog-dialog').close();}if(id){const d=findDog(id);if(d)openDog(d,null);}}
 window.addEventListener('popstate',restore);
 const headerObserver=new ResizeObserver(()=>{const header=$('.site-header'),fixed=['sticky','fixed'].includes(getComputedStyle(header).position);document.documentElement.style.setProperty('--catalog-top',(fixed?header.offsetHeight+12:12)+'px');});headerObserver.observe($('.site-header'));
 matchMedia('(max-width:900px)').addEventListener('change',e=>{if(!e.matches&&$('#filters-dialog').open)closeFilters();});
 function setPhoto(){
  const p=current.photos[index],img=$('#detail-photo');img.src=imageURL(p.full);img.alt=current.name+' — фото '+(index+1);$('#photo-counter').textContent=(index+1)+' / '+current.photos.length;
  $('#previous-photo').hidden=$('#next-photo').hidden=current.photos.length<2;
  document.querySelectorAll('.thumbnail').forEach((n,i)=>{n.classList.toggle('active',i===index);n.setAttribute('aria-pressed',String(i===index));});
 }
 function appendProfileTags(tags,d){
  const sex={male:'Мальчик',female:'Девочка'}[d.sex];
  if(sex)tags.append(node('span','detail-tag',sex));
  const age=M.profileLabels(d).age;
  if(age)tags.append(node('span','detail-tag',age));
  const size={small:'Небольшой размер',medium:'Средний размер',large:'Крупный размер'}[d.size];
  if(size)tags.append(node('span','detail-tag',size));
 }
 function renderCharacterDescription(value){
  const text=String(value||''),fragment=document.createDocumentFragment();let position=0;
  for(const match of text.matchAll(/\*\*([\s\S]+?)\*\*/g)){fragment.append(document.createTextNode(text.slice(position,match.index)),node('strong','',match[1]));position=match.index+match[0].length;}
  fragment.append(document.createTextNode(text.slice(position)));return fragment;
 }
 function openDog(d,source,photoIndex=0){
  current=d;index=photoIndex;trigger=source;$('#dog-title').textContent=d.name;$('#dog-id').textContent='Карточка '+d.id;$('#detail-description').replaceChildren(renderCharacterDescription(d.character_description));$('#detail-description').hidden=!String(d.character_description||'').trim();$('#copy-status').textContent='';
  const tags=$('#detail-tags');tags.replaceChildren();if(d.status==='home')tags.append(node('span','detail-tag','♡ Дома'));else if(d.status==='shelter')tags.append(node('span','detail-tag','В приюте'));
  appendProfileTags(tags,d);
  const features=String(d.special_features||'').trim();if(features)tags.append(node('span','detail-tag detail-feature',features));
  const thumbnails=$('#thumbnails');thumbnails.replaceChildren(...d.photos.map((p,i)=>{const b=node('button','thumbnail'),im=node('img');b.type='button';b.setAttribute('aria-label','Показать фото '+(i+1));im.src=imageURL(p.thumb);im.alt='';im.loading='lazy';b.append(im);b.addEventListener('click',()=>{index=i;setPhoto();});return b;}));setPhoto();
  const url=new URL(location.href);url.searchParams.set('dog',d.id);history.replaceState(null,'',url);if(!$('#dog-dialog').open)$('#dog-dialog').showModal();document.body.classList.add('dialog-open');$('#close-dialog').focus();
 }
 $('#close-dialog').addEventListener('click',()=>$('#dog-dialog').close());$('#dog-dialog').addEventListener('click',e=>{if(e.target===$('#dog-dialog'))$('#dog-dialog').close();});
 $('#dog-dialog').addEventListener('close',()=>{document.body.classList.remove('dialog-open');const url=new URL(location.href);url.searchParams.delete('dog');if(!restoring)history.replaceState(null,'',url);restoring=false;$('#detail-photo').removeAttribute('src');trigger?.focus({preventScroll:true});current=null;});
 const step=delta=>{if(current){index=(index+delta+current.photos.length)%current.photos.length;setPhoto();}};$('#previous-photo').addEventListener('click',()=>step(-1));$('#next-photo').addEventListener('click',()=>step(1));
 enablePhotoSwipe($('.gallery-stage'),step);
 $('#dog-dialog').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}});
 let downloadingPhoto=false;
 $('#download-photo').addEventListener('click',async()=>{
  if(!current||downloadingPhoto)return;
  const src=imageURL(current.photos[index].full),filename=current.name.replace(/[\\/:*?"<>|]/g,'_')+'_'+(index+1)+'.jpg',button=$('#download-photo');
  downloadingPhoto=true;button.disabled=true;button.textContent='Подготовка JPEG…';$('#copy-status').textContent='';
  try{await PhotoDownload.save(src,filename);}
  catch{$('#copy-status').textContent='Не удалось скачать фото. Попробуйте ещё раз.';}
  finally{downloadingPhoto=false;button.disabled=false;button.textContent='Скачать фото ↗';}
 });
 $('#copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);$('#copy-status').textContent='Ссылка скопирована — можно отправить её друзьям.';}catch{$('#copy-status').textContent='Скопируйте ссылку из адресной строки браузера.';}});
 $('#search').addEventListener('input',()=>{state.q=$('#search').value;if(M.isCardQuery(state.q))state.tab='all';state.page=1;shown=24;render();clearTimeout(searchTimer);searchTimer=setTimeout(persist,300);});
 $('#sort').addEventListener('change',()=>{state.sort=$('#sort').value;apply();});
 $('#load-more').addEventListener('click',()=>{const previous=shown;state.page++;shown=state.page*24;persist();render();const firstNew=$('#dog-grid').children[previous]?.querySelector('button');firstNew?.focus({preventScroll:true});});
 document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{state.tab=b.dataset.filter;apply();}));
 $('#reset-search').addEventListener('click',resetProfile);
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!$('#dog-dialog').open&&!$('#filters-dialog').open&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();$('#search').focus();}});
 function mergePractice(){if(!practiceEnabled)return;try{const overrides=JSON.parse(localStorage.getItem(practiceKey)||'{}');dogs=dogs.map(d=>({...d,...overrides[d.id]}));$('#practice-banner').hidden=!Object.keys(overrides).length;}catch{}}
 window.addEventListener('storage',e=>{if(e.key===practiceKey)location.reload();});
 fetch(new URL('data/dogs.json',base),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(data=>{
  M.configureCoatDictionary(data.coat_dictionary||[]);if(M.isCardQuery(state.q))state.tab='all';dogs=data.dogs;practiceEnabled=data.practice_enabled;mergePractice();if($('#practice-link')) $('#practice-link').hidden=!practiceEnabled;
  render();const id=new URL(location.href).searchParams.get('dog');if(id){const d=findDog(id);if(d)openDog(d,null);}
 }).catch(error=>{$('#load-error').hidden=false;$('#result-count').textContent='Каталог недоступен';console.error('Catalog loading failed',error);});
})();
