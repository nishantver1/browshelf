import { selectors } from './selectors'

// Only one ad-marked class or ID is accepted. The element type, guards and
// declaration are app-owned. Empty slots stop matching if game content arrives.
function safeSlot(value: string) {
  return (
    /^[.#][A-Za-z][A-Za-z0-9_-]{1,62}$/.test(value) &&
    /(^|[-_])(advertisement|adverts?|ads?|adslot|adbanner|adsbygoogle)([-_0-9]|$)/i.test(
      value.slice(1),
    )
  )
}
export function cosmeticScript(
  enabled: boolean,
  extra: readonly string[] = [],
  host = '',
) {
  const slots = extra
    .slice(0, 256)
    .filter(safeSlot)
    .map((value) =>
      ['div', 'aside']
        .map(
          (tag) =>
            tag +
            value +
            ':empty:not([role]):not([tabindex]):not([onclick]):not([contenteditable])',
        )
        .join(','),
    )
  const css =
    [...selectors, ...slots].join(',\n') + ' { display: none !important; }'
  const expected = JSON.stringify(host.toLowerCase().replace(/\.$/, ''))
  return `(function(){
 const id="browshelf-cosmetic-v1";
 const node=document.getElementById(id);
 const expected=${expected};
 if(window.top!==window || !/^https?:$/.test(location.protocol) ||
 (expected && location.hostname.toLowerCase().replace(/\\.$/,"")!==expected))return;
 if(node && (node.tagName!=="STYLE" || node.dataset.browshelf!=="owned"))return;
 if(!${enabled}){if(node)node.remove();return;}
 if(!document.head)return;
 const style=node || document.createElement("style");
 style.id=id;
 style.dataset.browshelf="owned";
 const css=${JSON.stringify(enabled ? css : '')};
 if(node && node.textContent===css)return;
 style.textContent=css;
 if(!node)document.head.appendChild(style);
 })();true;`
}
