
(()=>{const dialog=document.getElementById('creditsDialog');AshI18n.apply(dialog);
for(const link of document.querySelectorAll('a[href="credits.html"]')){
 link.removeAttribute('target');link.href='#creditsDialog';link.addEventListener('click',event=>{event.preventDefault();dialog.showModal();dialog.scrollTop=0});
}})();
