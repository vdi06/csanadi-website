import { getMenuPage } from "../menu-data.js?v=5.9.138";
import { collectionView, articleGuide, pageContext125 } from "../content-expansion.js?v=5.9.138";
import {element} from '../dom.js?v=5.9.138';
export function makePagePoints(cls){const details=point=>element('ul',{className:cls('card-details')},...point.details.map(text=>element('li',{text})));const point=record=>element('li',{className:cls('card-point')},record.href?element('a',{className:cls('card-point-title'),text:record.title,attributes:{href:record.href}}):element('strong',{className:cls('card-point-title'),text:record.title}),details(record));return {details,point};}

/** The single content template; device-specific cards are injected presentation adapters. */
export function renderPageTemplate(config,id,platform,renderCard,{hideHeading=false,hideIntro=false,hideCards=false,extraContent=null}={}){
const page=getMenuPage(config,id);if(!page)throw new Error(`Ismeretlen oldalazonosító: ${id}`);
const cls=part=>`${platform}-page-${part}`;
const cards=hideCards?[]:page.items.map(card=>renderCard(card,config,page));
const guide=hideCards?null:articleGuide(cards,page.items,platform);
return element("article",{className:cls("preview")},
...(hideHeading?[]:[element("h1",{className:cls("title"),text:page.title,attributes:{tabindex:"-1"}})]),
...(hideIntro?[]:[element("p",{className:cls("intro"),text:page.intro})]),
pageContext125(config,id,page,cards,platform),
...(extraContent?[extraContent]:[]),
...(page.collectionId?[collectionView(config,page.collectionId,platform)]:[]),
...(guide?[guide]:[]),
...(hideCards?[]:[element("div",{className:`${cls("cards")} row`},...cards)]));
}

/** Shared image markup; hidden cards never create their gallery images. */
export function renderPageGallery(config,category,cls){
const slides=config.home.desktopHero.slides.filter(slide=>slide.pageId===category);
if(!slides.length)return null;
return element("div",{className:cls("gallery-grid")},...slides.map(slide=>element("figure",{className:cls("gallery-item")},element("img",{attributes:{src:`./shared/assets/media/web/desktop-hero/${slide.file}`,alt:slide.title,loading:"lazy",decoding:"async",width:1672,height:941}}),element("figcaption",{text:slide.title}))));
}
