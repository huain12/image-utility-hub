/* Adsterra — real approved huain12.github.io units reused.
   Exactly 10 placements per page: 8 banner slots (2 top, 4 middle, 2 bottom)
   + 1 Social Bar + 1 Popunder. Banners isolated iframe, lazy-load, away from controls. */
(function(){
 var keys={"728x90":{key:"6755d3ffc65410494851128eed08e20b",width:728,height:90},
 "300x250":{key:"be7ffe4332e1e87ba5976d1004d75a06",width:300,height:250},
 "468x60":{key:"73de99ec7568f3a08118aeb1ed71efd3",width:468,height:60},
 "320x50":{key:"d90710f9bdbdefa067ce5533aef09953",width:320,height:50}};
 var POPUNDER="https://abscloud.org/1/fd4664c3eddba4a34bbea98b428331d5";
 var SOCIAL="https://bauval.org/14/88e8881042755d8248bdf68f71172ccb";
 function load(el){if(el.dataset.loaded)return;el.dataset.loaded="1";
  var size=el.getAttribute("data-ad-size")||"300x250";
  if(window.innerWidth<760&&(size==="728x90"||size==="468x60"))size="320x50";
  var a=keys[size];if(!a)return;
  var f=document.createElement("iframe");f.width=a.width;f.height=a.height;f.title="Advertisement";
  f.setAttribute("scrolling","no");f.style.cssText="border:0;max-width:100%;display:block;margin:0 auto";
  f.srcdoc="<!DOCTYPE html><html><head><meta charset='utf-8'><style>body{margin:0;text-align:center}</style></head><body>"+
   "<script>atOptions={'key':'"+a.key+"','format':'iframe','height':"+a.height+",'width':"+a.width+",'params':{}};<\/script>"+
   "<script src='https://www.highperformanceformat.com/"+a.key+"/invoke.js'><\/script></body></html>";
  el.appendChild(f);}
 function init(){
  var slots=document.querySelectorAll(".ad-slot[data-ad-slot]");
  if("IntersectionObserver" in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){load(e.target);io.unobserve(e.target);}});},{rootMargin:"300px"});
   slots.forEach(function(el,i){if(i<2)load(el);else io.observe(el);});}
  else slots.forEach(load);
  [POPUNDER,SOCIAL].forEach(function(src){var s=document.createElement("script");s.setAttribute("data-cfasync","false");s.src=src;document.body.appendChild(s);});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
