// User-approved working presentation; no legal clearance or technical identity.
// A future approved identity changes this module, never technical/data identities.
export const brand=Object.freeze({
  status:'working',installName:'udi.',storeDescription:'Smart product search',
  labels:Object.freeze({de:Object.freeze({name:'udi.',shortName:'udi.',descriptor:'Produkt- und Angebotssuche'}),en:Object.freeze({name:'udi.',shortName:'udi.',descriptor:'Find what you need.'})}),
  colors:Object.freeze({ink:'#244b3c',paper:'#fffef9',accent:'#daedaa'}),
});
export function brandTemplate(template,language='de') {
  const label=brand.labels[language];
  return template.replace(/\bUDI-Adresse\b/g,'App-Adresse').replace(/\bvon UDI\b/g,'von der App').replace(/\bby UDI\b/g,'by the app')
    .replace(/\bUniversal Deal Intelligence\b/g,label.name)
    .replace(/\bUDI\b\.?/g,label.name).replace(/\budi\./g,label.shortName);
}
