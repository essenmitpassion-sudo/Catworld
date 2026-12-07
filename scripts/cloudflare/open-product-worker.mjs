import compiled from '../../.udi/mixel-index.json' with {type:'json'};
import {openMixelIndex} from '../mixel-index.mjs';
import {createProtectedPilot} from './protected-worker.mjs';
export {OfferBudget} from './protected-worker.mjs';

const mixelIndex=openMixelIndex(compiled);
const officemarkt=compiled.officemarkt?openMixelIndex(compiled.officemarkt):null;
const lookups=officemarkt?[(input,{indexed})=>[
  ...indexed.flatMap(({title})=>officemarkt.find(title).candidates),
  ...officemarkt.find(input.query).candidates,
]]:[];
export default {
  fetch(request,env) {
    return createProtectedPilot(env,{mixelIndex,lookups,comparisonIndex:Boolean(officemarkt)})(request);
  },
};
