/* JPEG copies are made locally on demand; published WebP files stay unchanged. */
(function(root){
 'use strict';
 async function toJpeg(src){
  const image=await new Promise((resolve,reject)=>{
   const photo=new Image();photo.onload=()=>resolve(photo);photo.onerror=()=>reject(new Error('Не удалось загрузить фото'));photo.src=src;
  });
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const context=canvas.getContext('2d');if(!context)throw new Error('Не удалось подготовить фото');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
   if(blob&&blob.type==='image/jpeg')resolve(blob);else reject(new Error('Не удалось создать JPEG'));
  },'image/jpeg',.95));
 }
 async function save(src,filename){
  const blob=await toJpeg(src),url=URL.createObjectURL(blob),link=document.createElement('a');
  try{link.href=url;link.download=filename;link.hidden=true;document.body.append(link);link.click();}
  finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 }
 const api={toJpeg,save};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PhotoDownload=api;
})(typeof globalThis!=='undefined'?globalThis:this);
