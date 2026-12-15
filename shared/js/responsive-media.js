import {dataSaving, adaptiveBreakpoints} from './layout-controller.js?v=5.9.113';
let registry=new Map();
// A mobil kompakt képek variánsai két további alkönyvtárban találhatók.
const validPath=s=>typeof s==='string'&&/^\.\/shared\/assets\/media\/(?:web\/[A-Za-z0-9_-]+\/(?:[A-Za-z0-9_-]+\/){0,2}|gallery\/covers\/(?:[A-Za-z0-9_-]+\/)?)[A-Za-z0-9_-]+\.webp$/.test(s);
export function configureResponsiveMedia(input){
 const next=new Map();
 for(const [src,r] of Object.entries(input||{})){
  if(!validPath(src)||!r||!Number.isSafeInteger(r.width)||!Number.isSafeInteger(r.height)||r.width<=0||r.height<=0||!Array.isArray(r.variants)||!r.variants.every((v,i)=>v&&validPath(v.src)&&Number.isSafeInteger(v.width)&&v.width>0&&v.width<=r.width&&(!i||v.width>r.variants[i-1].width))||r.variants.at(-1)?.src!==src||r.variants.at(-1)?.width!==r.width)continue;
  next.set(src,{width:r.width,height:r.height,variants:r.variants.map(v=>({src:v.src,width:v.width}))});
 }
 registry=next;
}
export function responsiveMediaAttributes(src,sizes=`(width < ${adaptiveBreakpoints()[1]}px) 95vw, 480px`){const r=registry.get(src);if(!r)return null;const allowed=dataSaving()?r.variants.filter(v=>v.width<=840):r.variants;const variants=allowed.length?allowed:r.variants;return {src:variants.find(v=>v.width>=480)?.src||variants[0].src,srcset:variants.map(v=>`${v.src} ${v.width}w`).join(', '),sizes,width:r.width,height:r.height,decoding:'async'};}
export function assignHeroImage(img,root,file,mobile=false,slots=1){
 const original=root+file;const attrs=responsiveMediaAttributes(original,slots>1?`${100/slots}vw`:'100vw');
 img.onerror=null;
 if(attrs){for(const key of ['width','height','decoding','sizes','srcset','src'])img.setAttribute(key,attrs[key]);}
 else{for(const key of ['srcset','sizes','width','height'])img.removeAttribute(key);img.src=original;}
 img.onerror=()=>{if(img.getAttribute('srcset')){img.onerror=null;img.removeAttribute('srcset');img.removeAttribute('sizes');img.src=original;}};
}
