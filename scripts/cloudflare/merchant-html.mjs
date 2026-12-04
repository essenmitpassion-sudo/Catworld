import { Parser } from 'htmlparser2';
import { inspectOfferEvidence } from '../offer-evidence.mjs';

const ignored = new Set(['style', 'nav', 'footer', 'noscript', 'script']);

function mixelSpecifications() {
  const elements = [];
  const parts = [];
  return {
    open(name) {
      const parent = elements.at(-1);
      const noScript = name === 'noscript' || parent?.noScript;
      const main = (name === 'main' && noScript) || parent?.main;
      const list = (name === 'dl' && main) || parent?.list;
      const term = name === 'dt' && parent?.list;
      const entry = name === 'dd' && parent?.list ? parent.nextPart : null;
      if (parent?.list) parent.nextPart = null;
      const text = term || entry != null ? [] : parent?.text;
      elements.push({ noScript, main, list, term, entry, text, nextPart: null });
    },
    text(value) {
      elements.at(-1)?.text?.push(value);
    },
    close() {
      const element = elements.pop();
      if (element?.term && element.text.join('').trim() === 'Hersteller-Artikel-Nr.') {
        elements.at(-1).nextPart = parts.length;
        parts.push(null);
      }
      if (element?.entry != null) parts[element.entry] = element.text.join('');
    },
    part() {
      return parts.length === 1 ? parts[0] : null;
    },
  };
}

function extractMerchantEvidence(html, source) {
  const mixel = source.id === 'shop.mixel.ch' ? mixelSpecifications() : null;
  const scripts = [];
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
  return { structuredData: scripts.map(chunks => chunks.join('')), visibleText: visible.join(''), mixelMpn: mixel?.part() };
}

export function inspectMerchantPage(item, page, now = Date.now()) {
  return inspectOfferEvidence(item, page, extractMerchantEvidence, now);
}
