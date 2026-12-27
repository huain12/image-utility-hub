(function(){
 var saved=localStorage.getItem("imagehub-theme");if(saved)document.documentElement.dataset.theme=saved;
 var tb=document.getElementById("themeBtn");
 function icon(){if(tb)tb.textContent=document.documentElement.dataset.theme==="dark"?"☀️":"🌙";}
 icon();
 if(tb)tb.onclick=function(){var t=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;localStorage.setItem("imagehub-theme",t);icon();};
 var b=document.getElementById("burger"),m=document.getElementById("menu");
 if(b)b.onclick=function(){m.classList.toggle("open");};
 var io="IntersectionObserver" in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}});},{threshold:.08}):null;
 document.querySelectorAll(".reveal").forEach(function(el){if(io)io.observe(el);else el.classList.add("in");});
 var s=document.getElementById("toolSearch");
 if(s)s.addEventListener("input",function(){var q=s.value.toLowerCase();document.querySelectorAll("#toolGrid .tool-card").forEach(function(c){c.style.display=c.textContent.toLowerCase().includes(q)?"":"none";});});
 function copyText(t,btn){function done(){if(btn){var o=btn.textContent;btn.textContent="Copied ✓";setTimeout(function(){btn.textContent=o;},1500);}}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done).catch(function(){fallback();});else fallback();
  function fallback(){var ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");}catch(e){}ta.remove();done();}}
 document.querySelectorAll("[data-copy]").forEach(function(btn){btn.onclick=function(){copyText(btn.dataset.copy,btn);};});
 document.querySelectorAll("[data-copy-target]").forEach(function(btn){btn.onclick=function(){var el=document.getElementById(btn.dataset.copyTarget);copyText(el.value,btn);};});
 document.querySelectorAll("[data-download]").forEach(function(btn){btn.onclick=function(){var el=document.getElementById(btn.dataset.download);
  var blob=new Blob([el.value],{type:"text/plain"});var a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download=btn.dataset.filename||"image-utility-hub-output.txt";a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},2000);};});
})();
