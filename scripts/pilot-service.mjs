import {isAbsolute,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAccountQuota,utcMonthlyEntitlement} from './account-quota.mjs';
import {createAccountSearches} from './account-searches.mjs';
import {createDailyUpdateHandler,createDailyUpdates} from './daily-updates.mjs';
import {createOfferSearch} from './offer-search.mjs';
import {createSearchService} from './search-service.mjs';
import {pageVerifier} from './verification.mjs';
import {pilotSourceDomains} from './sources.mjs';
import {createAuthenticator} from './pilot-auth.mjs';

export function createPilotService({authOrigin,publishableKey,allowedAccounts,dataDirectory,fetchUser=fetch,
  verify=pageVerifier(pilotSourceDomains)}={}) {
  const authenticate=createAuthenticator({authOrigin,publishableKey,allowedAccounts,fetchUser});
  if(typeof dataDirectory!=='string' || !isAbsolute(dataDirectory))throw new Error('Pilot needs an absolute data directory');
  const search=createOfferSearch({verify});
  const databasePath=join(dataDirectory,'udi-pilot.sqlite');
  const quota=createAccountQuota({databasePath});
  let updates,savedSearches;
  try {
    updates=createDailyUpdates({databasePath});
    savedSearches=createAccountSearches(databasePath);
    const server=createSearchService({authenticate,search,quota,resolveEntitlement:()=>utcMonthlyEntitlement(),savedSearches,
      dailyUpdates:createDailyUpdateHandler({store:updates,authenticate})});
    return {
      server,
      async close() {
        await new Promise((resolve,reject)=>server.close(error=>{
          if(error && error.code!=='ERR_SERVER_NOT_RUNNING')reject(error);
          else resolve();
        }));
        updates.close();
        savedSearches.close();
        quota.close();
      },
    };
  } catch(error) {
    updates?.close();
    savedSearches?.close();
    quota.close();
    throw error;
  }
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const pilot=createPilotService({
      authOrigin:process.env.UDI_AUTH_ORIGIN,
      publishableKey:process.env.UDI_AUTH_PUBLISHABLE_KEY,
      allowedAccounts:process.env.UDI_PILOT_ACCOUNTS?.split(',').map(value=>value.trim()),
      dataDirectory:process.env.UDI_PILOT_DATA_DIR,
    });
    pilot.server.once('error',async()=>{
      console.error('UDI-Pilot konnte den lokalen Port nicht öffnen.');
      await pilot.close();
      process.exitCode=1;
    });
    pilot.server.listen(4174,'127.0.0.1',()=>console.log('Geschützter UDI-Pilot auf 127.0.0.1:4174'));
  } catch {
    console.error('UDI-Pilot konnte nicht starten. Prüfe die Betreiberkonfiguration in docs/SERVICE.md.');
    process.exitCode=1;
  }
}
