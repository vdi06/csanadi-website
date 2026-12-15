import {element as el} from '../dom.js?v=5.9.104';
import {resolveHub,routeId} from '../data/hub-router.js?v=5.9.104';
export function mountHubNavigation(root,config,route){
 if(!route.startsWith('page:')||!config.structure3)return ()=>{};
 const main=root.querySelector('main'),s=config.structure3,id=route.slice(5),resolved=resolveHub(s,id);if(!main||!resolved)return ()=>{};
 const hub=s.primary[resolved.primary];
 if(id==='information-access'){
  const address=config.home.footer.address,a=config.settings3.access;
  const link=el('a',{text:'Útvonaltervezés külső térképen',attributes:{href:'https://www.openstreetmap.org/search?query='+encodeURIComponent(address),target:'_blank',rel:'noopener noreferrer'}});
  const mapHost=el('div',{className:'access-map-host'}),status=el('p',{attributes:{role:'status'},text:'A külső térkép csak külön kérésre töltődik be. Internetkapcsolat szükséges.'});
  const toggle=el('button',{className:'adaptive-control',text:'Térkép betöltése',attributes:{type:'button','aria-expanded':'false'}});
  let frame=null,disposed=false;
  toggle.addEventListener('click',()=>{if(disposed||!root.contains(toggle))return;if(frame){frame.remove();frame=null;toggle.textContent='Térkép betöltése';toggle.setAttribute('aria-expanded','false');status.textContent='Térkép bezárva.';return;}const lat=a.coordinate?.lat,lon=a.coordinate?.lon;if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){status.textContent='A térkép koordinátája nem elérhető.';return;}const u=new URL('https://www.openstreetmap.org/export/embed.html');u.searchParams.set('bbox',[lon-.004,lat-.003,lon+.004,lat+.003].join(','));u.searchParams.set('layer','mapnik');u.searchParams.set('marker',`${lat},${lon}`);frame=el('iframe',{attributes:{title:'Az iskola hozzávetőleges helye az OpenStreetMap térképén',src:u.href,referrerpolicy:'no-referrer',loading:'lazy'}});mapHost.append(frame);toggle.textContent='Térkép bezárása';toggle.setAttribute('aria-expanded','true');status.textContent='Külső térkép megnyitva. Ha nem töltődik be, használd a fenti útvonaltervező hivatkozást.';});
  const sources=el('ul',{},...(a.sources||[]).map(r=>el('li',{},el('a',{text:r.label,attributes:{href:r.url,target:'_blank',rel:'noopener noreferrer'}}))));
  const section=el('section',{className:'hub-access',attributes:{'aria-label':'Cím és megközelítés'}},el('h2',{text:'Az iskola címe'}),el('p',{text:address}),link,el('p',{text:'A jelölő az épület hozzávetőleges helyét mutatja, nem az igazolt bejáratot. Forrásellenőrzés: '+(a.verifiedAt||'nincs')}),toggle,status,mapHost,el('p',{text:'Források'}),sources);main.append(section);return ()=>{disposed=true;frame?.remove();frame=null;section.remove();};
 }
 if(hub.topics.length<2){
  const related=(s.secondary||[]).filter(c=>c.parent===id||c.id===id);
  if(!related.length)return ()=>{};
  const links=related.map(c=>el('a',{className:'hub-topic',text:c.parent===id?c.label:s.primary[c.parent].title,attributes:{href:c.parent===id?c.href:'#/oldal/'+c.parent}}));
  const nav=el('nav',{className:'hub-navigator',attributes:{'aria-label':'Kapcsolódó információk'}},el('div',{className:'hub-topic-list'},...links));main.prepend(nav);return ()=>nav.remove();
 }
 const labels=new Map(config.menu.items.flatMap(g=>g.children.map(p=>[p.id,p.label])));
 const targets=[hub.id,...hub.topics],active=targets.indexOf(s.localPages[id]?.parent || id),index=Math.max(0,active);
 const list=el('div',{className:'hub-topic-list',attributes:{'aria-label':'Témák'}});
 const links=targets.map((topic,i)=>el('a',{className:'hub-topic',text:i===0?'Áttekintés':labels.get(topic),attributes:{href:'#/oldal/'+topic,'aria-current':topic===(s.localPages[id]?.parent || id)?(topic===id?'page':'location'):undefined,'data-topic':topic}}));list.append(...links);
 const control=(name,idx)=>{const a=el('a',{className:'hub-topic-control',text:name,attributes:{href:'#/oldal/'+targets[idx], 'aria-label':name}});return a;};
 const section=el('nav',{className:'hub-navigator',attributes:{'aria-label':'Témaközpont','data-hub':hub.id}},el('h2',{text:hub.title}),el('p',{className:'hub-position',text:index===0?'Áttekintés':`${index} / ${hub.topics.length} téma`}),el('div',{className:'hub-controls'},control('Előző téma',(index+targets.length-1)%targets.length),control('Következő téma',(index+1)%targets.length)),list);
 if(index===0){const overview=el('div',{className:'hub-overview'},...hub.topics.map(t=>el('a',{className:'hub-topic',text:labels.get(t),attributes:{href:'#/oldal/'+t}})));section.append(overview);}
 main.prepend(section);const selected=links[index];if(selected){list.scrollLeft=Math.max(0,selected.offsetLeft-list.offsetLeft-(list.clientWidth-selected.clientWidth)/2);}
 list.addEventListener('keydown',e=>{if(!root.contains(list)||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const current=links.indexOf(document.activeElement);if(current<0)return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?links.length-1:(current+(e.key==='ArrowRight'?1:-1)+links.length)%links.length;links[n].focus();});
 return ()=>section.remove();
}
