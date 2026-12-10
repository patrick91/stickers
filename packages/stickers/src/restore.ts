// Until the engine draws them, stickers show as the page's own artwork at home. Ones persist
// remembers elsewhere would show there first and then jump, so this hides them before the first paint.
const RESTORING = 'peel-stickers-restoring';

// Plain ES5 in a string, so that no build step can make it depend on anything outside itself.
const HIDE_SAVED = `try{var s=JSON.parse(localStorage.getItem(k)||'{}')||{},r=[];` +
  `for(var i in s){var v=CSS.escape(i);r.push('[data-sticker-id="'+v+'"]>*','peel-sticker[sticker-id="'+v+'"]>*')}` +
  `if(r.length){var e=document.createElement('style');e.id='${RESTORING}';e.textContent=r.join(',')+'{opacity:0}';document.head.appendChild(e)}` +
  `}catch(_){}`;

/**
 * A script to inline in the page's head, so the stickers persist remembers elsewhere appear only
 * where they were left, rather than at home until the engine moves them there.
 */
export function restoreStickersScript(persist: string): string {
  return `(function(k){${HIDE_SAVED}})(${JSON.stringify(persist).replace(/</g, '\\u003c')})`;
}

/** Show the hidden stickers again, where the page puts them, when no engine will draw them. */
export function showRestoringStickers(): void {
  if (typeof document !== 'undefined') document.getElementById(RESTORING)?.remove();
}
