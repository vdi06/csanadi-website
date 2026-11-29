/** Pure entry policy; presentation choice is not authentication. */
export const portableFamily=family=>family==='tablet'||family==='mobile';
export const allowedModes=family=>portableFamily(family)?['tablet','mobile']:['desktop','tablet','mobile'];
export const defaultMode=family=>portableFamily(family)?family:'desktop';
export function allowedPreference(family,mode){return mode==='auto'||allowedModes(family).includes(mode);}
export function safeMode(family,mode){return allowedPreference(family,mode)?mode:defaultMode(family);}
export function createGateState(family){return {family,phase:'closed',selected:defaultMode(family)};}
export function gateTransition(s,event){
 if(event.type==='OPEN'&&s.phase==='closed')return {...s,phase:'opening'};
 if(event.type==='OPENED'&&s.phase==='opening')return {...s,phase:portableFamily(s.family)?'choice':'confirmed'};
 if(event.type==='SELECT'&&s.phase==='choice'&&allowedModes(s.family).includes(event.mode))return {...s,selected:event.mode};
 if(event.type==='CONFIRM'&&s.phase==='choice')return {...s,phase:'confirmed'};
 if(event.type==='ENTER'&&s.phase==='confirmed')return {...s,phase:'entered'};
 if(event.type==='DESTROY')return {...s,phase:'destroyed'};
 return s;
}

/** Direct public URLs are valid on startup. A running portable gate is not bypassed by hash/history changes. */
export function gateRoutePolicy({family,active,confirmed,requested,gate='#/'}){
 if(!portableFamily(family)||!active||confirmed||!requested||requested===gate||requested==='#/kapu')return {hash:requested,blocked:false};
 return {hash:gate,blocked:true};
}
