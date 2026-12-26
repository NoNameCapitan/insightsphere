
/* Explicit, synchronous localization. Keys are stable; saved gameplay identifiers never change. */
(()=>{'use strict';const catalogs=window.AshLocaleCatalogs||{},supported=['en','uk','ru'];let language='uk';try{const saved=localStorage.getItem('ashfall-language-v1');if(supported.includes(saved))language=saved;}catch{}
function t(key,params={}){const text=catalogs[language]?.[key]??catalogs.en?.[key];if(text===undefined)throw new Error('Missing Scorchline translation: '+key);return text.replace(/\{([A-Za-z_][\w]*)\}/g,(m,k)=>Object.prototype.hasOwnProperty.call(params,k)?String(params[k]):m);}
function apply(root=document){if(document.documentElement)document.documentElement.lang=language;for(const node of root.querySelectorAll('[data-i18n]'))node.textContent=t(node.getAttribute('data-i18n'));for(const attr of ['title','aria-label','content','placeholder'])for(const node of root.querySelectorAll('[data-i18n-'+attr+']'))node.setAttribute(attr,t(node.getAttribute('data-i18n-'+attr)));for(const select of root.querySelectorAll('[data-language-select]')){select.value=language;select.setAttribute('aria-label',t('locale.language'));if(!select.dataset.languageBound){select.dataset.languageBound='1';select.addEventListener('change',()=>setLanguage(select.value));}}}
function setLanguage(next){if(!supported.includes(next)||next===language)return false;const event=new CustomEvent('ashfall-language-change',{cancelable:true,detail:{from:language,to:next}});if(!window.dispatchEvent(event)){apply();return false;}try{localStorage.setItem('ashfall-language-v1',next);}catch{apply();return false;}window.location.reload();return true;}
// Historic saves can contain translated relay or radio labels. Resolve them through any catalog.
const labels=new Map();for(const lang of supported)for(const [key,value]of Object.entries(catalogs[lang]||{}))if(!labels.has(value))labels.set(value,key);
function savedText(value){const key=labels.get(value);return key?t(key):value;}
window.AshI18n={t,apply,setLanguage,savedText,supported,get language(){return language},get numberLocale(){return {en:'en-US',uk:'uk-UA',ru:'ru-RU'}[language]}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>apply());else apply();})();

