import { criteriaFor } from './criteria.mjs';
import { search } from './deals.mjs';

const ramName = '(?:ram|arbeitsspeicher)';
const componentPattern = new RegExp(`\\b(${ramName}|ssd)\\b`, 'i');
const ramCapacities = ['16 GB', '32 GB', '64 GB', '128 GB'];
const ssdCapacities = ['1 TB', '2 TB', '4 TB'];
const capacity = String.raw`(?:[1-9]\d?\s*[x×]\s*)?[1-9]\d*(?:[.,]\d+)?\s*(?:gb|gib|tb|tib)\b`;
const capacityAmount = new RegExp(String.raw`\b${capacity}`, 'i');
const ramKit = /\b[1-9]\d?\s*[x×]\s*[1-9]\d{0,3}\b/i;
const otherComponent = String.raw`\b(?:ssd|hdd|nvme|festplatte|storage|vram|gpu|grafikspeicher|grafikkarte|graphics\s+card)\b`;
const otherSizeAfterName = new RegExp(String.raw`${otherComponent}\s*(?:(?:mit|with|of|von)\s+)?${capacity}`, 'gi');
const otherSizeBeforeName = new RegExp(String.raw`\b${capacity}\s+(?:(?:extern\w*|portable)\s+)?${otherComponent}`, 'gi');
const ssdAmount = /\b\d+(?:[.,]\d+)?\s*tb\b|\bssd\s*(?:(?:mit|von|à|a|with)\s*)?\d+\s*gb\b|\b\d+\s*gb\s*ssd\b/i;

function componentWithMissingCapacity(query) {
  const component = componentPattern.exec(query);
  if (!component || /\b(kapazität egal|grösse egal|größe egal|any capacity|capacity does not matter)\b/i.test(query)) return null;
  // A complete PC's installed components are not a request for a loose component.
  if (/\b(pc|computer|rechner)\b.*\b(mit|inklusive|inkl\.|with|including)\b/i.test(query.slice(0, component.index))) return null;
  if (component[1].toLowerCase() === 'ssd') return ssdAmount.test(query) ? null : component;
  // Ignore capacities explicitly assigned to storage or graphics components.
  const ramText = query.replace(otherSizeBeforeName, ' ').replace(otherSizeAfterName, ' ');
  if (capacityAmount.test(ramText) || ramKit.test(ramText) || search(query).some(product => product.category === 'ram')) return null;
  return component;
}

export function intentFor(input) {
  const query = input.query.trim();
  const criteria = criteriaFor(input);
  const intent = { query, criteria, question: null, suggestions: [] };
  const component = componentWithMissingCapacity(query);
  if (!component) return intent;
  const ram = component[1].toLowerCase() !== 'ssd';
  intent.question = {
    key: ram ? 'ram-capacity' : 'ssd-capacity',
    title: ram ? 'Wie viel Arbeitsspeicher soll es sein?' : 'Wie viel SSD-Speicher brauchst du?',
    reason: 'Die Kapazität entscheidet, welche Angebote vergleichbar sind. Du kannst sie auch offenlassen.',
    options: [...(ram ? ramCapacities : ssdCapacities)],
  };
  return intent;
}

export function addCapacity(query, capacity) {
  const component = componentWithMissingCapacity(query);
  if (!component || !(component[1].toLowerCase() === 'ssd' ? ssdCapacities : ramCapacities).includes(capacity)) return null;
  const result = query.replace(componentPattern, '$1 ' + capacity);
  return result.length <= 300 ? result : null;
}
