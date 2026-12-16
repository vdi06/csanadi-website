// Preserve the current internal route; never copy an external destination.
for(const link of document.querySelectorAll('[data-recovery149]')){const u=new URL(link.href);if(location.hash.startsWith('#/')&&location.hash.length<=2048)u.hash=location.hash;link.href=u.href;}
