import { Parser } from 'htmlparser2';
import { inspectOfferEvidence } from '../offer-evidence.mjs';

const ignored = new Set(['style', 'nav', 'footer', 'noscript', 'script']);

function mixelSpecifications() {
  const elements = [];
  const parts = [];
  const gtins = [];
  return {
    open(name) {
      const parent = elements.at(-1);
      const noScript = name === 'noscript' || parent?.noScript;
      const main = (name === 'main' && noScript) || parent?.main;
      const list = (name === 'dl' && main) || parent?.list;
      const term = name === 'dt' && parent?.list;
      const entry = name === 'dd' && parent?.list ? parent.nextField : null;
      if (parent?.list) parent.nextField = null;
      const text = term || entry != null ? [] : parent?.text;
      elements.push({ noScript, main, list, term, entry, text, nextField: null });
    },
    text(value) {
      elements.at(-1)?.text?.push(value);
    },
    close() {
      const element = elements.pop();
      if (element?.term) {
        const heading=element.text.join('').trim();
        const values=heading==='Hersteller-Artikel-Nr.'?parts:heading==='EAN / GTIN'?gtins:null;
        if(values)elements.at(-1).nextField={values,index:values.push(null)-1};
      }
      if (element?.entry != null) element.entry.values[element.entry.index]=element.text.join('').trim();
    },
    part() {
      return parts.length === 1 ? parts[0] : null;
    },
    gtins,
  };
}

function extractMerchantEvidence(html, source) {
  const mixel = source.id === 'shop.mixel.ch' ? mixelSpecifications() : null;
  const scripts = [];
  const retailData = [];
  const visible = [];
  let suppressed = 0;
  let script = null;
  const parser = new Parser({
    onopentag(name, attributes) {
      mixel?.open(name);
      if (suppressed === 0 && name === 'script' && attributes.type === 'application/ld+json' && scripts.length < 30) {
        script = [];
        scripts.push(script);
      }
      if(suppressed===0&&name==='script'&&source.id==='galaxus.ch'&&attributes.id==='__NEXT_DATA__'
        &&attributes.type==='application/json'&&retailData.length<2){
        script=[];
        retailData.push(script);
      }
      if (ignored.has(name)) suppressed++;
    },
    ontext(text) {
      mixel?.text(text);
      if (script) script.push(text);
      else if (suppressed === 0) visible.push(text);
    },
    onclosetag(name) {
      mixel?.close();
      if (ignored.has(name)) suppressed--;
      if (name === 'script') script = null;
    },
  });
  parser.end(html);
  return { structuredData: scripts.map(chunks => chunks.join('')), visibleText: visible.join(''), mixelMpn: mixel?.part(),
    mixelGtins:mixel?.gtins,retailData:retailData.length===1?retailData[0].join(''):null };
}

export function inspectMerchantPage(item, page, now = Date.now(), scope) {
  return inspectOfferEvidence(item, page, extractMerchantEvidence, now,scope);
}
