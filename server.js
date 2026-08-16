const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 10000);
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'state.json');
const app = express();
app.use(express.json({limit:'12mb'}));
app.use(express.static(path.join(__dirname, 'public')));

const blank = () => ({users:[], chats:{}, messages:{}, settings:{accent:'#7c5cff'}});
let state = blank();
const sessions = new Map();
const clients = new Set();

function ensureDir(){ fs.mkdirSync(path.dirname(DATA_FILE), {recursive:true}); }
function load(){
  try { state = JSON.parse(fs.readFileSync(DATA_FILE,'utf8')); }
  catch { state = blank(); }
  if(!state.users) state.users=[]; if(!state.chats) state.chats={}; if(!state.messages) state.messages={}; if(!state.settings) state.settings={accent:'#7c5cff'};
}
function save(){ ensureDir(); fs.writeFileSync(DATA_FILE, JSON.stringify(state)); }
function publicState(){
  return {...state, users: state.users.map(u => { const {passwordHash, ...safe}=u; return safe; })};
}
function broadcast(){ const payload=JSON.stringify({type:'state', state:publicState()}); for(const ws of clients) if(ws.readyState===1) ws.send(payload); }
function hashPassword(p,salt=crypto.randomBytes(16).toString('hex')){
  const hash=crypto.scryptSync(String(p), salt, 64).toString('hex'); return `${salt}:${hash}`;
}
function verifyPassword(p,stored){
  if(!stored) return false; const [salt,hash]=stored.split(':');
  const got=crypto.scryptSync(String(p), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash,'hex'), Buffer.from(got,'hex'));
}
function cleanUsername(s){ return String(s||'').replace(/^@/,'').trim().toLowerCase().replace(/[^a-z0-9_.]/g,''); }
function userByUsername(un){ return state.users.find(u=>u.username===cleanUsername(un)); }

app.get('/api/state',(req,res)=>res.json(publicState()));
app.post('/api/register',(req,res)=>{
  const {name,username,email,phone,password}=req.body||{};
  const un=cleanUsername(username), em=String(email||'').trim().toLowerCase();
  if(!name||!un||!em||!phone||String(password||'').length<6) return res.status(400).json({error:'Заполни все поля'});
  if(userByUsername(un)) return res.status(409).json({error:'Этот username уже занят'});
  if(state.users.some(u=>u.email===em)) return res.status(409).json({error:'Этот email уже зарегистрирован'});
  const id=crypto.randomUUID();
  state.users.push({id,name:String(name).trim(),username:un,email:em,phone:String(phone).trim(),passwordHash:hashPassword(password),bio:'',avatar:'',banner:'',decor:'',coins:100,gifts:[],created:Date.now()});
  save(); broadcast(); res.json({id, state:publicState()});
});
app.post('/api/login',(req,res)=>{
  const {id,password}=req.body||{}; const clean=String(id||'').trim().toLowerCase().replace(/^@/,'');
  const u=state.users.find(x=>(x.email===String(id||'').trim().toLowerCase()||x.phone===String(id||'').trim()||x.username===clean));
  if(!u||!verifyPassword(password,u.passwordHash)) return res.status(401).json({error:'Неверные данные'});
  res.json({id:u.id,state:publicState()});
});
app.post('/api/state',(req,res)=>{
  const incoming=req.body||{};
  if(incoming.users) {
    const byId=new Map(state.users.map(u=>[u.id,u]));
    for(const incomingUser of incoming.users){
      const old=byId.get(incomingUser.id);
      if(!old) continue;
      const safe={...incomingUser}; delete safe.password; delete safe.passwordHash;
      Object.assign(old,safe);
    }
  }
  if(incoming.chats) state.chats=incoming.chats;
  if(incoming.messages) state.messages=incoming.messages;
  if(incoming.settings) state.settings=incoming.settings;
  save(); broadcast(); res.json({ok:true});
});

const server=http.createServer(app);
const wss=new WebSocketServer({server,path:'/ws'});
wss.on('connection',ws=>{
  clients.add(ws); ws.send(JSON.stringify({type:'state',state:publicState()}));
  ws.on('close',()=>clients.delete(ws));
  ws.on('error',()=>clients.delete(ws));
});
setInterval(()=>{ for(const ws of clients) if(ws.readyState===1) ws.ping(); },30000);

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
load();
server.listen(PORT,'0.0.0.0',()=>console.log(`Saturnogram listening on ${PORT}`));
