import {element as el} from '../dom.js?v=5.9.104';
import {visibleMenu} from '../data/hub-router.js?v=5.9.104';
export function mountNotFound(root,config){
 const main=root.querySelector('main');if(!main)return;
 const title=el('h1',{text:'Az oldal nem található',attributes:{tabindex:'-1'}});
 const search=el('button',{className:'adaptive-control',text:'Keresés a honlapon',attributes:{type:'button'}});
 search.addEventListener('click',()=>{if(main.contains(search)&&root.contains(main))root.querySelector('.desktop-search-toggle,.mobile-search-toggle')?.click();});
 const groups=visibleMenu(config).items;
 const links=groups.map(g=>el('section',{},el('h2',{text:g.label||g.title}),el('ul',{},...g.children.map(p=>el('li',{},el('a',{text:p.label,attributes:{href:p.href||'#/oldal/'+p.id}}))))));
 main.replaceChildren(el('article',{className:'route-not-found'},el('p',{className:'route-not-found-code',text:'404'}),title,el('p',{text:'A megadott útvonal nem létezik, vagy már megváltozott. A kezdőlap, a kereső és a témakörök továbbra is elérhetők.'}),el('div',{className:'utility-actions'},el('a',{className:'adaptive-control',text:'Vissza a kezdőlapra',attributes:{href:config.routes.home}}),search),el('div',{className:'route-not-found-grid'},...links)));
 title.focus({preventScroll:true});
}
