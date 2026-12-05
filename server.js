const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'mariage2026';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const RSVP_FILE = path.join(DATA_DIR, 'rsvps.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readBody(req, maxBytes = 1024 * 100) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function readJsonFile(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, '.' + safePath);

  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, {
        'Content-Type': 'text/plain; charset=utf-8'
      });
      res.end(err.code === 'ENOENT' ? 'Not Found' : 'Internal Server Error');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (pathname === '/api/config' && req.method === 'GET') {
    const config = readJsonFile(CONFIG_FILE, {});
    return sendJson(res, 200, config);
  }

  if (pathname === '/api/config' && req.method === 'POST') {
    const key = req.headers['x-admin-key'] || url.searchParams.get('admin');
    if (key !== ADMIN_KEY) {
      return sendJson(res, 403, { ok: false, error: 'Accès réservé à l’administrateur.' });
    }
    try {
      const body = await readBody(req);
      const current = readJsonFile(CONFIG_FILE, {});
      const updated = {
        ...current,
        bride: String(body.bride ?? current.bride ?? '').trim().slice(0, 60),
        groom: String(body.groom ?? current.groom ?? '').trim().slice(0, 60),
        year: String(body.year ?? current.year ?? '2026').trim().slice(0, 10),
        dateISO: String(body.dateISO ?? current.dateISO ?? '').trim().slice(0, 30),
        dateDisplay: String(body.dateDisplay ?? current.dateDisplay ?? '').trim().slice(0, 80),
        timeDisplay: String(body.timeDisplay ?? current.timeDisplay ?? '').trim().slice(0, 60),
        venueName: String(body.venueName ?? current.venueName ?? '').trim().slice(0, 100),
        venueAddress: String(body.venueAddress ?? current.venueAddress ?? '').trim().slice(0, 160),
        mapUrl: (() => {
          const raw = String(body.mapUrl ?? current.mapUrl ?? '').trim().slice(0, 300);
          return /^https?:\/\//i.test(raw) ? raw : '';
        })(),
        message: String(body.message ?? current.message ?? '').trim().slice(0, 500),
        dressCode: String(body.dressCode ?? current.dressCode ?? '').trim().slice(0, 120),
        theme: ['champagne', 'sage', 'midnight', 'raspberry'].includes(body.theme) ? body.theme : (current.theme || 'champagne'),
        fontStyle: ['royale', 'editorial', 'manuscrit', 'parisienne', 'classic'].includes(body.fontStyle) ? body.fontStyle : (current.fontStyle || 'royale'),
        showGroom: body.showGroom !== undefined ? Boolean(body.showGroom) : (current.showGroom !== false),
        showDressCode: body.showDressCode !== undefined ? Boolean(body.showDressCode) : (current.showDressCode !== false),
        showSchedule: body.showSchedule !== undefined ? Boolean(body.showSchedule) : (current.showSchedule !== false),
        schedule: Array.isArray(body.schedule) ? body.schedule.slice(0, 8) : current.schedule
      };
      writeJsonFile(CONFIG_FILE, updated);
      return sendJson(res, 200, { ok: true, config: updated });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/rsvp' && req.method === 'GET') {
    const key = req.headers['x-admin-key'] || url.searchParams.get('admin');
    if (key !== ADMIN_KEY) {
      return sendJson(res, 403, { ok: false, error: 'Accès réservé à l’administrateur.' });
    }
    const rsvps = readJsonFile(RSVP_FILE, []);
    return sendJson(res, 200, rsvps);
  }

  if (pathname === '/api/rsvp' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const name = String(body.name || '').trim().slice(0, 80);
      if (!name) {
        return sendJson(res, 400, { ok: false, error: 'Le nom est requis.' });
      }
      const entry = {
        id: Date.now().toString(36),
        name,
        email: String(body.email || '').trim().slice(0, 120),
        attending: body.attending === 'no' ? 'no' : 'yes',
        guests: Math.min(10, Math.max(1, Number(body.guests) || 1)),
        note: String(body.note || '').trim().slice(0, 300),
        createdAt: new Date().toISOString()
      };
      const rsvps = readJsonFile(RSVP_FILE, []);
      rsvps.push(entry);
      writeJsonFile(RSVP_FILE, rsvps);
      return sendJson(res, 201, { ok: true, entry });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  serveStatic(pathname, res);
});

server.listen(PORT, () => {
  console.log(`✨ Carte de Mariage 2026 disponible sur http://localhost:${PORT}`);
});
