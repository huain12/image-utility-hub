/* Image Utility Hub — all processing local in browser (Canvas). No uploads. */
(function(){
"use strict";
/* ---------- pure helpers (unit-tested in Node) ---------- */
function formatBytes(b){if(b==null||isNaN(b))return"—";if(b<1024)return b+" B";if(b<1024*1024)return (b/1024).toFixed(1)+" KB";return (b/1048576).toFixed(2)+" MB";}
function extFor(mime){return mime==="image/jpeg"?"jpg":mime==="image/png"?"png":mime==="image/webp"?"webp":"img";}
function baseName(name){return String(name||"image").replace(/\.[^.]+$/,"").replace(/[^\w\- ]+/g,"").trim()||"image";}
function pctSaved(orig,out){if(!orig)return 0;return Math.round((1-out/orig)*1000)/10;}
function aspectOther(known,sw,sh,forWidth){return Math.max(1,Math.round(forWidth?known*sh/sw:known*sw/sh));}
/* draw plan: mode stretch|crop(fill)|fit(pad) */
function computeDraw(sw,sh,tw,th,mode){
 tw=Math.max(1,Math.round(tw));th=Math.max(1,Math.round(th));
 if(mode==="stretch")return{cw:tw,ch:th,dx:0,dy:0,dw:tw,dh:th};
 var scale=mode==="crop"?Math.max(tw/sw,th/sh):Math.min(tw/sw,th/sh);
 var dw=Math.round(sw*scale),dh=Math.round(sh*scale);
 return{cw:tw,ch:th,dx:Math.round((tw-dw)/2),dy:Math.round((th-dh)/2),dw:dw,dh:dh};
}
var CRC_TABLE=null;
function crc32(bytes){
 if(!CRC_TABLE){CRC_TABLE=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC_TABLE[n]=c>>>0;}}
 var crc=0xFFFFFFFF;for(var i=0;i<bytes.length;i++)crc=CRC_TABLE[(crc^bytes[i])&0xFF]^(crc>>>8);
 return (crc^0xFFFFFFFF)>>>0;
}
/* store-method ZIP (no compression library needed) */
function zipStore(files){
 var enc=new TextEncoder(),chunks=[],central=[],offset=0;
 function u16(v){return[v&255,(v>>8)&255];}function u32(v){return[v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255];}
 files.forEach(function(f){
  var name=enc.encode(f.name),data=f.data,crc=crc32(data);
  var head=new Uint8Array([].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0)));
  chunks.push(head,name,data);
  central.push(new Uint8Array([].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset))),name);
  offset+=head.length+name.length+data.length;
 });
 var cdSize=central.reduce(function(a,c){return a+c.length;},0);
 var end=new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cdSize),u32(offset),u16(0)));
 var all=chunks.concat(central,[end]),total=all.reduce(function(a,c){return a+c.length;},0),out=new Uint8Array(total),pos=0;
 all.forEach(function(c){out.set(c,pos);pos+=c.length;});
 return out;
}
/* binary-search highest quality whose encoded size <= target.
   encodeAt(q) -> Promise<{size,...}>; returns {best,smallest} */
function findQuality(encodeAt,target){
 var lo=0.05,hi=0.95,best=null,smallest=null,tries=0;
 function step(){
  if(tries>=8||hi-lo<0.02)return Promise.resolve({best:best,smallest:smallest});
  var q=tries===0?0.85:(lo+hi)/2;tries++;
  return encodeAt(q).then(function(r){
   r.quality=q;
   if(!smallest||r.size<smallest.size)smallest=r;
   if(r.size<=target){if(!best||q>best.quality)best=r;lo=q;}else hi=q;
   return step();
  });
 }
 return step();
}
var PRESETS=[
 ["Instagram Post",1080,1080],["Instagram Story",1080,1920],["Facebook Post",1200,630],
 ["Facebook Cover",1640,924],["YouTube Thumbnail",1280,720],["YouTube Channel Art",2560,1440],
 ["Website Thumbnail",800,450],["Blog Featured Image",1200,675]];
var api={formatBytes:formatBytes,extFor:extFor,baseName:baseName,pctSaved:pctSaved,aspectOther:aspectOther,
 computeDraw:computeDraw,crc32:crc32,zipStore:zipStore,findQuality:findQuality,PRESETS:PRESETS};
if(typeof module!=="undefined"&&module.exports){module.exports=api;return;}
if(typeof document==="undefined")return;

/* ---------- browser code ---------- */
function $(id){return document.getElementById(id);}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function downloadBlob(blob,name){var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);}
function loadImage(file){
 return new Promise(function(res,rej){
  var url=URL.createObjectURL(file),img=new Image();
  img.onload=function(){res({img:img,url:url,w:img.naturalWidth,h:img.naturalHeight});};
  img.onerror=function(){URL.revokeObjectURL(url);rej(new Error("could not decode (corrupted or unsupported format)"));};
  img.src=url;
 });
}
function encodeCanvas(canvas,mime,quality,bg){
 return new Promise(function(res,rej){
  canvas.toBlob(function(blob){
   if(!blob)return rej(new Error("encoding failed in this browser"));
   if(blob.type!==mime)return rej(new Error("this browser cannot encode "+mime.replace("image/","").toUpperCase()+" — try JPG or PNG"));
   res(blob);
  },mime,quality);
 });
}
function drawToCanvas(img,plan,bg,fillBg){
 var c=document.createElement("canvas");c.width=plan.cw;c.height=plan.ch;
 var ctx=c.getContext("2d");
 if(fillBg){ctx.fillStyle=bg||"#ffffff";ctx.fillRect(0,0,plan.cw,plan.ch);}
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
 ctx.drawImage(img,plan.dx,plan.dy,plan.dw,plan.dh);
 return c;
}

/* generic queue manager per tool */
function makeTool(prefix,processOne,onDone){
 var drop=$(prefix+"Drop"),input=$(prefix+"Input"),list=$(prefix+"List"),msg=$(prefix+"Msg"),
     prog=$(prefix+"Prog"),go=$(prefix+"Go"),zipBtn=$(prefix+"Zip"),clearBtn=$(prefix+"Clear");
 if(!drop)return null;
 var items=[];
 function say(t,err){if(msg){msg.textContent=t;msg.className=err?"err":"msg";}}
 function render(){
  list.innerHTML=items.map(function(it,i){
   var r=it.result;
   return '<div class="file-item"><img src="'+(r?r.url:it.url)+'" alt="Preview of '+esc(it.file.name)+'">'+
   '<div class="file-meta"><strong>'+esc(it.file.name)+'</strong>'+
   '<p>Original: '+it.w+"×"+it.h+" · "+formatBytes(it.file.size)+"</p>"+
   (it.error?'<p class="err">'+esc(it.error)+"</p>":"")+
   (r?'<p>Output: '+r.w+"×"+r.h+" · "+formatBytes(r.blob.size)+' <span class="save">('+pctSaved(it.file.size,r.blob.size)+'% smaller)</span></p>'+(r.note?'<p>'+esc(r.note)+"</p>":""):"")+
   '</div><div class="row">'+
   (r?'<button class="btn" data-dl="'+i+'">Download</button>':"")+
   '<button class="btn ghost" data-rm="'+i+'">Remove</button></div></div>';
  }).join("");
  list.querySelectorAll("[data-rm]").forEach(function(b){b.onclick=function(){var it=items.splice(+b.dataset.rm,1)[0];URL.revokeObjectURL(it.url);if(it.result)URL.revokeObjectURL(it.result.url);render();};});
  list.querySelectorAll("[data-dl]").forEach(function(b){b.onclick=function(){var it=items[+b.dataset.dl];downloadBlob(it.result.blob,it.result.name);};});
  if(zipBtn)zipBtn.disabled=!items.some(function(it){return it.result;});
 }
 function addFiles(files){
  var added=0,errors=[];
  Array.prototype.forEach.call(files,function(f){
   if(!/^image\/(jpeg|png|webp)$/.test(f.type)&&!/\.(jpe?g|png|webp)$/i.test(f.name)){errors.push(f.name+": unsupported type (JPG, PNG or WebP only)");return;}
   if(f.size>30*1024*1024){errors.push(f.name+": over 30 MB — too large to process safely in the browser");return;}
   added++;
   loadImage(f).then(function(d){items.push({file:f,img:d.img,url:d.url,w:d.w,h:d.h});render();})
    .catch(function(e){errors.push(f.name+": "+e.message);say(errors.join(" · "),true);});
  });
  if(errors.length)say(errors.join(" · "),true);
  else if(added)say(added+" image(s) added — adjust settings, then process.");
 }
 drop.addEventListener("click",function(){input.click();});
 drop.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();input.click();}});
 ["dragover","dragenter"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.add("over");});});
 ["dragleave","drop"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.remove("over");});});
 drop.addEventListener("drop",function(e){addFiles(e.dataTransfer.files);});
 input.addEventListener("change",function(){addFiles(input.files);input.value="";});
 if(clearBtn)clearBtn.onclick=function(){items.forEach(function(it){URL.revokeObjectURL(it.url);if(it.result)URL.revokeObjectURL(it.result.url);});items=[];render();say("Cleared.");if(onDone)onDone(items);};
 if(go)go.onclick=function(){
  if(!items.length){say("Add at least one image first.",true);return;}
  go.disabled=true;var done=0;
  if(prog){prog.hidden=false;prog.max=items.length;prog.value=0;}
  (function next(i){
   if(i>=items.length){go.disabled=false;if(prog)prog.hidden=true;render();say("Done — "+done+" of "+items.length+" image(s) processed.");if(onDone)onDone(items);return;}
   var it=items[i];it.error=null;
   Promise.resolve().then(function(){return processOne(it);}).then(function(r){
    if(it.result)URL.revokeObjectURL(it.result.url);
    r.url=URL.createObjectURL(r.blob);it.result=r;done++;
   }).catch(function(e){it.error=e.message;}).then(function(){
    if(prog)prog.value=i+1;render();next(i+1);
   });
  })(0);
 };
 if(zipBtn)zipBtn.onclick=function(){
  var ready=items.filter(function(it){return it.result;});
  if(!ready.length){say("Process images first, then download the ZIP.",true);return;}
  say("Building ZIP…");
  Promise.all(ready.map(function(it){return it.result.blob.arrayBuffer().then(function(buf){return{name:it.result.name,data:new Uint8Array(buf)};});}))
   .then(function(files){downloadBlob(new Blob([zipStore(files)],{type:"application/zip"}),"image-utility-hub-images.zip");say("ZIP downloaded ("+files.length+" images).");})
   .catch(function(e){say("ZIP failed: "+e.message,true);});
 };
 render();
 return{items:function(){return items;},say:say,render:render};
}

/* ---------- Tool 1: Compressor ---------- */
(function(){
 if(!$("cpDrop"))return;
 var quality=$("cpQuality"),qVal=$("cpQualityVal"),targetSel=$("cpTarget"),custom=$("cpCustomKb"),fmt=$("cpFormat"),bg=$("cpBg");
 quality.addEventListener("input",function(){qVal.textContent=quality.value+"%";});
 document.querySelectorAll("[data-target]").forEach(function(chip){
  chip.onclick=function(){
   document.querySelectorAll("[data-target]").forEach(function(c){c.classList.remove("on");});
   chip.classList.add("on");targetSel.value=chip.dataset.target;
   custom.disabled=chip.dataset.target!=="custom";
  };
 });
 targetSel.addEventListener("change",function(){custom.disabled=targetSel.value!=="custom";});
 $("cpReset").onclick=function(){quality.value=80;qVal.textContent="80%";targetSel.value="none";custom.value=100;custom.disabled=true;fmt.value="image/jpeg";};
 function targetBytes(){
  if(targetSel.value==="none")return 0;
  var kb=targetSel.value==="custom"?parseFloat(custom.value):parseFloat(targetSel.value);
  return kb>0?Math.round(kb*1024):0;
 }
 function process(it){
  var mime=fmt.value==="same"?(it.file.type||"image/jpeg"):fmt.value;
  var target=targetBytes();
  function encodeAt(scale,q){
   var w=Math.max(1,Math.round(it.w*scale)),h=Math.max(1,Math.round(it.h*scale));
   var canvas=drawToCanvas(it.img,{cw:w,ch:h,dx:0,dy:0,dw:w,dh:h},bg.value,mime==="image/jpeg");
   return encodeCanvas(canvas,mime,q).then(function(blob){return{blob:blob,size:blob.size,w:w,h:h};});
  }
  function finish(r,note){
   return{blob:r.blob,w:r.w,h:r.h,note:note,name:baseName(it.file.name)+"-compressed."+extFor(mime)};
  }
  if(!target){
   return encodeAt(1,quality.value/100).then(function(r){
    return finish(r,mime==="image/png"?"PNG is lossless — quality slider does not apply; size changes only if dimensions shrink.":"Quality "+quality.value+"%.");
   });
  }
  if(mime==="image/png"){
   var scale=1;
   function tryPng(){
    return encodeAt(scale,1).then(function(r){
     if(r.size<=target||scale<0.15)return finish(r,r.size<=target?"Reached "+formatBytes(target)+" target by resizing to "+r.w+"×"+r.h+" (PNG is lossless).":"Could not reach "+formatBytes(target)+" without destroying the image — actual size "+formatBytes(r.size)+". Try JPG/WebP for a smaller file.");
     scale*=0.8;return tryPng();
    });
   }
   return tryPng();
  }
  var sc=1,attempts=0;
  function tryScale(){
   attempts++;
   return findQuality(function(q){return encodeAt(sc,q);},target).then(function(res){
    if(res.best)return finish(res.best,"Target "+formatBytes(target)+" reached at quality "+Math.round(res.best.quality*100)+"%"+(sc<1?", resized to "+res.best.w+"×"+res.best.h:"")+". Actual size "+formatBytes(res.best.size)+".");
    if(attempts<7&&sc>0.2){sc*=0.85;return tryScale();}
    var s=res.smallest;
    return finish(s,"Could not reach "+formatBytes(target)+" without excessive quality loss — smallest sensible result is "+formatBytes(s.size)+". Try a larger target or WebP format.");
   });
  }
  return tryScale();
 }
 makeTool("cp",process,function(items){
  var box=$("cpCompare"),first=items.filter(function(it){return it.result;})[0];
  if(!first){box.innerHTML="";return;}
  box.innerHTML='<h3>Before / after — '+esc(first.file.name)+'</h3><div class="compare">'+
   '<img src="'+first.url+'" alt="Original image before compression">'+
   '<div class="after" id="cpAfter" style="clip-path:inset(0 0 0 50%)"><img src="'+first.result.url+'" alt="Compressed image after compression"></div>'+
   '<span class="tag" style="left:8px">Before '+formatBytes(first.file.size)+'</span>'+
   '<span class="tag" style="right:8px">After '+formatBytes(first.result.blob.size)+'</span>'+
   '<input type="range" id="cpSlider" min="0" max="100" value="50" aria-label="Before after comparison slider"></div>';
  $("cpSlider").addEventListener("input",function(){$("cpAfter").style.clipPath="inset(0 0 0 "+this.value+"%)";});
 });
})();

/* ---------- Tool 2: Resizer ---------- */
(function(){
 if(!$("rsDrop"))return;
 var wIn=$("rsWidth"),hIn=$("rsHeight"),lock=$("rsLock"),mode=$("rsMode"),bg=$("rsBg"),fmt=$("rsFormat"),q=$("rsQuality");
 var presetBox=$("rsPresets");
 PRESETS.forEach(function(p){
  var b=document.createElement("button");b.className="chip";b.type="button";
  b.textContent=p[0]+" "+p[1]+"×"+p[2];
  b.onclick=function(){wIn.value=p[1];hIn.value=p[2];
   presetBox.querySelectorAll(".chip").forEach(function(c){c.classList.remove("on");});b.classList.add("on");};
  presetBox.appendChild(b);
 });
 var tool=makeTool("rs",function(it){
  var tw=parseInt(wIn.value,10),th=parseInt(hIn.value,10);
  if(!tw||!th||tw<1||th<1||tw>8000||th>8000)throw new Error("enter width and height between 1 and 8000 px");
  var mime=fmt.value==="same"?(it.file.type||"image/png"):fmt.value;
  var plan=computeDraw(it.w,it.h,tw,th,mode.value);
  var canvas=drawToCanvas(it.img,plan,bg.value,mime==="image/jpeg"||mode.value==="fit");
  return encodeCanvas(canvas,mime,q.value/100).then(function(blob){
   return{blob:blob,w:tw,h:th,name:baseName(it.file.name)+"-"+tw+"x"+th+"."+extFor(mime),
    note:"Mode: "+mode.options[mode.selectedIndex].text+"."};
  });
 });
 function syncAspect(changed){
  if(!lock.checked)return;
  var first=tool.items()[0];if(!first)return;
  if(changed==="w"&&wIn.value)hIn.value=aspectOther(+wIn.value,first.w,first.h,true);
  if(changed==="h"&&hIn.value)wIn.value=aspectOther(+hIn.value,first.w,first.h,false);
 }
 wIn.addEventListener("input",function(){syncAspect("w");});
 hIn.addEventListener("input",function(){syncAspect("h");});
 $("rsReset").onclick=function(){wIn.value=1080;hIn.value=1080;lock.checked=true;mode.value="crop";fmt.value="same";q.value=90;};
})();

/* ---------- Tool 3: Converter ---------- */
(function(){
 if(!$("cvDrop"))return;
 var fmt=$("cvFormat"),q=$("cvQuality"),qVal=$("cvQualityVal"),bg=$("cvBg");
 q.addEventListener("input",function(){qVal.textContent=q.value+"%";});
 document.querySelectorAll("[data-conv]").forEach(function(chip){
  chip.onclick=function(){fmt.value=chip.dataset.conv;
   document.querySelectorAll("[data-conv]").forEach(function(c){c.classList.remove("on");});chip.classList.add("on");};
 });
 $("cvReset").onclick=function(){fmt.value="image/webp";q.value=85;qVal.textContent="85%";};
 makeTool("cv",function(it){
  var mime=fmt.value;
  var canvas=drawToCanvas(it.img,{cw:it.w,ch:it.h,dx:0,dy:0,dw:it.w,dh:it.h},bg.value,mime==="image/jpeg");
  return encodeCanvas(canvas,mime,q.value/100).then(function(blob){
   return{blob:blob,w:it.w,h:it.h,name:baseName(it.file.name)+"."+extFor(mime),
    note:(it.file.type||"image").replace("image/","").toUpperCase()+" → "+extFor(mime).toUpperCase()+
     (mime==="image/jpeg"&&it.file.type==="image/png"?" · transparency filled with chosen background":"")+
     (mime==="image/png"?" · PNG is lossless, quality slider ignored":"")};
  });
 });
})();
})();
