import { Parser } from 'htmlparser2';
import { inspectOfferEvidence } from '../offer-evidence.mjs';

const ignored = new Set(['style', 'nav', 'footer', 'noscript', 'script']);

function extractMerchantEvidence(html) {
  const scripts = [];
  const visible = [];
  let suppressed = 0;
  let script = null;
  const parser = new Parser({
    onopentag(name, attributes) {
      if (suppressed === 0 && name === 'script' && attributes.type === 'application/ld+json' && scripts.length < 30) {
        script = [];
        scripts.push(script);
      }
      if (ignored.has(name)) suppressed++;
    },
    ontext(text) {
      if (script) script.push(text);
      else if (suppressed === 0) visible.push(text);
    },
    onclosetag(name) {
      if (ignored.has(name)) suppressed--;
      if (name === 'script') script = null;
    },
  });
  parser.end(html);
  return { structuredData: scripts.map(chunks => chunks.join('')), visibleText: visible.join('') };
}

export function inspectMerchantPage(item, page, now = Date.now()) {
  return inspectOfferEvidence(item, page, extractMerchantEvidence, now);
}
