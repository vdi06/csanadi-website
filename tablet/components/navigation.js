import {element as el, schoolDisplayNames} from '../../shared/js/dom.js?v=4.0-r14';
/** Native HTML buttons on a semicircular path; shared overlay lifecycle stays in mobile/menu.js. */
export function tabletPanorama(config,data,close,home){
 const name=schoolDisplayNames(config.site.fullName);
 const top=el('div',{className:'tablet-panorama-brand'},close,el('div',{className:'tablet-panorama-name'},el('strong',{text:name.line1}),el('span',{text:name.line2})),home);
 const stage=el('nav',{className:'tablet-panorama-stage',attributes:{'aria-label':data.categoryLabel}},el('span',{className:'tablet-panorama-arc',attributes:{'aria-hidden':'true'}}),el('span',{className:'tablet-panorama-arc tablet-panorama-inner',attributes:{'aria-hidden':'true'}}));
 return {top,stage};
}
