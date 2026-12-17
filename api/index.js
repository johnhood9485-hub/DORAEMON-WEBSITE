import { neon } from '@neondatabase/serverless';
import { put } from '@vercel/blob';
import multer from 'multer';
import crypto from 'node:crypto';

export const config = { api: { bodyParser: false } };
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const defaults = {
  plans: [
    { id: 'free', name: 'Free', price: 'Free', features: ['Scrims manager', 'Tag check', 'Basic moderation'] },
    { id: 'premium', name: 'Premium', price: 'Contact us', features: ['Everything in Free', 'More scrims and tournaments', 'Priority support'] }
  ],
  payment: { upiId: '', payeeName: '', qrUrl: '' },
  links: { support: '', community: '', github: '', invite: '', email: '' },
  discord: { guildId: '', premiumRoleId: '' }
};
let schemaReady;
function databaseUrl() {
  const e = process.env;
  const direct = e.DATABASE_URL || e.DORAEMON_DATABASE_URL || e.DORAEMON_POSTGRES_URL || e.POSTGRES_URL;
  if (direct) return direct;
  const host = e.DORAEMON_PGHOST || e.DORAEMON_POSTGRES_HOST;
  const user = e.DORAEMON_PGUSER || e.DORAEMON_POSTGRES_USER;
  const password = e.DORAEMON_PGPASSWORD || e.DORAEMON_POSTGRES_PASSWORD;
  const name = e.DORAEMON_PGDATABASE || e.DORAEMON_POSTGRES_DATABASE;
  if (host && user && password && name) return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}/${encodeURIComponent(name)}?sslmode=require`;
  return '';
}
const sql = () => {
  const url = databaseUrl();
  if (!url) throw new Error('Database is not configured. Set DATABASE_URL or the DORAEMON_ Neon variables.');
  return neon(url);
};
async function dbReady() {
  if (!schemaReady) schemaReady = (async () => {
    const q = sql();
    await q`CREATE TABLE IF NOT EXISTS doraemon_settings (key text PRIMARY KEY, value jsonb NOT NULL)`;
    await q`CREATE TABLE IF NOT EXISTS doraemon_payments (id text PRIMARY KEY, discord_id text NOT NULL, discord_name text NOT NULL, plan_id text NOT NULL, plan_name text NOT NULL, amount text NOT NULL, utr text NOT NULL, proof_url text NOT NULL, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz)`;
    await q`CREATE INDEX IF NOT EXISTS doraemon_payments_status_idx ON doraemon_payments(status, created_at DESC)`;
    await q`CREATE TABLE IF NOT EXISTS doraemon_bot_status (id integer PRIMARY KEY DEFAULT 1 CHECK (id=1), payload jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`;
    await q`INSERT INTO doraemon_settings(key,value) VALUES ('config', ${JSON.stringify(defaults)}::jsonb) ON CONFLICT (key) DO NOTHING`;
  })().catch(e => { schemaReady = undefined; throw e; });
  return schemaReady;
}
const b64 = v => Buffer.from(v).toString('base64url');
function sign(value) { if (!process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is not configured'); return crypto.createHmac('sha256', process.env.SESSION_SECRET).update(value).digest('base64url'); }
function cookie(req, name) { const raw = req.headers.cookie || ''; const part = raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'=')); return part ? decodeURIComponent(part.slice(name.length+1)) : ''; }
function appendCookie(res, value) { const prior=res.getHeader('Set-Cookie'); res.setHeader('Set-Cookie', prior ? [...(Array.isArray(prior)?prior:[prior]), value] : value); }
function setCookie(res, name, value, maxAge=28800) { appendCookie(res, `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`); }
function clearCookie(res,name) { appendCookie(res, `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); }
function pinHash(pin, salt) { return crypto.scryptSync(String(pin), salt, 64).toString('hex'); }
function verifyPin(pin, record) { try { const [salt,hash]=String(record).split(':'); const actual=Buffer.from(pinHash(pin,salt),'hex'), expected=Buffer.from(hash,'hex'); return actual.length===expected.length && crypto.timingSafeEqual(actual,expected); } catch { return false; } }
function makeSession(data) { const body=b64(JSON.stringify({...data,exp:Date.now()+8*60*60*1000})); return body+'.'+sign(body); }
function readSession(req, name='doraemon_session') { try { const token=cookie(req,name); const [body,sig]=token.split('.'); if(!body||!sig||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(sign(body)))) return null; const d=JSON.parse(Buffer.from(body,'base64url').toString()); return d.exp>Date.now()?d:null; } catch { return null; } }
function json(res,status,data) { res.statusCode=status; res.setHeader('Content-Type','application/json; charset=utf-8'); res.end(JSON.stringify(data)); }
function body(req) { return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>150000)reject(new Error('Request too large'))});req.on('end',()=>{try{resolve(s?JSON.parse(s):{})}catch{reject(new Error('Invalid JSON'))}});req.on('error',reject)}); }
function admin(req,res) { const s=readSession(req,'doraemon_admin'); if(!s?.admin){json(res,401,{error:'Admin PIN login required'});return null;} return s; }
async function sqlSafeAdminPin() { await dbReady(); const rows=await sql()`SELECT value FROM doraemon_settings WHERE key='admin_pin_hash'`; return rows[0]?.value?.hash || null; }
async function getConfig() { await dbReady(); const rows=await sql()`SELECT value FROM doraemon_settings WHERE key='config'`; return rows[0]?.value || structuredClone(defaults); }
async function saveConfig(c) { await sql()`INSERT INTO doraemon_settings(key,value) VALUES ('config', ${JSON.stringify(c)}::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`; }
function safeUrl(v, email=false) { const x=String(v||'').trim(); if(!x)return ''; if(email && x.startsWith('mailto:'))return x; let u; try{u=new URL(x)}catch{return null} return u.protocol==='https:'?x:null; }
function discordRedirect(req) { const proto=(req.headers['x-forwarded-proto']||'https').split(',')[0]; const host=req.headers['x-forwarded-host']||req.headers.host; return `${proto}://${host}/api/auth/callback`; }
async function discordApi(path,token,method='GET',payload) { const r=await fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:`Bot ${token}`,'Content-Type':'application/json'},...(payload?{body:JSON.stringify(payload)}:{})}); const t=await r.text(); if(!r.ok)throw new Error(`Discord API ${r.status}: ${t.slice(0,300)}`); return t?JSON.parse(t):{}; }
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  try {
    const url=new URL(req.url,'https://vercel.local'); const p=(url.searchParams.get('__path') ?? url.pathname.replace(/^\/api\/?/,'')).replace(/\/$/,''); const method=req.method||'GET';
    if (p==='site-config' && method==='GET') { const c=await getConfig(); return json(res,200,{plans:c.plans,payment:c.payment,links:c.links}); }
    if (p==='status' && method==='GET') { await dbReady(); const rows=await sql()`SELECT payload,updated_at FROM doraemon_bot_status WHERE id=1`; if(!rows.length)return json(res,200,{online:false}); const age=(Date.now()-new Date(rows[0].updated_at).getTime())/1000; return json(res,200,{...rows[0].payload,online:age<90,heartbeat_age_seconds:Math.max(0,Math.floor(age))}); }
    if (p==='bot/heartbeat' && method==='POST') { if(!process.env.BOT_HEARTBEAT_SECRET || req.headers['x-bot-secret']!==process.env.BOT_HEARTBEAT_SECRET)return json(res,401,{error:'Invalid bot heartbeat secret'}); const b=await body(req); const payload={guilds:Number(b.guilds||0),members:Number(b.members||0),latency_ms:Number(b.latency_ms||0),uptime_seconds:Number(b.uptime_seconds||0),commands:Number(b.commands||0),shards:Number(b.shards||0)}; await dbReady(); await sql()`INSERT INTO doraemon_bot_status(id,payload,updated_at) VALUES (1,${JSON.stringify(payload)}::jsonb,now()) ON CONFLICT(id) DO UPDATE SET payload=EXCLUDED.payload,updated_at=now()`; return json(res,200,{ok:true}); }
    if (p==='auth/login' && method==='GET') { if(!process.env.DISCORD_CLIENT_ID||!process.env.DISCORD_CLIENT_SECRET)return json(res,503,{error:'Discord OAuth environment variables are missing'}); const state=crypto.randomBytes(24).toString('hex'); setCookie(res,'doraemon_oauth_state',state,600); const u=new URL('https://discord.com/oauth2/authorize'); u.searchParams.set('client_id',process.env.DISCORD_CLIENT_ID);u.searchParams.set('redirect_uri',discordRedirect(req));u.searchParams.set('response_type','code');u.searchParams.set('scope','identify');u.searchParams.set('state',state);res.statusCode=302;res.setHeader('Location',u.toString());return res.end(); }
    if (p==='auth/callback' && method==='GET') { const state=url.searchParams.get('state'); if(!state||state!==cookie(req,'doraemon_oauth_state'))return json(res,400,{error:'OAuth state validation failed'});clearCookie(res,'doraemon_oauth_state');const code=url.searchParams.get('code');if(!code)return json(res,400,{error:'Discord authorization code missing'});const form=new URLSearchParams({client_id:process.env.DISCORD_CLIENT_ID,client_secret:process.env.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code,redirect_uri:discordRedirect(req)});const tr=await fetch('https://discord.com/api/v10/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form});const td=await tr.json();if(!tr.ok)return json(res,400,{error:'Discord token exchange failed'});const ur=await fetch('https://discord.com/api/v10/users/@me',{headers:{Authorization:`Bearer ${td.access_token}`}});const user=await ur.json();if(!ur.ok)return json(res,400,{error:'Could not retrieve Discord profile'});setCookie(res,'doraemon_session',makeSession({discordId:user.id,name:user.global_name||user.username,username:user.username,avatar:user.avatar?`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`:''}),28800);res.statusCode=302;res.setHeader('Location','/');return res.end(); }
    if (p==='auth/logout' && method==='POST') {clearCookie(res,'doraemon_session');return json(res,200,{ok:true});}
    if (p==='me' && method==='GET') {const s=readSession(req);return s?.discordId?json(res,200,{id:s.discordId,name:s.name,username:s.username,avatar:s.avatar}):json(res,401,{error:'Not logged in'});}
    if (p==='admin/login' && method==='POST') {const b=await body(req);const pin=String(b.pin||b.password||'');const saved=await sqlSafeAdminPin();const expected=process.env.ADMIN_PIN||process.env.ADMIN_PASSWORD||'';if(!saved&&!expected)return json(res,503,{error:'Set ADMIN_PIN in Vercel environment variables'});const valid=saved?verifyPin(pin,saved):(Buffer.byteLength(pin)===Buffer.byteLength(expected)&&crypto.timingSafeEqual(Buffer.from(pin),Buffer.from(expected)));if(!valid)return json(res,401,{error:'Incorrect admin PIN'});setCookie(res,'doraemon_admin',makeSession({admin:true,username:process.env.ADMIN_USERNAME||'Owner'}));return json(res,200,{ok:true});}
    if (p==='admin/logout' && method==='POST') {if(!admin(req,res))return;clearCookie(res,'doraemon_admin');return json(res,200,{ok:true});}
    if (p==='admin/me' && method==='GET') {const s=admin(req,res);if(!s)return;return json(res,200,{username:s.username});}
    if (p==='admin/config' && method==='GET') {if(!admin(req,res))return;return json(res,200,await getConfig());}
    if (p==='admin/pin' && method==='POST') {if(!admin(req,res))return;const b=await body(req),pin=String(b.pin||'');if(pin.length<6||pin.length>128)return json(res,400,{error:'New PIN must be at least 6 characters'});const salt=crypto.randomBytes(16).toString('hex');await sql()`INSERT INTO doraemon_settings(key,value) VALUES ('admin_pin_hash',${JSON.stringify({hash:salt+':'+pinHash(pin,salt)})}::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`;return json(res,200,{ok:true});}
    if (p==='admin/plans' && method==='POST') {if(!admin(req,res))return;const b=await body(req);if(!b.name||!b.price||!Array.isArray(b.features))return json(res,400,{error:'Plan name, price and features are required'});const c=await getConfig();const item={id:crypto.randomUUID(),name:String(b.name).slice(0,60),price:String(b.price).slice(0,60),features:b.features.map(x=>String(x).slice(0,160)).slice(0,20)};c.plans.push(item);await saveConfig(c);return json(res,200,item);}
    const planMatch=p.match(/^admin\/plans\/([^/]+)$/);
    if(planMatch&&method==='PUT'){if(!admin(req,res))return;const b=await body(req);const c=await getConfig(),item=c.plans.find(x=>x.id===planMatch[1]);if(!item)return json(res,404,{error:'Plan not found'});if(!b.name||!b.price||!Array.isArray(b.features))return json(res,400,{error:'Plan name, price and features are required'});Object.assign(item,{name:String(b.name).slice(0,60),price:String(b.price).slice(0,60),features:b.features.map(x=>String(x).slice(0,160)).slice(0,20)});await saveConfig(c);return json(res,200,item);}
    if(planMatch&&method==='DELETE'){if(!admin(req,res))return;const c=await getConfig();c.plans=c.plans.filter(x=>x.id!==planMatch[1]);await saveConfig(c);return json(res,200,{ok:true});}
    if(p==='admin/payment'&&method==='POST'){if(!admin(req,res))return;let fields,file;await new Promise((resolve,reject)=>upload.single('qr')(req,res,e=>e?reject(e):resolve()));fields=req.body||{};file=req.file;const c=await getConfig();c.payment.upiId=String(fields.upiId||'').slice(0,100);c.payment.payeeName=String(fields.payeeName||'').slice(0,100);if(file){if(!['image/png','image/jpeg'].includes(file.mimetype))return json(res,400,{error:'QR must be PNG or JPG'});const blob=await put(`doraemon/upi-qr-${Date.now()}.${file.mimetype==='image/png'?'png':'jpg'}`,file.buffer,{access:'public',contentType:file.mimetype,addRandomSuffix:true});c.payment.qrUrl=blob.url;}await saveConfig(c);return json(res,200,c.payment);}
    if(p==='admin/links'&&method==='POST'){if(!admin(req,res))return;const b=await body(req),c=await getConfig();for(const k of ['support','community','github','invite','email']){const v=safeUrl(b[k],k==='email');if(v===null)return json(res,400,{error:`Invalid URL for ${k}; use https://`});c.links[k]=v.slice(0,500);}await saveConfig(c);return json(res,200,c.links);}
    if(p==='admin/discord'&&method==='POST'){if(!admin(req,res))return;const b=await body(req),c=await getConfig();c.discord={guildId:String(b.guildId||'').trim(),premiumRoleId:String(b.premiumRoleId||'').trim()};await saveConfig(c);return json(res,200,{ok:true});}
    if(p==='admin/payments'&&method==='GET'){if(!admin(req,res))return;await dbReady();const rows=await sql()`SELECT id,discord_id,discord_name,plan_id,plan_name,amount,utr,proof_url,status,created_at FROM doraemon_payments ORDER BY created_at DESC LIMIT 100`;return json(res,200,rows);}
    const review=p.match(/^admin\/payments\/([^/]+)\/(approve|reject)$/);
    if(review&&method==='POST'){if(!admin(req,res))return;await dbReady();const rows=await sql()`SELECT * FROM doraemon_payments WHERE id=${review[1]} LIMIT 1`;const pay=rows[0];if(!pay)return json(res,404,{error:'Payment request not found'});if(pay.status!=='pending')return json(res,409,{error:'Payment request already reviewed'});if(review[2]==='approve'){const c=await getConfig();const guild=c.discord.guildId||process.env.DISCORD_GUILD_ID;const role=c.discord.premiumRoleId||process.env.PREMIUM_ROLE_ID;if(!process.env.DISCORD_BOT_TOKEN||!guild||!role)return json(res,503,{error:'Set Discord bot token, guild ID and premium role ID first'});await discordApi(`/guilds/${guild}/members/${pay.discord_id}/roles/${role}`,process.env.DISCORD_BOT_TOKEN,'PUT');}await sql()`UPDATE doraemon_payments SET status=${review[2]==='approve'?'approved':'rejected'},reviewed_at=now() WHERE id=${review[1]}`;return json(res,200,{ok:true,status:review[2]==='approve'?'approved':'rejected'});}
    if(p==='purchase'&&method==='POST'){const s=readSession(req);if(!s?.discordId)return json(res,401,{error:'Login with Discord before purchasing'});let f;await new Promise((resolve,reject)=>upload.single('proof')(req,res,e=>e?reject(e):resolve()));f=req.file;if(!f||!['image/png','image/jpeg','application/pdf'].includes(f.mimetype))return json(res,400,{error:'Upload a PNG, JPG or PDF payment proof'});const planId=String(req.body.planId||'');const c=await getConfig();const plan=c.plans.find(x=>x.id===planId);if(!plan)return json(res,400,{error:'Please select a valid plan'});const utr=String(req.body.utr||'').trim();if(!utr)return json(res,400,{error:'Enter your UTR / transaction reference'});const blob=await put(`doraemon/payment-proof-${Date.now()}`,f.buffer,{access:'public',contentType:f.mimetype,addRandomSuffix:true});await dbReady();const id=crypto.randomUUID();await sql()`INSERT INTO doraemon_payments(id,discord_id,discord_name,plan_id,plan_name,amount,utr,proof_url) VALUES (${id},${s.discordId},${s.name},${plan.id},${plan.name},${plan.price},${utr},${blob.url})`;return json(res,200,{ok:true,id,message:'Payment proof submitted. Admin approval is required.'});}
    if(p==='my-payments'&&method==='GET'){const s=readSession(req);if(!s?.discordId)return json(res,401,{error:'Login required'});await dbReady();const rows=await sql()`SELECT id,plan_name,amount,status,created_at FROM doraemon_payments WHERE discord_id=${s.discordId} ORDER BY created_at DESC LIMIT 30`;return json(res,200,rows);}
    return json(res,404,{error:'API route not found'});
  } catch(e) { console.error('Doraemon API error:',e); return json(res,500,{error:process.env.NODE_ENV==='production'?'Server error. Check Vercel function logs.':e.message}); }
}
