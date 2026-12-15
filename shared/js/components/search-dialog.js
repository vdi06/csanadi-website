import {ensureDocuments} from "../data/domain-loader.js?v=5.9.113";
import {currentMenuLocation} from './wayfinding.js?v=5.9.113';
import {highlightText} from "./search-text.js?v=5.9.113";
import { element } from "../dom.js?v=5.9.113";
import { trapTab } from "../focus.js?v=5.9.113";
import { isolateModal } from "../modal.js?v=5.9.113";
import { searchSiteResults, prepareSearchIndex, searchIndexReady } from "../search-index.js?v=5.9.113";
import { filterSearchItems, navLink, searchItems } from "../shell.js?v=5.9.113";

/** One shared Spotlight implementation; platform-specific CSS and IDs are selected at mount. */
export function createSearchDialog(platform, config, trigger, beforeOpen = () => {}) {
  const mobile=platform==="mobile";
  const data = config.home.header;
  const closeButton = element("button", { className: (mobile ? "mobile-overlay-close" : "desktop-search-close"),
    text: data.closeSymbol,
    attributes: { type: "button", "aria-label": data.searchCloseLabel } });
  const clearButton = element("button", { className: `${platform}-search-clear`,
    text: data.closeSymbol,
    attributes: { type: "button", "aria-label": data.searchClearLabel } });
  clearButton.hidden = true;
  const searchInput = element("input", { className: `${platform}-search-input`, attributes: {
    id: `${platform}-search-query`, type: "search", placeholder: data.searchPlaceholder,
    "aria-label": data.searchPlaceholder, "aria-controls":`${platform}-search-results-list`,
    autocomplete: "off", maxlength: "120" } });
  const searchCount = element("p", { className: `${platform}-search-count`,
    attributes: { "aria-live": "polite" } });
  const resultsTitle = element("h3", { className: `${platform}-search-results-title`,
    attributes: { id: `${platform}-search-results-heading` } });
  const searchResults = element("div", { className: `${platform}-search-results`,
    attributes: { id: `${platform}-search-results-list`, role: "region", "aria-labelledby": `${platform}-search-results-heading` } });
  const suggestions=element('div',{className:'search-suggestions-279',attributes:{'aria-label':'Keresési javaslatok'}});suggestions.hidden=true;
  const categoryFilters = element("div", { className: `${platform}-search-categories`,
    attributes: { role:"group", "aria-label":"Találatok kategória szerinti szűrése" } });
  categoryFilters.hidden = true;
  const loadMore = element("button", { className:`${platform}-search-more`, text:"További találatok megjelenítése",
    attributes:{type:"button", "aria-label":"További keresési találatok megjelenítése"} });
  loadMore.hidden = true;
  let composing=false;
  let activeCategory = "all";
  let visibleLimit = 12;
  const quickButtons = searchItems(config).map((item) => {
    const button = element("button", { className: `${platform}-search-chip`, text: item.short,
      attributes: { type: "button", "aria-label": item.short } });
    button.addEventListener("click", () => {
      if(destroyed||overlay.hidden||quickArea.hidden||!quickArea.contains(button))return;
      searchInput.value = item.short;
      activeCategory="all"; visibleLimit=12; indexFailed=false;
      render();
      searchInput.focus({ preventScroll:true });
    });
    return button;
  });
  // Supplemental Bootstrap picker; the existing text field and quick buttons remain usable independently.
  const quickOptions=[...new Set(searchItems(config).map(item=>item.short).filter(x=>typeof x==='string'&&x.trim()&&x.length<=120))];
  const comboId=`${platform}-search-quick-combobox`,menuId=`${comboId}-options`;
  const combo=element('button',{className:'form-control combobox-toggle',attributes:{id:comboId,type:'button','data-bs-toggle':'combobox','data-bs-search':'true','data-bs-placeholder':'Válassz keresőkifejezést','aria-haspopup':'listbox','aria-expanded':'false','aria-controls':menuId,'data-csanadi-component':'publicCombobox','data-csanadi-plugin':'combobox'}},element('span',{className:'combobox-value',text:'Válassz keresőkifejezést'}));
  const comboMenu=element('div',{className:'menu search-combo-menu56',attributes:{id:menuId,role:'listbox','aria-label':'Gyors keresőkifejezések'}},element('input',{className:'form-control',attributes:{type:'search','aria-label':'Keresőkifejezések szűrése',placeholder:'Szűrés…'}}),...quickOptions.map(value=>element('button',{className:'menu-item',text:value,attributes:{type:'button',role:'option','aria-selected':'false','data-bs-value':value}})));
  const localBootstrap=document.documentElement?.dataset?.bootstrapSource==='local';
  const chooseQuick=value=>{if(destroyed||overlay.hidden||quickArea.hidden||!quickPicker.open||!quickOptions.includes(value))return;searchInput.value=value;activeCategory='all';visibleLimit=12;indexFailed=false;render();searchInput.focus({preventScroll:true});};
  combo.addEventListener('change.bs.combobox',event=>chooseQuick(event.value));
  const nativePicker=(id,placeholder,values,choose)=>{const select=element('select',{className:'form-control',attributes:{id,'aria-label':placeholder}},element('option',{text:placeholder,attributes:{value:''}}),...values.map(value=>element('option',{text:value,attributes:{value}})));select.addEventListener('change',()=>{const value=select.value;select.value='';choose(value);});return select;};
  const quickPicker=element("details",{className:"search59-disclosure"},element("summary",{text:"Keresőkifejezések kiválasztása"}),element("div",{className:"search-quick-picker56"},element("label",{text:"Gyors keresőkifejezések",attributes:{for:comboId}}),...(localBootstrap?[nativePicker(comboId,'Válassz keresőkifejezést',quickOptions,chooseQuick)]:[combo,comboMenu])));
  const quickArea = element("div", {className:`${platform}-search-quick`},
    element("span",{className:`${platform}-search-quick-title`,text:data.searchQuickTitle}),
    element("div",{className:`${platform}-search-quick-list`},...quickButtons),quickPicker);
  const searchDialog = element("section", { className: `${platform}-search-dialog`, attributes: {
    role: "dialog", "aria-modal": "true", "aria-label": data.searchTitle
  } }, element("div", { className: `${platform}-search-ambient`, attributes: { "aria-hidden": "true" } }),
  element("div", { className: (mobile ? "mobile-overlay-heading" : "desktop-search-heading") },
    element("div", { className: `${platform}-search-title-block` },
      element("div", { className: `${platform}-search-kicker` },
        element("span", { className: `${platform}-search-emblem`, text: data.searchEmblem,
          attributes: { "aria-hidden": "true" } }),
        element("span", { className: `${platform}-search-eyebrow`, text: data.searchEyebrow })),
      element("h2", { text: data.searchTitle }),
      element("p", { className: `${platform}-search-lead`, text: data.searchLead })), closeButton),
  element("div", { className: `${platform}-search-input-group` },
    element("label", { className: `${platform}-search-field-label`, text: data.searchFieldLabel,
      attributes: { for: `${platform}-search-query` } }),
    element("div", { className: `${platform}-search-field` },
      element("span", { className: `${platform}-search-field-symbol`, text: data.searchGlyph,
        attributes: { "aria-hidden": "true" } }), searchInput, clearButton)),
  quickArea,
  element("div", { className: `${platform}-search-result-bar` },
    resultsTitle, searchCount),
  suggestions, categoryFilters, searchResults, loadMore,
  element("div", { className: `${platform}-search-bottom` },
    element("details",{className:"search59-disclosure"},element("summary",{text:"A kereső működése"}),element("p", { text: data.searchScopeHint })),
    element("span", { text: data.searchKeyboardHint })));
  const backdrop = element("div", { className: (mobile ? "mobile-overlay-backdrop" : "desktop-search-backdrop"),
    attributes: { "aria-hidden": "true" } });
  const overlay = element("div", { className: `${platform}-search-overlay`,
    attributes: { id: (mobile ? "mobile-search-view" : "desktop-floating-search") } }, backdrop, searchDialog);
  overlay.hidden = true;

  let releaseIsolation = () => {};

  let indexPending=false,indexFailed=false,documentsPending=false,documentsFailed=false,destroyed=false,suggestionGeneration=0;
  // Async completion always renders the current query, never a captured stale result.
  // If a replaced result or filter had focus, restore the equivalent control or the input.
  function renderAfterLoad(){
    if(destroyed||overlay.hidden||composing)return;
    const active=document.activeElement,wasInside=searchDialog.contains(active);
    const href=active?.getAttribute?.('href'),label=active?.textContent?.trim();
    const isFilter=categoryFilters.contains(active);
    render();
    if(wasInside&&!searchDialog.contains(document.activeElement)){
      const target=href?[...searchResults.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===href):isFilter?[...categoryFilters.querySelectorAll('button')].find(b=>b.textContent.trim()===label):null;
      (target||searchInput).focus({preventScroll:true});
    }
  }
  function render() {
    if(destroyed||overlay.hidden)return;
    searchResults.setAttribute("aria-busy","false");
    const query = String(searchInput.value || "").trim();
    const searching = Boolean(query);
    quickArea.hidden = searching;suggestions.hidden=true;suggestions.replaceChildren();const suggestionTicket=++suggestionGeneration;
    clearButton.hidden = !searchInput.value.length;
    resultsTitle.textContent = searching ? data.searchResultsTitle : data.searchFeaturedTitle;
    if(searching&&!searchIndexReady(config)){
      categoryFilters.hidden=true;loadMore.hidden=true;
      if(indexFailed){
        searchCount.textContent="A keresőindex nem tölthető be.";
        const retry=element("button",{text:"Újrapróbálás",attributes:{type:"button"}});
        retry.addEventListener("click",()=>{if(destroyed||overlay.hidden||!searchResults.contains(retry))return;indexFailed=false;render();searchInput.focus({preventScroll:true});});
        searchResults.replaceChildren(retry);return;
      }
      searchResults.setAttribute("aria-busy","true");
      searchCount.textContent="Keresőindex betöltése…";
      searchResults.replaceChildren(element('div',{className:'search-loading55',attributes:{role:'status'}},element('span',{className:'spinner-border spinner-sm',attributes:{'aria-hidden':'true','data-csanadi-component':'publicSpinner'}}),element('span',{text:'A teljes keresőindex betöltése…'}),element('div',{className:'placeholder-glow',attributes:{'aria-hidden':'true'}},...Array.from({length:3},()=>element('span',{className:'placeholder d-block w-100 mb-2',attributes:{'data-csanadi-component':'publicPlaceholder'}})))));
      if(!indexPending){indexPending=true;prepareSearchIndex(config).then(()=>{indexPending=false;indexFailed=false;renderAfterLoad();},()=>{indexPending=false;indexFailed=true;renderAfterLoad();});}return;
    }
    if(searching&&!config.documentCenter&&!documentsPending&&!documentsFailed){documentsPending=true;ensureDocuments(config).then(()=>{documentsPending=false;documentsFailed=false;renderAfterLoad();},()=>{documentsPending=false;documentsFailed=true;renderAfterLoad();});}
    // Kategóriaváltáskor a szűrők minden találatot, nem csak az első 12-t számolják.
    const overall = searching ? searchSiteResults(config,query) : null;
    if (!overall?.facets.some(item => item.id === activeCategory)) activeCategory = "all";
    const result = searching ? searchSiteResults(config,query,{category:activeCategory}) : null;
    const matches = searching ? result.items : filterSearchItems(config, "");
    const total = searching ? result.total : matches.length;
    searchCount.textContent = searching && activeCategory !== "all"
      ? `${total} ${data.searchResultCountLabel} · összesen ${result.allTotal}`
      : `${total} ${data.searchResultCountLabel}`;
    if(searching&&documentsPending){searchCount.textContent+=' · Dokumentumok betöltése…';searchResults.setAttribute("aria-busy","true");}
    if(searching&&documentsFailed&&!config.documentCenter){suggestions.hidden=false;const retry=element('button',{text:'Dokumentumkeresés újrapróbálása',attributes:{type:'button'}});retry.addEventListener('click',()=>{if(destroyed||overlay.hidden||!suggestions.contains(retry))return;documentsFailed=false;render();searchInput.focus();});suggestions.append(retry);}
    categoryFilters.hidden = !searching || overall.facets.length < 3;
    categoryFilters.replaceChildren(...(searching ? overall.facets.map(facet => {
      const button = element("button", { className:`${platform}-search-category`, text:`${facet.label} (${facet.count})`,
        attributes:{type:"button","aria-pressed":facet.id===activeCategory ? "true":"false"} });
      button.addEventListener("click",()=>{
        if(destroyed||overlay.hidden||categoryFilters.hidden||!categoryFilters.contains(button))return;
        activeCategory=facet.id;
        visibleLimit=12;
        render();
        categoryFilters.querySelectorAll("button")[overall.facets.findIndex(item=>item.id===activeCategory)]?.focus();
      });
      return button;
    }) : []));
    if(searching&&overall.items.length){
      const labels=[...new Set(overall.items.map(x=>x.label))].filter(x=>typeof x==='string'&&x.trim()&&x.length<=120&&x.toLocaleLowerCase('hu')!==query.toLocaleLowerCase('hu')).slice(0,12);
      if(labels.length){
        const choose=value=>{if(destroyed||overlay.hidden||suggestionTicket!==suggestionGeneration||!labels.includes(value))return;searchInput.value=value;activeCategory='all';visibleLimit=12;indexFailed=false;render();searchInput.focus({preventScroll:true});};
        suggestions.hidden=false;suggestions.append(element('strong',{text:'Keresési javaslatok: '}));
        for(const label of labels.slice(0,3)){const b=element('button',{text:label,className:'numbers-detail-button',attributes:{type:'button'}});b.addEventListener('click',()=>choose(label));suggestions.append(b);}
        const id=`${platform}-search-suggestions-${suggestionTicket}`,menuId=id+'-options';
        const picker=element('button',{className:'form-control combobox-toggle',attributes:{id,type:'button','data-bs-toggle':'combobox','data-bs-search':'true','data-bs-search-normalize':'true','data-bs-placeholder':'További javaslatok','aria-haspopup':'listbox','aria-expanded':'false','aria-controls':menuId,'data-csanadi-component':'publicCombobox','data-csanadi-plugin':'combobox'}},element('span',{className:'combobox-value',text:'További javaslatok'}));
        const menu=element('div',{className:'menu search-combo-menu56',attributes:{id:menuId,role:'listbox','aria-label':'Találati javaslatok'}},element('input',{className:'form-control',attributes:{type:'search','aria-label':'Javaslatok szűrése',placeholder:'Szűrés…'}}),...labels.map(value=>element('button',{className:'menu-item',text:value,attributes:{type:'button',role:'option','aria-selected':'false','data-bs-value':value}})));
        picker.addEventListener('change.bs.combobox',event=>choose(event.value));
        if(labels.length>3)suggestions.append(element("details",{className:"search59-disclosure"},element("summary",{text:"További javaslatok"}),element('div',{className:'search-quick-picker56'},element('label',{text:'Találatokból képzett javaslatok',attributes:{for:id}}),...(localBootstrap?[nativePicker(id,'További javaslatok',labels,choose)]:[picker,menu]))));
      }
    }
    const visible = matches.slice(0, visibleLimit);
    searchResults.replaceChildren(...(visible.length ? visible.map((item,index) => {
      const link = navLink(item,`${platform}-search-result`);
      link.addEventListener('click',event=>{if(destroyed||overlay.hidden||!searchResults.contains(link)){event.preventDefault();event.stopPropagation();}});
      link.replaceChildren(
        element("span", { className:`${platform}-search-result-index`, text:String(index+1).padStart(2,"0"), attributes:{"aria-hidden":"true"} }),
        element("span", { className:`${platform}-search-result-copy` },
          element("span", { className:`${platform}-search-result-category`, text:item.category }),
          element("strong", { className:`${platform}-search-result-title`, text:item.label }),
          element("span", { className:`${platform}-search-result-summary`, text:item.summary })),
        element("span", { className:`${platform}-search-result-glyph`,text:data.searchResultGlyph,attributes:{"aria-hidden":"true"} }));
      highlightText(link.querySelector(`.${platform}-search-result-title`),item.label,query);highlightText(link.querySelector(`.${platform}-search-result-summary`),item.summary,query);
      if(searching&&item.preview&&item.preview!==item.summary){const excerpt=element('span',{className:'search-result-excerpt'});highlightText(excerpt,item.preview,query);link.querySelector(`.${platform}-search-result-copy`).append(excerpt);}
      const here=currentMenuLocation(config,item.href||'');if(here)link.querySelector(`.${platform}-search-result-copy`).append(element('span',{className:'search-result-excerpt',text:'Kezdőlap › '+here.group.title+' › '+here.page.title+(here.current.id!==here.page.id?' › '+here.current.title:'')}));
      return link;
    }) : [element("div", {className:`${platform}-search-empty`,attributes:{role:"status"}},
      element("strong",{text:searching ? "Nincs találat ebben a kategóriában" : "Nincs gyorselérhetőség"}),
      element("p",{text:data.searchNoResults}),
      element("button",{className:`${platform}-search-reset`,text:"Összes kategória megjelenítése", attributes:{type:"button"}}))]));
    const reset = searchResults.querySelector(`.${platform}-search-reset`);
    if (reset) {
      reset.hidden = activeCategory === "all";
      reset.addEventListener("click",()=>{if(destroyed||overlay.hidden||!searchResults.contains(reset))return;activeCategory="all";render();searchInput.focus();});
    }
    loadMore.hidden = visible.length >= total || !searching;
    loadMore.textContent = `További találatok (${visible.length} / ${total})`;
  }
  function close(restoreFocus = true) {
    if (overlay.hidden) return;
    suggestionGeneration++;
    composing=false;
    overlay.hidden = true;
    searchResults.setAttribute("aria-busy","false");
    releaseIsolation();
    releaseIsolation = () => {};

    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", data.searchOpenLabel);
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  function open() {
    if (destroyed || !overlay.hidden) return;
    beforeOpen();
    if (destroyed || !overlay.hidden) return;
    indexFailed=false;

    overlay.hidden = false;
    releaseIsolation = isolateModal(overlay);
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-label", data.searchCloseLabel);
    render();
    searchInput.focus({ preventScroll: true });
  }
  function queryChanged(){if(destroyed||overlay.hidden)return;activeCategory="all";visibleLimit=12;indexFailed=false;render();}
  searchInput.addEventListener("compositionstart",()=>{composing=true;});
  searchInput.addEventListener("compositionend",()=>{composing=false;queryChanged();});
  searchInput.addEventListener("input",event=>{if(composing||event.isComposing)return;queryChanged();});
  searchInput.addEventListener("keydown", (event) => {
    if (destroyed||overlay.hidden||composing||event.isComposing||event.key !== "ArrowDown") return;
    const first = Array.from(searchResults.children).find((node) => node.tagName === "A");
    if (first) { event.preventDefault(); first.focus({ preventScroll:true }); }
  });
  // 94: keyboard navigation across visible results; do not capture keys in input fields.
  searchResults.addEventListener('keydown',event=>{
    if(destroyed||overlay.hidden||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.isComposing)return;
    const links=[...searchResults.querySelectorAll('a[href]')],i=links.indexOf(document.activeElement);
    if(i<0||!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?links.length-1:i+(event.key==='ArrowDown'?1:-1);
    if(next<0){searchInput.focus();return;}if(next<links.length)links[next].focus();
  });
  clearButton.addEventListener("click", () => {
    if(destroyed||overlay.hidden||clearButton.hidden)return;searchInput.value = ""; activeCategory="all"; visibleLimit=12; indexFailed=false; render(); searchInput.focus({ preventScroll: true });
  });
  loadMore.addEventListener("click", () => {if(destroyed||overlay.hidden||loadMore.hidden)return;const oldLimit=visibleLimit;visibleLimit+=12;render();
    const firstNew=searchResults.querySelectorAll('a[href]')[oldLimit];
    (firstNew||(!loadMore.hidden?loadMore:searchInput)).focus();});
  const shortcut=event=>{if(!destroyed&&!event.defaultPrevented&&!event.isComposing&&(event.ctrlKey||event.metaKey)&&String(event.key||"").toLowerCase()==="k"&&![...document.querySelectorAll("dialog[open],[role=dialog][aria-modal=true]")].some(node=>node.getClientRects().length&&!node.closest("[hidden]"))){event.preventDefault();open();}};document.addEventListener("keydown",shortcut);
  const toggle=()=>overlay.hidden ? open() : close();
  trigger.addEventListener("click",toggle);
  closeButton.addEventListener("click", () => close());
  backdrop.addEventListener("click", () => close());
  searchDialog.addEventListener("keydown", (event) => {
    if (composing||event.isComposing)return;
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    trapTab(event, [closeButton, searchInput,
      ...(!clearButton.hidden ? [clearButton] : []),
      ...(!quickArea.hidden?[...quickButtons,quickPicker.querySelector("summary"),...(localBootstrap?(quickPicker.open?[quickPicker.querySelector("select")]:[]):(quickPicker.open?[combo,...Array.from(comboMenu.querySelectorAll("input,button"))]:[]))]:[]),
      ...Array.from(suggestions.querySelectorAll("button,input,summary,select")),
      ...Array.from(categoryFilters.querySelectorAll("button")),
      ...Array.from(searchResults.querySelectorAll("a[href],button")),loadMore,searchDialog.querySelector(".search-bottom summary, .desktop-search-bottom summary, .mobile-search-bottom summary")]);
  });
  overlay.addEventListener("click", (event) => {
    const link=event.target.closest?.("a[href]");if(!link)return;
    if(destroyed||overlay.hidden||!searchResults.contains(link)){event.preventDefault();return;}
    const target=link.getAttribute('href');
    if((event.button!==undefined&&event.button!==0)||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    if(target?.startsWith('#/')){event.preventDefault();close(false);location.hash=target;}
    else close();
  });
  overlay.dataset.adaptiveState='search';overlay.adaptiveSnapshot=()=>({query:searchInput.value,category:activeCategory,limit:visibleLimit,quickExpanded:quickPicker.open,technicalExpanded:!!searchDialog.querySelector(`.${platform}-search-bottom details`)?.open,open:!overlay.hidden,start:searchInput.selectionStart,end:searchInput.selectionEnd});overlay.adaptiveRestore=(state)=>{if(destroyed||!state||typeof state.query!=="string"||state.query.length>120||typeof state.category!=="string"||!Number.isSafeInteger(state.limit)||state.limit<1||typeof state.open!=="boolean")return;searchInput.value=state.query;activeCategory=state.category;visibleLimit=Math.min(state.limit,10000);quickPicker.open=state.quickExpanded===true;const technical=searchDialog.querySelector(`.${platform}-search-bottom details`);if(technical)technical.open=state.technicalExpanded===true;if(state.open){open();try{searchInput.setSelectionRange(state.start,state.end);}catch{}}};return { overlay, close, destroy: () => {if(destroyed)return;destroyed=true;document.removeEventListener("keydown",shortcut);trigger.removeEventListener("click",toggle);close(false);} };
}
