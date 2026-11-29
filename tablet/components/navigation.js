import {visibleMenu,visibleMenuLocation} from '../../shared/js/data/hub-router.js?v=3.0';
import {element as el} from '../../shared/js/dom.js?v=3.0';
export function mountTabletNavigation(header,config,route){
 const groups=visibleMenu(config).items,here=visibleMenuLocation(config,location.hash);let selected=here?.group.id||null;
 const host=el('nav',{className:'tablet-navigation',attributes:{'aria-label':'Táblagépes navigáció'}}),categories=el('div',{className:'tablet-category-grid'}),targets=el('div',{className:'tablet-target-panel',attributes:{id:'tablet-targets','aria-live':'polite'}});
 const buttons=[];function draw(){const group=groups.find(g=>g.id===selected);for(const b of buttons)b.setAttribute('aria-expanded',String(b.dataset.group===selected));targets.hidden=!group;targets.replaceChildren();if(!group)return;targets.append(el('h2',{text:group.label}));const links=el('div',{className:'tablet-target-grid'});for(const c of group.children)links.append(el('a',{text:c.label,attributes:{href:c.href||'#/oldal/'+c.id,'aria-current':here?.page.id===c.id?(here.current.id===c.id?'page':'location'):undefined}}));targets.append(links);}
 for(const g of groups){const b=el('button',{text:g.label,attributes:{type:'button','data-group':g.id,'aria-controls':'tablet-targets','aria-expanded':'false'}});b.addEventListener('click',()=>{selected=selected===g.id?null:g.id;draw();});buttons.push(b);categories.append(b);}
 host.append(categories,targets);header.append(host);draw();
}
