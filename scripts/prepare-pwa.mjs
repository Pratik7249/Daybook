import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
const out = resolve(process.argv[2] || 'out');
async function walk(dir) {
  const files = [];
  for (const e of await readdir(dir,{withFileTypes:true})) {
    const path = join(dir,e.name);
    if(e.isDirectory()) files.push(...await walk(path)); else if(e.isFile()) files.push(path);
  }
  return files;
}
const fixed=['daybook.js','daybook-pwa.js','manifest.webmanifest','icons/daybook-192.png','icons/daybook-512.png','icons/daybook-maskable.png','icons/daybook-apple.png'];
const chunks=(await walk(join(out,'_next','static'))).map(x=>x.slice(out.length+1).replaceAll('\\','/')).filter(x=>!x.endsWith('.map'));
if(!chunks.some(x=>x.endsWith('.js'))) throw Error('Next static chunks not found');
const paths=['index.html',...fixed,...chunks].sort();
const hash=createHash('sha256');
for(const p of paths){const bytes=await readFile(join(out,p)); hash.update(p).update(bytes);}
const template=await readFile(join(out,'daybook-reminders-sw.js'),'utf8');
if(!template.includes("const BUILD = 'DEV_NOTIFICATION_ONLY';") || !template.includes('const ASSETS = [];'))throw Error('Missing unbuilt PWA worker template');
hash.update(template);
const version=hash.digest('hex').slice(0,16);
const assets=paths.map(p=>p==='index.html'?'/':'/'+p.split('/').map(encodeURIComponent).join('/'));
await writeFile(join(out,'daybook-reminders-sw.js'),template.replace("const BUILD = 'DEV_NOTIFICATION_ONLY';",`const BUILD = '${version}';`).replace('const ASSETS = [];',`const ASSETS = ${JSON.stringify(assets)};`));
console.log(`Daybook PWA ${version}: ${assets.length} public shell files prepared.`);
