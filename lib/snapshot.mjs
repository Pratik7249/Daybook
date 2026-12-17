export const MAX_BYTES = 800000;
export function validatePayload(payload){
  if(typeof payload!=='string'||new TextEncoder().encode(payload).length>MAX_BYTES)throw new Error('Snapshot exceeds 800 KB. Export your data before continuing.');
  const data=JSON.parse(payload);
  if(!data||!data.workspaces||!Object.hasOwn(data.workspaces,data.workspace)||!['logs','skills','goals','saved'].every(k=>Array.isArray(data[k])))throw new Error('Invalid Daybook data.');
  return payload;
}
export function nextRevision(expected, actual){if(expected!==actual)throw new Error('Cloud version changed. Export local changes, then load the cloud copy.');return actual+1;}
