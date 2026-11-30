import {mount as mountMobile} from '../mobile/app.js?v=4.0-r14';
/** Shared functional content; independent centered tablet shell and panorama menu. */
export function mount(root,config,route,enterGate){
 const destroy=mountMobile(root,config,route,enterGate,'tablet');
 const app=root.querySelector('.mobile-app');if(app)app.classList.add('tablet-app');
 const header=root.querySelector('.mobile-header');if(header)header.classList.add('tablet-header');
 root.querySelectorAll('main section').forEach(section=>{if(typeof section.className==='string'&&section.className)section.classList.add('tablet-content-section');});
 return destroy;
}
