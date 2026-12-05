window.COS_CUR=(function(){var K="cos_cur";
function get(){try{return JSON.parse(localStorage.getItem(K)||"null")}catch(e){return null}}
function set(o){try{localStorage.setItem(K,JSON.stringify(o));return true}catch(e){return false}}
function clear(){try{localStorage.removeItem(K)}catch(e){}}
var M={"product.html":{name:"title",price:"price"},"captions.html":{name:"name",price:"price",feat:"feat"},"storyboard.html":{name:"title",price:"price"},"thumbs.html":{name:"head"},"social.html":{name:"proj"}};
function fill(id,v){var el=document.getElementById(id);if(!el||!v)return;el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
function init(){var p=location.pathname.split("/").pop()||"index.html",m=M[p],c=get();if(!m||!c||!c.name)return;
for(var k in m)fill(m[k],c[k]);
var ar=(document.documentElement.lang||"ar")==="ar"||true;
var b=document.createElement("div");b.id="coscur";b.style.cssText="background:#fff3ea;border-bottom:1px solid #f0cdb8;padding:8px 12px;font:13px 'Noto Sans','Noto Sans Arabic',Arial,sans-serif;display:flex;gap:8px;align-items:center;justify-content:space-between";
var s=document.createElement("span");s.textContent="المنتج الحالي · Current product: ";var n=document.createElement("b");n.textContent=c.name;s.appendChild(n);
var x=document.createElement("a");x.href="index.html";x.textContent="تغيير · change";x.style.cssText="color:#e4572e;font-weight:700;text-decoration:none;white-space:nowrap";
b.append(s,x);var nav=document.getElementById("cosnav");if(nav&&nav.nextSibling)nav.parentNode.insertBefore(b,nav.nextSibling);else document.body.insertBefore(b,document.body.firstChild)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
return {get:get,set:set,clear:clear}})();
