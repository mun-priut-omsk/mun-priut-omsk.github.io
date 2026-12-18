const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../static/catalog-model.js');
const context={M,node:(tag,cls,text)=>({tag,cls,text})};vm.createContext(context);
const source=fs.readFileSync('static/app.js','utf8');vm.runInContext(source.slice(source.indexOf(' function appendProfileTags('),source.indexOf(' function renderCharacterDescription(')),context);
for(const sex of ['male','female','unknown'])for(const [age,group] of [['1 год','puppy'],['3 года 11 месяцев','puppy'],['4 года','adult'],['7 лет','adult'],['8 лет','senior'],['',null],['неизвестно',null],[null,null]]){
 const dog={age,sex,size:'medium'},before=JSON.stringify(dog),tags={children:[],append(n){this.children.push(n)}};
 context.appendProfileTags(tags,dog);assert.equal(JSON.stringify(dog),before,'saved age must remain untouched');
 const texts=tags.children.map(n=>n.text);assert(texts.includes('Средний размер'));
 const expected=M.profileLabels(dog).age;if(group)assert(texts.includes(expected));else assert.equal(texts.length,sex==='unknown'?1:2);
 assert(!texts.some(text=>/\d/.test(text)),'exact age must not be visible');
}
const html=fs.readFileSync('static/index.html','utf8');
assert(html.indexOf('id="dog-title"')<html.indexOf('id="dog-id"'));
assert(html.indexOf('id="download-photo"')<html.indexOf('id="dog-id"'));
assert(html.includes('<span id="dog-id" class="detail-card-id"></span>'));
console.log('PASS: full profile age categories, sex agreement, empty/unknown age, original data retained and card ID moved after download');
