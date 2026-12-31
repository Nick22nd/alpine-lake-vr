import { defineConfig } from 'vite';
import { createReadStream, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Only expose the local archives to same-origin loopback development requests.
function localModels(server) {
  const folder = fileURLToPath(new URL('../YoimiyaChapter2/', import.meta.url));
  const names = ['宵宫','派蒙','琳妮特','兰那摩','荧-复地重天'];
  server.middlewares.use('/local-models', (req,res) => {
    if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
        || !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host)
        || req.headers['sec-fetch-site'] !== 'same-origin') {
      res.writeHead(403).end();
      return;
    }
    const files = readdirSync(folder,{throwIfNoEntry:false}) ?? [];
    const available = names.map(name => files.find(f => f.includes(name) && f.endsWith('.zip')));
    if (req.url === '/list') {
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify(names.map((name,id)=>({name,id})).filter(item=>available[item.id])));
      return;
    }
    if (req.url === '/audio' && files.includes('starflight-local.m4a')) {
      res.setHeader('Content-Type','audio/mp4');
      res.setHeader('Cache-Control','no-store');
      createReadStream(join(folder,'starflight-local.m4a')).on('error',()=>res.destroy()).pipe(res);
      return;
    }
    const file = /^\/[0-4]$/.test(req.url) && available[Number(req.url.slice(1))];
    if (!file) return res.writeHead(404).end();
    res.setHeader('Content-Type','application/zip');
    res.setHeader('Cache-Control','no-store');
    createReadStream(join(folder,file)).on('error',()=>res.destroy()).pipe(res);
  });
}

export default defineConfig({
  plugins:[{name:'local-pmx', apply:'serve', configureServer:localModels}],
});
