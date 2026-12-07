import compiled from '../../.udi/mixel-index.json' with {type:'json'};
import {openMixelIndex} from '../mixel-index.mjs';
import {createProtectedPilot} from './protected-worker.mjs';
export {OfferBudget} from './protected-worker.mjs';

const mixelIndex=openMixelIndex(compiled);
export default {
  fetch(request,env) {
    return createProtectedPilot(env,{mixelIndex})(request);
  },
};
