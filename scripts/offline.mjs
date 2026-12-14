import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).slice(5))
  .sort()
const hash = createHash('sha256')
for (const path of files) hash.update(path).update(await readFile('dist/' + path))
const key = hash.digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  `
const base=new URL(self.registration.scope).pathname
const prefix='form-shell:'+base+':'
const current=prefix+'${key}'
const files=${JSON.stringify(files)}
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(current).then(cache=>cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==current)await caches.delete(key)
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(base))return
 const path=event.request.mode==='navigate'?'index.html':url.pathname.slice(base.length)
 if(!files.includes(path))return
 event.respondWith(caches.open(current).then(async cache=>(await cache.match(path))||fetch(event.request)))
})
`,
)
