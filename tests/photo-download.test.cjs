const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
(async()=>{
 let quality,mime,background,drawn,clicked,removed=false,revoked=false,timer;
 const canvas={getContext:()=>({set fillStyle(value){background=value;},fillRect(){},drawImage(image){drawn=image;}}),toBlob(callback,type,q){mime=type;quality=q;callback(new Blob([new Uint8Array([255,216,255,217])],{type}));}};
 const link={click(){clicked={href:this.href,download:this.download};},remove(){removed=true;}};
 class Picture{constructor(){this.naturalWidth=1400;this.naturalHeight=934;}set src(value){this.source=value;queueMicrotask(()=>value==='bad'?this.onerror():this.onload());}}
 const context={module:{exports:{}},Image:Picture,document:{createElement:tag=>tag==='canvas'?canvas:link,body:{append(){}}},URL:{createObjectURL:blob=>{assert.equal(blob.type,'image/jpeg');return 'blob:jpeg';},revokeObjectURL:()=>revoked=true},setTimeout:fn=>timer=fn};
 vm.createContext(context);vm.runInContext(fs.readFileSync('static/photo-download.js','utf8'),context);
 await context.module.exports.save('/photo.webp','Коза_2.jpg');
 assert.equal(canvas.width,1400);assert.equal(canvas.height,934);assert.equal(mime,'image/jpeg');assert.equal(quality,.95);assert.equal(background,'#fff');assert.equal(drawn.source,'/photo.webp');
 assert.deepEqual(clicked,{href:'blob:jpeg',download:'Коза_2.jpg'});assert(removed);assert(!revoked);timer();assert(revoked);
 await assert.rejects(context.module.exports.toJpeg('bad'));
 canvas.toBlob=callback=>callback(null);await assert.rejects(context.module.exports.toJpeg('/photo.webp'));
 canvas.toBlob=callback=>callback(new Blob(['bad'],{type:'image/png'}));await assert.rejects(context.module.exports.toJpeg('/photo.webp'));
 // A user click snapshots the selected dog/photo even when the gallery changes mid-conversion.
 let handler,resolveSave,calls=[];
 const button={textContent:'Скачать фото ↗',disabled:false,addEventListener:(type,fn)=>handler=fn},status={textContent:''};
 const app={current:{name:'Коза/тест',photos:[{full:'one.webp'},{full:'two.webp'}]},index:1,imageURL:path=>'https://example.org/'+path,$:selector=>selector==='#download-photo'?button:status,PhotoDownload:{save:(...args)=>{calls.push(args);return new Promise(resolve=>resolveSave=resolve);}}};
 vm.createContext(app);const source=fs.readFileSync('static/app.js','utf8');vm.runInContext(source.slice(source.indexOf(' let downloadingPhoto=false;'),source.indexOf(" $('#copy-link').addEventListener")),app);
 const job=handler();assert(button.disabled);assert.equal(button.textContent,'Подготовка JPEG…');await handler();assert.equal(calls.length,1);
 app.index=0;assert.deepEqual(calls[0],['https://example.org/two.webp','Коза_тест_2.jpg']);resolveSave();await job;assert(!button.disabled);assert.equal(button.textContent,'Скачать фото ↗');
 app.PhotoDownload.save=async()=>{throw Error('test failure');};await handler();assert(!button.disabled);assert(status.textContent.includes('Не удалось скачать фото'));
 console.log('PASS: JPEG MIME/quality/dimensions, white alpha background, download name and cleanup, load/encoding errors, selected-photo snapshot, duplicate-click guard and retry');
})().catch(error=>{console.error(error);process.exitCode=1;});
