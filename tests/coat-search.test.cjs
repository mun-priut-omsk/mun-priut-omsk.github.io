'use strict';
const assert=require('node:assert/strict');
const M=require('../static/catalog-model.js');
const dictionary=require('../static/coat-colors.json');
const dog=(labels,extra={})=>({id:'S419',name:'Лада',description:'Овчарка, стоячие уши',tag_number:'1234',tag_colors:[],search_coat_colors:labels,...extra});
// Every explicit form must resolve to its canonical value, including е/ё and case.
for(const entry of dictionary)for(const form of [entry.value,...entry.forms]){
 const query=form.toUpperCase().replaceAll('Ё','Е');
 assert.deepEqual(M.parseCoatQuery(query),{colors:[entry.value],terms:[]},query);
 assert(M.search(dog([entry.value]),query),query);
 assert(!M.search(dog([]),query),query);
}
const mixed=dog(['чёрный','белый','рыжий']);
for(const query of ['чёрно-белая','черно белая','чёрная белая','БЕЛУЮ ЧЕРНУЮ','черной, белой','черно—белая']){
 assert(M.search(mixed,query),query);
 assert(!M.search(dog(['чёрный']),query),query);
 assert(!M.search(dog(['белый']),query),query);
}
assert(M.search(mixed,'чёрная Лада'));
assert(!M.search(dog(['белый']),'чёрная Лада'));
assert(!M.search(mixed,'чёрная Лайма'));
assert(M.search(mixed,'чёрная овчар S419 123'));
assert(!M.search(mixed,'чёрная серая Лада'));
assert(M.search(dog(['чёрно-подпалый']),'черно подпалую'));
assert(!M.search(dog(['чёрный']),'черно-подпалая'));
for(const word of ['Черника','Белка','Рыжик','черновик','белок','сердце']){
 assert.deepEqual(M.parseCoatQuery(word),{colors:[],terms:[word.toLowerCase()]});
 assert(M.search(dog([],{name:word}),word));
}
for(const labels of [undefined,null,[], 'чёрный']){
 assert(M.search(dog(labels),'Лада'));
 assert(M.search(dog(labels),'овчарка 123'));
 assert(M.search(dog(labels),''));
 assert(!M.search(dog(labels),'чёрная'));
}
// A legacy technical description mentioning black is not a coat label.
assert(!M.search(dog(undefined,{description:'Чёрная собака с белой грудкой'}),'чёрная'));
const unnamed=dog(['чёрный'],{name:'Собака S419'}),base={...M.read('https://example.org/'),q:'черная',tab:'all'};
assert(M.matches(unnamed,base));assert(M.matches(unnamed,{...base,tab:'unnamed'}));
assert(!M.matches(unnamed,{...base,tab:'named'}));
assert(M.search(unnamed,'черная S419')); // Card lookup also includes unnamed dogs.
assert(M.matches(mixed,{...base,sex:'',ages:[],sizes:[]}));
const url=M.write('https://example.org/',base);assert.equal(M.read(url).q,'черная');
console.log('PASS: all dictionary forms; exact color words; compound AND; color+name/ID/description; legacy/empty; tabs and URL');

// Explicit short color queries do not turn full dog names into color tokens.
for(const [query,color] of [['рыж','рыжий'],['черн','чёрный'],['чёрн','чёрный'],['бел','белый'],['ЧЕРН','чёрный']]){
 assert(M.search(dog([color]),query),query);
 assert(!M.search(dog([]),query),query);
 assert(M.search(dog([color]),query+' Лада'),query);
 assert(!M.search(dog([color],{name:'Другая'}),query+' Лада'),query);
 assert(!M.search(dog([]),query+' Лада'),query);
}
assert(M.search(mixed,'черн бел'));
assert(!M.search(dog(['чёрный']),'черн бел'));
for(const name of ['Рыжик','Белка','Черника'])assert(M.search(dog([],{name}),name));
assert(M.search(dog([]),'Лад'));
console.log('PASS: short colors, case/e-yo, compound AND, mixed name queries and ordinary name search');
