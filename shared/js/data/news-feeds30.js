import {newsVisible,validateNewsLifecycle,budapestDay,isISODate} from './news-lifecycle.js?v=5.9.123';
import {newsDetailHref} from '../news-panel.js?v=5.9.123';
// Use an explicit base URL. A local preview is never a claim of public publication.
export function feedBase(value){
 if(typeof value!=='string'&&!(value instanceof URL))throw Error('Érvénytelen hírcsatorna-alapcím.');
 const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('A hírcsatornához HTTP(S) alapcím kell, lekérdezés és belépési adatok nélkül.');
 if(u.pathname.endsWith('/index.html'))u.pathname=u.pathname.slice(0,-10);
 if(!u.pathname.endsWith('/'))u.pathname+='/';return u;
}
export function xmlText(value){return String(value??'').replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));}
const stamp=day=>day+'T00:00:00Z';
const header='<?xml version="1.0" encoding="UTF-8"?>\n';
export function generateNewsFeeds(config,{base,today=budapestDay(),includeDemo=true}={}){
 if(typeof includeDemo!=='boolean')throw Error('Érvénytelen bemutatóadat-beállítás.');
 const site=feedBase(base);if(!isISODate(today))throw Error('Érvénytelen hírcsatorna-dátum.');
 const source=validateNewsLifecycle(config.publicNews);const title=(config.site?.fullName||'Csanádi Sportiskola')+(includeDemo?' – helyi fejlesztési hírcsatorna':' – hírcsatorna');
 const description=includeDemo?'Helyi próba, mintabejegyzésekkel. Nem hivatalos intézményi közlemény.':'A közzétételre kiválasztott hírek és közlemények.';
 const rows=source.filter(r=>newsVisible(r,today)&&(r.publishFrom??r.date)<=today&&(includeDemo||r.verification==='verified'&&!r.tags.includes('demo'))).map(r=>{
  const date=r.publishFrom??r.date;if(!isISODate(date)||typeof r.title!=='string'||typeof r.summary!=='string')throw Error('Hiányos hírcsatorna-rekord: '+r.id);
  // The recorded calendar date is not a verified publication timestamp.
  return {r,date,href:new URL(newsDetailHref(r),site).href,id:'urn:csanadi:news:'+r.id};
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.r.id.localeCompare(b.r.id));
 const x=xmlText;const updated=stamp(rows[0]?.date??today);
 const rss=header+`<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${x(title)}</title><link>${x(site.href)}</link><description>${x(description)}</description><language>hu</language><atom:link href="${x(new URL('rss.xml',site).href)}" rel="self" type="application/rss+xml"/>${rows.map(({r,date,href,id})=>`<item><title>${x(r.title)}</title><link>${x(href)}</link><guid isPermaLink="false">${x(id)}</guid><pubDate>${new Date(stamp(date)).toUTCString()}</pubDate><description>${x(r.summary)}</description>${r.tags.map(t=>`<category>${x(t)}</category>`).join('')}</item>`).join('')}</channel></rss>\n`;
 const atom=header+`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="hu"><id>${x(site.href+'atom.xml')}</id><title>${x(title)}</title><subtitle>${x(description)}</subtitle><updated>${updated}</updated><author><name>${x(config.site?.fullName||'Csanádi Sportiskola')}</name></author><link rel="self" href="${x(new URL('atom.xml',site).href)}"/><link href="${x(site.href)}"/>${rows.map(({r,date,href,id})=>`<entry><id>${x(id)}</id><title>${x(r.title)}</title><updated>${stamp(date)}</updated><link href="${x(href)}"/><summary type="text">${x(r.summary)}</summary>${r.tags.map(t=>`<category term="${x(t)}"/>`).join('')}</entry>`).join('')}</feed>\n`;
 return {rss,atom,count:rows.length};
}
