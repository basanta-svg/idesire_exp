// Local preview server: run start-website.cmd. Not needed on real web hosting.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const root = path.resolve(__dirname, '..');
const url = 'http://127.0.0.1:8765/';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4',
};
const openBrowser = () => { if (!process.argv.includes('--no-open')) exec(`start "" "${url}"`); };

http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (file === root || file.endsWith(path.sep)) file = path.join(file, 'index.html');
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); return res.end(); }
    // no-cache: a normal refresh always shows the latest edit
    const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
    // Byte ranges let the browser loop and seek video
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range && Number(range[1]) < data.length) {
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
      headers['Content-Range'] = `bytes ${start}-${end}/${data.length}`;
      res.writeHead(206, headers);
      return res.end(data.subarray(start, end + 1));
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}).on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.log('The website is already running.');
  openBrowser();
}).listen(8765, '127.0.0.1', () => {
  console.log(`Website running at ${url}\nKeep this window open. Close it to stop.`);
  openBrowser();
});
