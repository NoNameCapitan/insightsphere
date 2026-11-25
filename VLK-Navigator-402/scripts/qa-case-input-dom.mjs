import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
// Optional DOM QA dependency lives outside the release lockfile.
const { JSDOM } = await import(process.env.VLK_QA_JSDOM || 'jsdom');
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const dom=new JSDOM('<!doctype html><html><body><button id="return">Випадок</button><div id="root"></div></body></html>',{url:'http://localhost',pretendToBeVisual:true});
for (const key of ['window','document','HTMLElement','HTMLInputElement','Element','Node','NodeFilter','Event','MouseEvent','KeyboardEvent','CustomEvent','MutationObserver','getComputedStyle']) globalThis[key]=typeof dom.window[key]==='function' && key==='getComputedStyle'?dom.window[key].bind(dom.window):dom.window[key];
globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const React=await import(`${root}/node_modules/react/index.js`);
const {createRoot}=await import(`${root}/node_modules/react-dom/client.js`);
const {createServer}=await import(`${root}/node_modules/vite/dist/node/index.js`);
const vite=await createServer({appType:'custom',configFile:false,root,resolve:{alias:{'@':root}},server:{middlewareMode:true}});
const {CaseDialog}=await vite.ssrLoadModule('/components/vlk/case-dialog.tsx');
const {emptyCaseDraft}=await vite.ssrLoadModule('/lib/vlk-case.ts');
let setOpen, draft;
function Harness(){const [open,updateOpen]=React.useState(true); const [value,updateDraft]=React.useState(emptyCaseDraft); setOpen=updateOpen;draft=value;return React.createElement(CaseDialog,{open,onOpenChange:updateOpen,draft:value,onChange:updateDraft,returnFocusRef:{current:document.querySelector('#return')}});}
const app=createRoot(document.querySelector('#root'));
const act=React.act;
let assertions=0;
const equal=(a,b,label)=>{assert.deepEqual(a,b,label);assertions++;};
const tick=()=>new Promise(r=>setTimeout(r,30));
await act(async()=>{app.render(React.createElement(Harness));await tick();});
function input(){return document.querySelector('#case-points');}
async function type(value){await act(async()=>{const field=input();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value);field.dispatchEvent(new Event('input',{bubbles:true}));});}
async function paste(text,start,end=start){const field=input();field.focus();field.setSelectionRange(start,end);const event=new Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(event,'clipboardData',{value:{getData:type=>type==='text/plain'?text:''}});await act(async()=>{field.dispatchEvent(event);});return event;}
try {
const native=document.createElement('input');native.value='3\n2';equal(native.value,'32','DOM reproduces single-line native newline stripping');
for(const sep of ['\n','\r\n','\r','\t','\u2028','\u2029']){
 await type(''); const event=await paste(`3${sep}2`,0);equal(event.defaultPrevented,true,JSON.stringify(sep));equal(input().value,'3 2');equal(input().selectionStart,3);equal(input().selectionEnd,3);equal(draft.points,[{article:'3',point:'—'},{article:'2',point:'—'}]);
}
await type('16а, 40в');await paste('3\n2',0,3);equal(input().value,'3 2, 40в');equal(input().selectionStart,3);equal(draft.points.length,3);
await type('39б, 40в');await paste('2\t3 ',5,5);equal(input().value,'39б, 2 3 40в');equal(input().selectionStart,9);equal(draft.points.length,4);
await type('39б');await paste('3\r\n2',0,3);equal(input().value,'3 2');equal(input().selectionStart,3);
await type('39б ');await paste('2\n3',4);equal(input().value,'39б 2 3');equal(input().selectionStart,7);
await type('');await paste('ст.\n39б, п.\t40в',0);equal(input().value,'ст. 39б, п. 40в');equal(draft.points.length,2);
await type('39б');const plain=await paste('40в',0,3);equal(plain.defaultPrevented,false,'plain paste remains native');equal(input().value,'39б');
const long='2\n'.repeat(301);await type('');await paste(long,0);equal(input().value.length,602);equal(input().getAttribute('aria-invalid'),'true');equal(draft.points,[]);equal(input().selectionStart,602);
await type('39б, ст.');equal(input().value,'39б, ст.');equal(input().getAttribute('aria-invalid'),'true');equal(draft.points,[]);assert.match(document.querySelector('#case-entry-errors').textContent,/ст\./);assertions++;
await type('39б, ст. 2');equal(input().getAttribute('aria-invalid'),'false');equal(draft.points.length,2);
// Repeated real dialog close button and parent-driven transitions; draft/typed entry retained.
for(let n=0;n<4;n++){
 await act(async()=>{document.querySelector('[data-case-column="2"]').click();});equal(document.querySelector('[data-case-column="2"]').getAttribute('aria-expanded'),'true');assert.ok(document.querySelector('#case-tdv-hint'));assertions++;
 await act(async()=>{if(n%2===0)document.querySelector('[aria-label="Закрити випадок"]').click();else setOpen(false);await tick();});equal(document.querySelector('#case-tdv-hint'),null);
 await act(async()=>{setOpen(true);await tick();});equal(document.querySelector('#case-tdv-hint'),null);equal(document.querySelector('[data-case-column="2"]').getAttribute('aria-expanded'),'false');equal(input().value,'39б, ст. 2');equal(document.activeElement,input());
}
// A pointer outside the modal closes the dialog and cannot retain its hint on reentry.
await act(async()=>{document.querySelector('[data-case-column="4"]').click();});
await act(async()=>{const event=new MouseEvent('pointerdown',{bubbles:true,button:0});Object.defineProperty(event,'pointerType',{value:'mouse'});document.body.dispatchEvent(event);document.body.click();await tick();});equal(input()===null,true);
await act(async()=>{setOpen(true);await tick();});equal(document.querySelector('#case-tdv-hint'),null);equal(document.querySelector('[data-case-column="4"]').getAttribute('aria-expanded'),'false');
await act(async()=>{document.querySelector('[data-case-column="3"]').click();});
await act(async()=>{document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await tick();});equal(document.querySelector('#case-tdv-hint'),null);equal(document.activeElement,document.querySelector('[data-case-column="3"]'));assert.ok(input());assertions++;
await act(async()=>{document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await tick();});equal(input()===null,true);
console.log(`PASS: ${assertions} actual React/DOM event assertions; native paste sanitization, LF/CRLF/CR/tab/Unicode separators, selection/caret, long input, malformed prefix, close/reopen, parent/outside close, Escape/focus.`);
} finally {await act(async()=>{app.unmount();await tick();});await vite.close();dom.window.close();}
