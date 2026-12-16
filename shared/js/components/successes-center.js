import {bindCommittedSearch} from "./search-text.js?v=5.9.123";
import {registerAdaptiveState} from '../state/component-state.js?v=5.9.123';
import {createDataTable} from './data-table30.js?v=5.9.123';
import {downloadLocal} from "./local-files.js?v=5.9.123";
import { element } from "../dom.js?v=5.9.123";
import { trapTab } from "../focus.js?v=5.9.123";
import { isolateModal } from "../modal.js?v=5.9.123";
import { checkedSportSuccesses, featuredSportSuccesses, orderedSportSuccesses,
  successImageRoot, successDateText, sportDetailReturnHash } from "../successes-data.js?v=5.9.123";
import { archiveView, readArchiveState, saveArchiveState, archiveCSV, archiveExport } from "../archive-data.js?v=5.9.123";

/** Közös sportsiker- és archívummotor. A platform csak a CSS-osztályokat, a mobil szűrőt és a lapozó nézetét határozza meg. */
export function createSuccesses(config, { archive = false } = {}, platform="desktop") {
  if(!["desktop","mobile"].includes(platform))throw Error("Ismeretlen sportsiker-nézet.");
  const mobile=platform==="mobile";
  const data = checkedSportSuccesses(config);
  const items = archive ? orderedSportSuccesses(config) : featuredSportSuccesses(config);
  const ui = data.archiveUi;
  let destroyed=false;
  const live=node=>!destroyed&&(section.contains(node)||overlay.contains(node))&&node.isConnected&&!node.disabled&&!node.closest('[hidden],[inert],dialog:not([open]),details:not([open])');
  let archiveState = archive ? readArchiveState() : null;
  let visibleIds = [];
  const baseRoute = archive ? "#/oldal/sports-results" : config.routes.home;
  const name = element("h3", { className: `${platform}-successes-detail-name`,
    attributes: { id: `${platform}-successes-detail-title` } });
  const sport = element("span", { className: `${platform}-successes-detail-sport` });
  const result = element("strong", { className: `${platform}-successes-detail-result` });
  const competition = element("p", { className: `${platform}-successes-detail-event` });
  const date = element("time", { className: `${platform}-successes-detail-date` });
  const summary = element("p", { className: `${platform}-successes-detail-summary` });
  const description = element("div", { className: `${platform}-successes-detail-body` });
  const photo = element("img", { className: `${platform}-successes-detail-image`, attributes: {
    width: 960, height: 640, decoding: "async", alt: ""
  } });
  const photoFallbackSport = element("strong", { className: `${platform}-successes-fallback-sport` });
  const photoFallback = element("div", { className: `${platform}-successes-detail-fallback` },
        photoFallbackSport);
  photoFallback.hidden = true;
  photo.addEventListener("error", () => { if(!live(photo)||overlay.hidden)return;photo.hidden = true; photoFallback.hidden = false; });
  const link = element("a", { className: `${platform}-successes-detail-link`, text: data.linkLabel });
  const previousDetail = element("button", { className:`${platform}-archive-detail-button`, text:ui.previousDetail,
    attributes:{ type:"button", "aria-label":ui.previousDetail } });
  const nextDetail = element("button", { className:`${platform}-archive-detail-button`, text:ui.nextDetail,
    attributes:{ type:"button", "aria-label":ui.nextDetail } });
  const detailNavigation = element("div", { className:`${platform}-archive-detail-nav` }, previousDetail, nextDetail);
  const closeButton = element("button", { className: `${platform}-successes-close`, text: "×",
    attributes: { type: "button", "aria-label": data.closeLabel } });
  const dialog = element("section", { className: `${platform}-successes-dialog`, attributes: {
    id: `${platform}-successes-dialog`, role: "dialog", "aria-modal": "true",
    "aria-labelledby": `${platform}-successes-detail-title`
  } },
    element("div", { className: `${platform}-successes-dialog-head` },
      element("span", { className: `${platform}-successes-detail-eyebrow`, text: data.eyebrow }), closeButton),
    element("div", { className: mobile ? "mobile-successes-detail-scroll" : "desktop-successes-dialog-layout" },
      element("div", { className: `${platform}-successes-detail-visual` }, photo, photoFallback),
      element("div", { className: `${platform}-successes-detail-copy` },
        sport, name, result, competition, date, summary, description,
        ...(archive ? [detailNavigation] : [link]))));
  const backdrop = element("button", { className: `${platform}-successes-backdrop`, attributes: {
    type: "button", "aria-label": data.closeLabel, tabindex: "-1", "aria-hidden": "true"
  } });
  const overlay = element("div", { className: archive ? `${platform}-successes-overlay is-archive` : `${platform}-successes-overlay` }, backdrop, dialog);
  overlay.hidden = true;

  let activeIndex = -1;

  let origin = null;
  let releaseIsolation = () => {};
  const makeCard = (item, index) => {
    const image = item.image ? element("img", { className: `${platform}-successes-card-image`, attributes: {
      src: `${successImageRoot}${item.image}`, alt: `${item.sport} – sportpillanat`,
      loading: "lazy", decoding: "async", width: mobile ? 480 : 960, height: mobile ? 360 : 640
    } }) : null;
    const fallback = element("div", { className: `${platform}-successes-card-fallback` },
            element("strong", { className: `${platform}-successes-fallback-sport`, text: item.sport }));
    fallback.hidden = Boolean(image);
    image?.addEventListener("error", () => { image.hidden = true; fallback.hidden = false; });
    const featuredBadge = element("span", { className:`${platform}-archive-featured`, text:ui.featuredLabel });
    featuredBadge.hidden = true;
    const card = element("button", { className: `${platform}-successes-card`, attributes: {
      type: "button", "aria-label": `${item.verified ? "" : data.verificationLabel + ": "}${data.openLabel}: ${item.name}, ${item.result}, ${item.sport}`,
      "aria-haspopup": "dialog", "aria-controls": `${platform}-successes-dialog`, "aria-expanded": "false"
    } },
      element("div", { className: `${platform}-successes-card-image-wrap` },
        ...(image ? [image] : []), fallback,
        ...(!item.verified ? [element("span", { className:`${platform}-successes-card-sample`, text:data.verificationLabel })] : []),
        element("span", { className: `${platform}-successes-card-sport`, text: item.sport }),
        ...(archive ? [featuredBadge] : [])),
      element("div", { className: `${platform}-successes-card-copy` },
        element("strong", { className: `${platform}-successes-card-name`, text: item.name }),
        element("span", { className: `${platform}-successes-card-result`, text: item.result }),
        ...(archive ? [element("time", { className:`${platform}-archive-card-date`, text:successDateText(item.date),
          attributes:{ datetime:item.date } })] : [])));
    card.addEventListener("click", () => {if(live(card)&&grid.contains(card))activeIndex === index ? close() : open(index);});
    return card;
  };
  const indices = new Map(items.map((item,index) => [item.id,index]));
  const cardsById = new Map();
  const cards = archive ? [] : items.map(makeCard);
  const cardAt = index => archive ? cardsById.get(items[index]?.id) : cards[index];
  const grid = element("div", { className: `${platform}-successes-grid`,
    attributes:archive ? { tabindex:"-1" } : {} }, ...(archive ? [] : cards));
  let toolbar = null;
  let paginator = null;
  let searchInput, sportSelect, yearSelect, yearField, orderSelect, sizeSelect, countLabel;
  if (archive) {
    const options = archiveView(config,archiveState).options;
    searchInput = element("input", { className:`${platform}-archive-search form-control`, attributes:{
      type:"search", "aria-label":ui.searchLabel, placeholder:ui.searchPlaceholder, maxlength:120
    } });
    searchInput.value = archiveState.query;
    function selector(className,label,values) {
      return element("label", { className }, element("span", { text:label }),
        element("select", {className:"form-control"}, ...values.map(([value,title]) =>
          element("option", { text:title, attributes:{ value } }))));
    }
    const sportField = selector(`${platform}-archive-field`,ui.sportLabel,
      [["",ui.allSports],...options.sports.map((sport) => [sport,sport])]);
    sportSelect = sportField.children[1];
    yearField = selector(`${platform}-archive-field`,ui.yearLabel,
      [["",ui.allYears],...options.years.map((year) => [year,year])]);
    yearSelect = yearField.children[1];
    yearField.hidden = options.years.length < 2;
    const orderField = selector(`${platform}-archive-field`,ui.sortLabel,
      [["newest",ui.newest],["oldest",ui.oldest]]);
    orderSelect = orderField.children[1];
    const sizeField = selector(`${platform}-archive-field`,"Egyszerre látható találatok",[6,12,24,48].map(n=>[String(n),String(n)]));
    sizeSelect=sizeField.children[1];
    const clear = element("button", { className:`${platform}-archive-clear`, text:ui.clearLabel,
      attributes:{ type:"button" } });
    countLabel = element("p", { className:`${platform}-archive-count`, attributes:{ "aria-live":"polite" } });
    const fields=element("div", { className:`${platform}-archive-fields`,attributes:mobile?{id:"mobile-archive-fields"}:{} },sportField,yearField,orderField,sizeField);
    const toggle=mobile?element("button", { className:"mobile-archive-toggle",text:ui.filtersToggle,attributes:{type:"button","aria-expanded":"false","aria-controls":"mobile-archive-fields"}}):null;
    if(mobile){fields.hidden=true;toggle.addEventListener("click",()=>{if(!live(toggle))return;fields.hidden=!fields.hidden;toggle.setAttribute("aria-expanded",String(!fields.hidden));});}
    toolbar = element("div", { className:`${platform}-archive-toolbar` },
      element("label", { className:`${platform}-archive-search-label` },
        element("span", { text:ui.searchLabel }),searchInput),
      toggle,fields,element("div", { className:`${platform}-archive-status` },countLabel,clear));
    const csv=element('button',{className:'adaptive-control',text:'Szűrt lista – CSV',attributes:{type:'button'}}),json=element('button',{className:'adaptive-control',text:'Szűrt lista – JSON',attributes:{type:'button'}});csv.addEventListener('click',()=>live(csv)&&toolbar.contains(csv)&&overlay.hidden&&downloadLocal('csanadi-sportsikerek.csv',archiveCSV(archiveView(config,archiveState)),'text/csv;charset=utf-8'));json.addEventListener('click',()=>live(json)&&toolbar.contains(json)&&overlay.hidden&&downloadLocal('csanadi-sportsikerek.json',JSON.stringify({scope:'helyi nyilvántartás, státusszal',items:archiveExport(archiveView(config,archiveState))},null,2)));toolbar.append(element('div',{className:'utility-actions'},csv,json));
    paginator = element("nav", { className:`${platform}-archive-pagination`, attributes:{ "aria-label":ui.pageLabel } });
    const update = (control,patch) => {
      if(!live(control)||!toolbar.contains(control)||!overlay.hidden)return;
      archiveState = saveArchiveState({ ...archiveState,...patch,page:1 });
      renderArchive();
    };
    bindCommittedSearch(searchInput,value=>update(searchInput,{query:value}));
    sizeSelect.addEventListener("change",()=>update(sizeSelect, {size:Number(sizeSelect.value)}));
    sportSelect.addEventListener("change", () => update(sportSelect, { sport:sportSelect.value }));
    yearSelect.addEventListener("change", () => update(yearSelect, { year:yearSelect.value }));
    orderSelect.addEventListener("change", () => update(orderSelect, { order:orderSelect.value }));
    clear.addEventListener("click", () => update(clear, { query:"",sport:"",year:"",order:"newest" }));
  }
  const section = element("section", { className: archive ? `${platform}-successes-section is-archive` : `${platform}-successes-section`, attributes: {
    "aria-label": archive ? data.archiveTitle : data.ariaLabel
  } }, element("div", { className: `${platform}-successes-inner` },
    element("div", { className: `${platform}-successes-heading` },
      element("span", { className: `${platform}-successes-eyebrow`, text: archive ? ui.eyebrow : data.eyebrow }),
      element(archive ? "h1" : "h2", { className: archive ? `${platform}-page-title` : "",
        text: archive ? data.archiveTitle : data.title,
        attributes: archive ? { tabindex:"-1" } : {} }),
      element("p", { text: archive ? data.archiveIntro : data.intro })),
    ...(archive ? [toolbar] : []),grid,...(archive ? [paginator] : [])));

  let tableExplorer=null;
  if(archive){const tableDetails=element("details",{className:"data-table30-wrapper"},element("summary",{text:"Szűrt eredmények – összehasonlítható adattábla"}));section.append(tableDetails);const ensureTable=()=>{if(tableExplorer)return tableExplorer;tableExplorer=createDataTable({title:"Sporteredmények",rows:archiveExport(archiveView(config,archiveState)),columns:[{key:"id",label:"Azonosító",type:"text"},{key:"date",label:"Dátum",type:"date"},{key:"name",label:"Név",type:"text"},{key:"sport",label:"Sportág",type:"text"},{key:"result",label:"Eredmény",type:"text"},{key:"competition",label:"Verseny",type:"text"},{key:"verified",label:"Ellenőrzött",type:"boolean"}],onOpen:(row,trigger)=>{const index=indices.get(row.id)??-1;if(index>=0&&tableDetails.open&&overlay.hidden&&live(trigger)&&tableDetails.contains(trigger)){visibleIds=archiveView(config,archiveState).items.map(x=>x.id);open(index);origin=trigger;}}});tableDetails.append(tableExplorer.root);return tableExplorer;};tableDetails.addEventListener("toggle",()=>{if(!destroyed&&tableDetails.isConnected&&tableDetails.open)ensureTable();});registerAdaptiveState(tableDetails,"sport-results-table",{snapshot:()=>({open:tableDetails.open,table:tableExplorer?.snapshot()}),restore:saved=>{if(destroyed||!saved)return;tableDetails.open=!!saved.open;if(saved.table||saved.open){const widget=ensureTable();if(saved.table)widget.restore(saved.table);}}});}
  function renderArchive() {
    if (!archive||destroyed) return;
    const view = archiveView(config,archiveState);
    archiveState = saveArchiveState(view.state);
    visibleIds = view.items.map((item) => item.id);
    cardsById.clear();
    for(const item of view.visible)cardsById.set(item.id,makeCard(item,indices.get(item.id)));
    tableExplorer?.setRows(archiveExport(view));
    searchInput.value = archiveState.query;
    sportSelect.value = archiveState.sport;
    yearSelect.value = archiveState.year;
    orderSelect.value = archiveState.order;
    sizeSelect.value = String(archiveState.size);
    countLabel.textContent = `${view.total} ${ui.resultsLabel}`;
    for (const item of view.visible) {
      const badge = cardsById.get(item.id).querySelector?.(`.${platform}-archive-featured`) ||
        cardsById.get(item.id).children[0].children.at(-1);
      if (badge?.className === `${platform}-archive-featured`) badge.hidden = !view.featured.has(item.id);
    }
    grid.replaceChildren(...(view.visible.length ? view.visible.map((item) => cardsById.get(item.id)) : [
      element("div", { className:`${platform}-archive-empty` },
        element("p", { text:ui.noResults }),
        element("button", { text:ui.clearLabel,
          attributes:{ type:"button", "aria-label":ui.emptyClearLabel } }))
    ]));
    if (!view.visible.length) {const empty=grid.children[0].children[1];empty.addEventListener("click", () => {
      if(!live(empty)||!grid.contains(empty))return;
      archiveState = saveArchiveState({ query:"",sport:"",year:"",order:"newest",page:1 });
      renderArchive();
      searchInput.focus({preventScroll:true});
    });}
    const pages = [];
    
    let last = 0;
    for (const page of (mobile?[]:[...new Set([1,view.state.page-1,view.state.page,view.state.page+1,view.pageCount])].filter(p=>p>=1&&p<=view.pageCount).sort((a,b)=>a-b))) {
      if (page > last + 1) pages.push(element("span", { className:`${platform}-archive-ellipsis`, text:"…" }));
      const button = element("button", { className:`${platform}-archive-page`, text:String(page),
        attributes:{ type:"button", "aria-label":`${page}. ${ui.pageLabel}`,
          "aria-current":page === view.state.page ? "page" : undefined } });
      button.addEventListener("click", () => {if(live(button)&&paginator.contains(button))changePage(page);});
      pages.push(button); last = page;
    }
    const prev = element("button", { className:`${platform}-archive-page`, text:"‹",
      attributes:{ type:"button", "aria-label":ui.previousPage } });
    const next = element("button", { className:`${platform}-archive-page`, text:"›",
      attributes:{ type:"button", "aria-label":ui.nextPage } });
    prev.disabled = view.state.page <= 1;
    next.disabled = view.state.page >= view.pageCount;
    prev.addEventListener("click", () => {if(live(prev)&&paginator.contains(prev))changePage(archiveState.page-1);});
    next.addEventListener("click", () => {if(live(next)&&paginator.contains(next))changePage(archiveState.page+1);});
    const pageNodes=[prev,...(mobile?[element("span",{className:"mobile-archive-current",text:`${view.state.page} / ${view.pageCount}`,attributes:{"aria-current":"page"}})]:pages),next];
    const pageList=element("ul",{className:"pagination theme-secondary flex-wrap mb-0",attributes:{"data-csanadi-component":"publicPagination"}},...pageNodes.map(node=>{node.classList.add("page-link");return element("li",{className:"page-item"+(node.disabled?" disabled":"")+(node.getAttribute("aria-current")==="page"?" active":"")},node);}));
    paginator.replaceChildren(pageList,
      element("span", { className:`${platform}-archive-range`, text:view.total
        ? `${view.start+1}–${view.start+view.visible.length} / ${view.total}` : `0 / 0` }));
    const jump=element("input",{className:"form-control",attributes:{type:"number",min:1,max:view.pageCount,value:view.state.page,"aria-label":"Ugrás a találatok oldalára"}});
    const jumpButton=element("button",{className:`${platform}-archive-page`,text:"Ugrás",attributes:{type:"button"}});
    const go=control=>{if(!live(control)||!paginator.contains(control)||!live(jump)||!paginator.contains(jump)||!overlay.hidden)return;const p=Number(jump.value);if(Number.isInteger(p)&&p>=1&&p<=view.pageCount)changePage(p);};
    jumpButton.addEventListener("click",()=>go(jumpButton));jump.addEventListener("keydown",e=>{if(e.key==="Enter")go(jump);});
    if(view.pageCount>5)paginator.append(jump,jumpButton);
    if(view.state.page===1&&view.state.size<48&&view.total>view.state.size){const more=element("button",{className:"adaptive-control",text:"További találatok megjelenítése",attributes:{type:"button"}});more.addEventListener("click",()=>{if(!live(more)||!paginator.contains(more)||!overlay.hidden)return;const prior=new Set(view.visible.map(item=>item.id));archiveState=saveArchiveState({...archiveState,size:view.state.size*2});renderArchive();const firstNew=archiveView(config,archiveState).visible.find(item=>!prior.has(item.id));const target=firstNew&&cardsById.get(firstNew.id);if(target){target.focus({preventScroll:true});target.scrollIntoView({block:"nearest",behavior:"instant"});}else grid.focus({preventScroll:true});});paginator.append(more);}
    paginator.hidden = view.total <= view.state.size;
  }
  function changePage(page) {
    if(destroyed||!section.isConnected||!overlay.hidden||!Number.isSafeInteger(page)||page<1||page>archiveView(config,archiveState).pageCount)return;
    archiveState = saveArchiveState({ ...archiveState,page });
    renderArchive();
    section.scrollIntoView?.({ block:"start", behavior:"instant" });
    grid.focus({ preventScroll:true });
  }
  if (archive) renderArchive();

  function close(restoreFocus = true, restoreRoute = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    releaseIsolation();
    releaseIsolation = () => {};
    if (activeIndex >= 0) cardAt(activeIndex)?.setAttribute("aria-expanded", "false");
    activeIndex = -1;

    if (restoreFocus) {
      if (origin?.isConnected === false && archive) grid.focus({ preventScroll:true });
      else if (origin?.isConnected !== false && origin) origin.focus({ preventScroll:true });
      else if(archive)grid.focus({preventScroll:true});
    }
    origin = null;
    const target=restoreRoute?sportDetailReturnHash(location.hash,baseRoute):null;
    if(target)location.hash=target;
  }
  function open(index, fromNavigation = false) {
    const item = items[index];
    if (destroyed||!item) return;
    const wasHidden = overlay.hidden;
    if (wasHidden) {
      origin = cardAt(index);

    } else if (!fromNavigation) origin = cardAt(index);
    if (activeIndex >= 0) cardAt(activeIndex)?.setAttribute("aria-expanded","false");
    name.textContent = item.name;
    sport.textContent = item.sport;
    result.textContent = item.result;
    competition.textContent = item.competition;
    date.dateTime = item.date;
    date.textContent = successDateText(item.date);
    summary.textContent = item.summary;
    photo.hidden = !item.image;
    photoFallback.hidden = Boolean(item.image);
    photoFallbackSport.textContent = item.sport;
    if (item.image) photo.setAttribute("src", `${successImageRoot}${item.image}`);else photo.removeAttribute("src");
    photo.setAttribute("alt", `${item.sport} – sportpillanat`);
    description.replaceChildren(...(!item.verified ? [element("p", { className:"successes-verification-warning", text:data.verificationNotice })] : []), ...item.details.map((text) => element("p", { text })));
    if (!archive) link.setAttribute("href", item.href);
    activeIndex = index;
    cardAt(index)?.setAttribute("aria-expanded", "true");
    if (archive) {
      const position = visibleIds.indexOf(item.id);
      previousDetail.disabled = position <= 0;
      nextDetail.disabled = position < 0 || position >= visibleIds.length-1;
    }
    overlay.hidden = false;
    if (wasHidden) releaseIsolation = isolateModal(overlay);
    closeButton.focus({ preventScroll: true });
  }
  function moveDetail(step) {
    if(destroyed||overlay.hidden||!overlay.isConnected)return;
    const position = visibleIds.indexOf(items[activeIndex]?.id);
    const nextId = visibleIds[position+step];
    const nextIndex = indices.get(nextId) ?? -1;
    if (position >= 0 && nextIndex >= 0) open(nextIndex,true);
  }
  previousDetail.addEventListener("click", () => {if(live(previousDetail))moveDetail(-1);});
  nextDetail.addEventListener("click", () => {if(live(nextDetail))moveDetail(1);});
  backdrop.addEventListener("click", () => {if(live(backdrop))close();});
  closeButton.addEventListener("click", () => {if(live(closeButton))close();});
  dialog.addEventListener("keydown", (event) => {
    if(destroyed||overlay.hidden)return;
    if (event.key === "Escape") { event.preventDefault(); close(); }
    else trapTab(event, archive ? [closeButton,previousDetail,nextDetail] : [closeButton,link]);
  });
  link.addEventListener("click", (event) => {
    if(!live(link)||overlay.hidden||!dialog.contains(link)){event.preventDefault();return;}
    const href = link.getAttribute("href");
    if (href?.startsWith("#/")) { event.preventDefault(); location.hash = href; }
    close(false);
  });
  return { section, overlay,
    openById: (id) => {
      const index = indices.get(id) ?? -1;
      if (destroyed||index < 0) return false;
      open(index); return true;
    },
    destroy: () => {if(destroyed)return;destroyed=true;close(false, false);} };
}
