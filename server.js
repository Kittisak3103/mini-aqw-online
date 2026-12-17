const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8787);
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const INDEX_FILE = path.join(ROOT, 'index.html');
const sessions = new Map();

function ensureDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ version: 1, users: {}, saves: {} }, null, 2));
}
function readDb() { ensureDb(); return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
function writeDb(db) { ensureDb(); const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 2)); fs.renameSync(tmp, DB_FILE); }
function send(res, status, body, type='application/json') { res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); }
function readJson(req) { return new Promise((resolve, reject) => { let raw=''; req.on('data', c => { raw += c; if (raw.length > 2e6) req.destroy(); }); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch(e) { reject(e); } }); req.on('error', reject); }); }
function hashPassword(password, salt=crypto.randomBytes(16).toString('hex')) { return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') }; }
function verifyPassword(password, record) { const actual=crypto.scryptSync(password, record.salt, 64); const expected=Buffer.from(record.hash, 'hex'); return actual.length===expected.length && crypto.timingSafeEqual(actual, expected); }
function safeUser(user) { return { user:user.user, profileComplete:!!user.profileComplete, name:user.name||'', gender:user.gender||'', cls:Number.isInteger(user.cls)?user.cls:null, createdAt:user.createdAt }; }
function tokenFor(user) { const token=crypto.randomBytes(32).toString('hex'); sessions.set(token, { user, expires: Date.now()+7*86400000 }); return token; }
function auth(req) { const h=req.headers.authorization||''; const token=h.startsWith('Bearer ')?h.slice(7):''; const s=sessions.get(token); if(!s || s.expires<Date.now()) return null; return { user:s.user, token }; }
function validateUser(user) { return /^[a-z0-9_-]{3,18}$/.test(user); }
function jsonError(res, status, message) { send(res,status,{ok:false,error:message}); }

async function api(req,res) {
  let body={}; try { if(req.method==='POST') body=await readJson(req); } catch(e) { return jsonError(res,400,'JSON ไม่ถูกต้อง'); }
  const db=readDb();
  if(req.method==='POST' && req.url==='/api/register') {
    const user=String(body.user||'').trim().toLowerCase(), pass=String(body.pass||'');
    if(!validateUser(user)) return jsonError(res,400,'USER ต้องเป็น a-z, 0-9, _ หรือ - ความยาว 3-18 ตัว');
    if(pass.length<8) return jsonError(res,400,'PASS ต้องมีอย่างน้อย 8 ตัวอักษร');
    if(db.users[user]) return jsonError(res,409,'USER นี้มีอยู่แล้ว');
    const hp=hashPassword(pass); db.users[user]={ user, ...hp, profileComplete:false, createdAt:Date.now() }; writeDb(db); return send(res,201,{ok:true,message:'สมัครสมาชิกสำเร็จ',user});
  }
  if(req.method==='POST' && req.url==='/api/login') {
    const user=String(body.user||'').trim().toLowerCase(), pass=String(body.pass||''), record=db.users[user];
    if(!record || !verifyPassword(pass,record)) return jsonError(res,401,'USER หรือ PASS ไม่ถูกต้อง');
    const token=tokenFor(user), save=db.saves[user]||null; return send(res,200,{ok:true,token,user:safeUser(record),player:save?save.player:null});
  }
  const me=auth(req); if(!me) return jsonError(res,401,'กรุณา Login ใหม่');
  if(req.method==='GET' && req.url==='/api/me') return send(res,200,{ok:true,user:safeUser(db.users[me.user]),player:db.saves[me.user]?.player||null});
  if(req.method==='POST' && req.url==='/api/profile') {
    const user=db.users[me.user], name=String(body.name||'').trim(), gender=String(body.gender||''), cls=Number(body.cls);
    if(user.profileComplete) return jsonError(res,409,'โปรไฟล์ถูกล็อกแล้ว');
    if(name.length<2||name.length>12) return jsonError(res,400,'ชื่อตัวละครต้องยาว 2-12 ตัว');
    if(!['male','female','other'].includes(gender) || !Number.isInteger(cls) || cls<0) return jsonError(res,400,'ข้อมูลตัวละครไม่ถูกต้อง');
    Object.assign(user,{name,gender,cls,profileComplete:true}); writeDb(db); return send(res,200,{ok:true,user:safeUser(user)});
  }
  if(req.method==='POST' && req.url==='/api/save') {
    if(!body.player || typeof body.player!=='object') return jsonError(res,400,'ไม่มีข้อมูลผู้เล่น');
    db.saves[me.user]={savedAt:Date.now(),player:body.player}; writeDb(db); return send(res,200,{ok:true,savedAt:db.saves[me.user].savedAt});
  }
  if(req.method==='GET' && req.url==='/api/load') return send(res,200,{ok:true,player:db.saves[me.user]?.player||null,savedAt:db.saves[me.user]?.savedAt||null});
  return jsonError(res,404,'ไม่พบ API');
}

const server=http.createServer((req,res)=>{
  if(req.method==='OPTIONS') return send(res,204,'','text/plain');
  if(req.url.startsWith('/api/')) return api(req,res).catch(e=>{ console.error(e); jsonError(res,500,'Server error'); });
  if(req.method==='GET' && (req.url==='/' || req.url==='/index.html')) { try { return send(res,200,fs.readFileSync(INDEX_FILE,'utf8'),'text/html; charset=utf-8'); } catch(e) { return jsonError(res,500,'ไม่พบ index.html'); } }
  if(req.method==='GET' && req.url==='/health') return send(res,200,{ok:true,service:'mini-aqw-json-backend',time:new Date().toISOString()});
  return jsonError(res,404,'ไม่พบหน้าเว็บ');
});
ensureDb(); server.listen(PORT,'0.0.0.0',()=>console.log(`MINI AQW Backend listening on http://localhost:${PORT}`));
