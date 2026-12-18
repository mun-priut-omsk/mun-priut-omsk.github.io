const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Element{
 constructor(tag,cls='',text=''){this.tag=tag;this.className=cls;this.textContent=text;this.children=[];this.handlers={};this.attributes={};this.classes=new Set(cls.split(' '));this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
 append(...items){this.children.push(...items);}
 setAttribute(key,value){this.attributes[key]=value;}
 addEventListener(type,fn){this.handlers[type]=fn;}
 closest(){return null;}
 emit(type,extra={}){const event={target:this,preventDefault(){this.prevented=true;},...extra};this.handlers[type]?.(event);return event;}
}
const all=(element,predicate)=>[...(predicate(element)?[element]:[]),...element.children.flatMap(n=>all(n,predicate))];
const byClass=(element,cls)=>all(element,n=>n.className.split(' ').includes(cls));
let clock=1000,opened=[];
const context={document:{createElementNS:(ns,tag)=>new Element(tag)},node:(...args)=>new Element(...args),imageURL:path=>path,M:{profileLabels:()=>({})},openDog:(...args)=>opened.push(args),Date:{now:()=>clock}};
vm.createContext(context);const source=fs.readFileSync('static/app.js','utf8');vm.runInContext(source.slice(source.indexOf(' function enablePhotoSwipe('),source.indexOf(' function filtered(')),context);
const make=count=>context.card({name:'Лада',id:'S419',photos:Array.from({length:count},(_,i)=>({thumb:'photo'+i})),status:'shelter'});
const single=make(1);assert.equal(byClass(single,'card-gallery-controls').length,0);
const card=make(12),opening=byClass(card,'card-open')[0],photo=byClass(card,'card-photo')[0],image=photo.children[0],nav=byClass(card,'card-gallery-controls')[0],prev=byClass(card,'card-gallery-previous')[0],next=byClass(card,'card-gallery-next')[0],dots=byClass(card,'card-gallery-dot');
assert.equal(all(opening,n=>n.tag==='button').length,1,'no nested controls');
assert.equal(dots.length,5,'compact capped indicator');assert.equal(image.src,'photo0');
next.emit('click');assert.equal(image.src,'photo1');assert.equal(opened.length,0);
prev.emit('click');assert.equal(image.src,'photo0');prev.emit('click');assert.equal(image.src,'photo11');assert(dots[4].classes.has('active'));
nav.emit('keydown',{key:'ArrowRight'});assert.equal(image.src,'photo0');
nav.emit('keydown',{key:'ArrowLeft'});assert.equal(image.src,'photo11');
opening.emit('click');assert.equal(opened[0][2],11,'profile opens selected photograph');
function swipe(dx,dy=0){photo.emit('touchstart',{touches:[{clientX:160,clientY:100}]});photo.emit('touchend',{changedTouches:[{clientX:160+dx,clientY:100+dy}]});}
swipe(-80);assert.equal(image.src,'photo0');assert(opening.emit('click').prevented,'swipe must not open profile');assert.equal(opened.length,1);
clock+=600;opening.emit('click');assert.equal(opened.length,2);
swipe(80);assert.equal(image.src,'photo11');
swipe(-10);assert.equal(image.src,'photo11','tap does not switch');
swipe(-50,100);assert.equal(image.src,'photo11','vertical scroll does not switch');
photo.emit('touchstart',{touches:[{clientX:160,clientY:100}]});photo.emit('touchcancel');photo.emit('touchend',{changedTouches:[{clientX:0,clientY:100}]});assert.equal(image.src,'photo11');
const pair=make(2);assert.equal(byClass(pair,'card-gallery-dot').length,2);
assert.equal(byClass(card,'card-gallery-arrow').length,2);assert.equal(next.attributes['aria-label'],'Следующее фото: Лада');
console.log('PASS: arrows, wraparound, keyboard, selected photo in profile, bounded indicator, single photo, touch direction/threshold/cancel and click suppression; no nested buttons');

context.M.profileLabels=()=>({sex:'Мальчик',age:'Взрослый',size:'Средний'});
const preview=short_info=>context.card({id:'S322',name:'Бим',photos:[{thumb:'cover'}],short_info});
for(const empty of [undefined,null,'','  \n  ']){
 const emptyCard=preview(empty);assert.equal(byClass(emptyCard,'card-short-info').length,0);
 assert.deepEqual(byClass(emptyCard,'card-body')[0].children.map(n=>n.className),['card-heading','card-summary','card-more']);
}
const text='Собака-улыбака и профессиональный обниматель',withInfo=preview('  '+text+'  '),info=byClass(withInfo,'card-short-info')[0];
assert.equal(info.textContent,text);
assert.deepEqual(byClass(withInfo,'card-body')[0].children.map(n=>n.className),['card-heading','card-short-info','card-summary','card-more']);
assert(byClass(withInfo,'card-open')[0].attributes['aria-describedby'].includes('card-short-info-S322'));
assert.equal(byClass(preview('<b>Текст</b>'),'card-short-info')[0].textContent,'<b>Текст</b>');
console.log('PASS: short info order, trim, missing/null/whitespace omission, accessible description, plain text');
