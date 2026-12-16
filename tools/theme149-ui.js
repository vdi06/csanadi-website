// Single independent preference for the offline Studio; never touches public preferences or drafts.
const key149='csanadi.studio.theme.v1';
const controls149=[...document.querySelectorAll('[data-studio-theme149]')];
let theme149='dark';
try{const saved=localStorage.getItem(key149);if(saved==='light'||saved==='dark')theme149=saved;}catch{}
function applyTheme149(mode,persist=false){
 theme149=mode;const light=mode==='light';document.body.classList.toggle('light',light);document.documentElement.dataset.studioTheme=mode;document.documentElement.style.colorScheme=mode;
 for(const button of controls149){button.textContent=light?'Sötét téma':'Világos téma';button.setAttribute('aria-label',light?'Váltás sötét témára':'Váltás világos témára');button.setAttribute('aria-pressed',String(light));}
 if(persist)try{localStorage.setItem(key149,mode);}catch{}
}
controls149.forEach(button=>button.addEventListener('click',()=>applyTheme149(theme149==='light'?'dark':'light',true)));
applyTheme149(theme149);
window.addEventListener('storage',e=>{if(e.key===key149&&(e.newValue==='light'||e.newValue==='dark'))applyTheme149(e.newValue);});
// Only card collections; exclude form layouts, calendars, tables, navigation geometry and fixed panels.
mountCenteredCollections(document.body,['.catalog65-grid','.media97-grid','.doc98-grid','.library96-grid','.launcher101-grid','.review90-cards','.xpCards','.grand114-options','.grand118-metrics','.grand121-atlas-list','.stage92-list','.editor91-fieldcards','.launch64']);
