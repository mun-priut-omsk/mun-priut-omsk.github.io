/* Catalog state and matching. No characteristics are inferred from names or photos. */
(function(root){
 'use strict';
 const sexes=['male','female'],ages=['puppy','adult','senior'],sizes=['small','medium','large'];
 const labels={male:'Мальчик',female:'Девочка',puppy:'Молодая · до 3 лет включительно',adult:'Взрослая · 4–7 лет',senior:'Возрастная · от 8 лет',small:'Небольшой',medium:'Средний',large:'Крупный'};
 const norm=s=>String(s||'').toLowerCase().replaceAll('ё','е');
 const unnamed=d=>!String(d.name||'').trim()||/^(?:Собака|Серия)(?:\s|$)|^Без\s+клички(?:\s|$)/iu.test(String(d.name).trim());
 const empty=()=>({sex:'',ages:[],sizes:[]});
 const clean=f=>({sex:sexes.includes(f.sex)?f.sex:'',ages:ages.filter(v=>(f.ages||[]).includes(v)),sizes:sizes.filter(v=>(f.sizes||[]).includes(v))});
 function read(url){const p=new URL(url).searchParams;return {q:p.get('q')||'',tab:['all','named','unnamed','home'].includes(p.get('tab'))?p.get('tab'):'named',sort:['name','id','newest'].includes(p.get('sort'))?p.get('sort'):'name',page:Math.min(10000,Math.max(1,Math.floor(Number(p.get('page')))||1)),...clean({sex:p.get('sex'),ages:(p.get('age')||'').split(','),sizes:(p.get('size')||'').split(',')})};}
 function write(url,s){const u=new URL(url);for(const k of ['q','tab','sort','sex','age','size','page'])u.searchParams.delete(k);if(s.q)u.searchParams.set('q',s.q);if(s.tab!=='named')u.searchParams.set('tab',s.tab);if(s.sort!=='name')u.searchParams.set('sort',s.sort);if(s.sex)u.searchParams.set('sex',s.sex);if(s.ages.length)u.searchParams.set('age',s.ages.join(','));if(s.sizes.length)u.searchParams.set('size',s.sizes.join(','));if(s.page>1)u.searchParams.set('page',s.page);return u;}
 const tokens=value=>norm(value).match(/[\p{L}\p{N}]+/gu)||[];
 let coatRules=[];
 function configureCoatDictionary(dictionary){
  coatRules=dictionary.flatMap(entry=>[entry.value,...entry.forms].map(form=>({words:tokens(form),value:entry.value}))).sort((a,b)=>b.words.length-a.words.length);
 }
 function parseCoatQuery(query){
  const words=tokens(query),colors=new Set(),terms=[];
  for(let i=0;i<words.length;){
   const rule=coatRules.find(rule=>rule.words.every((word,j)=>words[i+j]===word));
   if(rule){colors.add(rule.value);i+=rule.words.length;}else terms.push(words[i++]);
  }
  return {colors:[...colors],terms};
 }
 const cardNumber=value=>{const match=norm(value).match(/^[sс]?(\d+)$/u);return match?match[1].replace(/^0+(?=\d)/u,''):null;};
 function parseSearchQuery(query){
  const compact=norm(query).replace(/(^|[^\p{L}\p{N}])([sс])\s+(?=\d)/gu,'$1$2');
  const parsed=parseCoatQuery(compact);
  if(parsed.terms.some(term=>cardNumber(term)!==null))parsed.terms=parsed.terms.filter(term=>!['карточка','карточки','номер'].includes(term));
  return parsed;
 }
 function isCardQuery(query){
  const {terms}=parseSearchQuery(query);
  return terms.some(term=>/^[sс]\d+$/u.test(term))||terms.length===1&&cardNumber(terms[0])!==null;
 }
 function search(d,q){
  const {colors,terms}=parseSearchQuery(q),saved=new Set((Array.isArray(d.search_coat_colors)?d.search_coat_colors:[]).filter(v=>typeof v==='string').map(norm));
  if(!colors.every(color=>saved.has(norm(color))))return false;
  if(!terms.length)return true;
  const aliases=Array.isArray(d.previous_ids)?d.previous_ids:[],numbers=new Set([d.id,...aliases].map(cardNumber).filter(value=>value!==null));
  const matchesNumber=term=>cardNumber(term)!==null&&numbers.has(cardNumber(term));
  if(unnamed(d)&&!terms.some(matchesNumber))return false;
  const words=tokens([d.id,...aliases,d.name,d.character_description,d.description,d.tag_number,...(d.tag_colors||[])].join(' '));
  // Explicit card references match whole IDs; plain numbers still support tag searches.
  return terms.every(term=>/^[sс]\d+$/u.test(term)?matchesNumber(term):matchesNumber(term)||words.some(word=>word.startsWith(term)));
 }
 function ageYears(value){
  if(typeof value==='number')return Number.isFinite(value)&&value>=0?value:null;
  const text=norm(value).trim().replace(/^(?:около|примерно|~)\s*/, '');
  const match=text.match(/^(\d+(?:[.,]\d+)?)\s*(лет|года?|г\.?|месяц(?:а|ев)?|мес\.?)?(?:\s+(\d+)\s*(?:месяц(?:а|ев)?|мес\.?))?$/u);
  if(!match)return null;
  const amount=Number(match[1].replace(',','.')),unit=match[2]||'лет',months=Number(match[3]||0);
  if(unit.startsWith('мес')&&months)return null;
  return unit.startsWith('мес')?amount/12:amount+months/12;
 }
 function ageGroup(years){return typeof years==='number'&&Number.isFinite(years)&&years>=0?(years<4?'puppy':years<8?'adult':'senior'):null;}
 function profileLabels(d){
  const male=d.sex==='male',group=ageGroup(ageYears(d.age));
  // With unknown sex, adjectives agree with the generic noun «собака»; no sex is inferred.
  return {
   sex:{male:'Мальчик',female:'Девочка'}[d.sex]||'',
   age:(male?{puppy:'Молодой',adult:'Взрослый',senior:'Возрастной'}:{puppy:'Молодая',adult:'Взрослая',senior:'Возрастная'})[group]||'',
   size:(male?{small:'Небольшой',medium:'Средний',large:'Крупный'}:{small:'Небольшая',medium:'Средняя',large:'Крупная'})[d.size]||''
  };
 }
 function matches(d,s,available={age:true,size:true}){
  const named=!unnamed(d);
  if(!(s.tab==='all'||s.tab==='home'&&d.status==='home'||s.tab==='named'&&named&&d.status!=='home'||s.tab==='unnamed'&&!named))return false;
  if(!search(d,s.q)||s.sex&&d.sex!==s.sex)return false;
  // Both age and size come from the saved card. Unreadable ages never get guessed.
  if((s.ages.length||s.sizes.length)&&!named)return false;
  if(available.age&&s.ages.length&&!s.ages.includes(ageGroup(ageYears(d.age))))return false;
  if(available.size&&s.sizes.length&&!s.sizes.includes(d.size))return false;
  return true;
 }
 const count=f=>(f.sex?1:0)+f.ages.length+f.sizes.length;
 function dogWord(n){const a=Math.abs(n)%100,b=a%10;return a>=11&&a<=14?'собак':b===1?'собаку':b>=2&&b<=4?'собаки':'собак';}
 const api={labels,empty,clean,read,write,search,isCardQuery,parseCoatQuery,configureCoatDictionary,unnamed,ageYears,ageGroup,profileLabels,matches,count,dogWord};
 if(typeof module!=='undefined'&&module.exports){configureCoatDictionary(require('./coat-colors.json'));module.exports=api;}else root.CatalogModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
