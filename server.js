"use strict";
/* NURK STORE — Etapa 2 (sem WhatsApp)
   Servidor Node sem dependências: loja pública + painel do dono.
   Permissões são verificadas AQUI, no servidor — nunca só na tela.
   Senha do dono: somente o hash vai na variável ADMIN_PASSWORD_HASH.
   Nunca coloque senha de jogo/banco neste projeto. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const ADMIN_USER = process.env.ADMIN_USER || "dono";
const ADMIN_HASH = process.env.ADMIN_PASSWORD_HASH || "";
const PIX_KEY = process.env.PIX_KEY || "";
const PIX_NAME = process.env.PIX_NAME || "";
const SETUP_CODE = process.env.SETUP_CODE || "";

const SEED = [
  {id:"p1",name:"Edição de vídeo curto",category:"Edição",price:15,status:"available",icon:"🎬",meta:"Até 60s • cortes e legenda",description:"Edição para TikTok/Reels com cortes, zoom e legenda.",images:[]},
  {id:"p2",name:"Pack com 3 capas",category:"Design",price:12,status:"available",icon:"🖼️",meta:"3 artes • entrega digital",description:"Três capas originais no seu estilo, com seu nick e cores combinadas.",images:[]},
  {id:"p3",name:"Overlay original para live",category:"Design",price:20,status:"available",icon:"🎮",meta:"Arte personalizada",description:"Moldura original para sua live, sem copiar arte de outro criador.",images:[]},
  {id:"p4",name:"Banner + foto de perfil",category:"Design",price:18,status:"available",icon:"👑",meta:"Kit do canal",description:"Banner e foto combinando para TikTok ou YouTube.",images:[]},
  {id:"p5",name:"Achadinho gamer da Shopee",category:"Afiliados",price:0,status:"soon",icon:"🛍️",meta:"Link de afiliado em breve",description:"Espaço para produto real com link oficial de afiliado.",images:[]}
];

function loadDb(){
  fs.mkdirSync(DATA_DIR,{recursive:true});
  if(!fs.existsSync(DB_FILE)){
    const db={products:SEED,orders:[],adminHash:"",settings:{pixKey:"",pixName:""}};
    fs.writeFileSync(DB_FILE,JSON.stringify(db,null,2));
    return db;
  }
  const db=JSON.parse(fs.readFileSync(DB_FILE,"utf8"));
  if(!Array.isArray(db.products))db.products=SEED;
  if(!Array.isArray(db.orders))db.orders=[];
  if(typeof db.adminHash!=="string")db.adminHash="";
  if(!db.settings||typeof db.settings!=="object")db.settings={pixKey:"",pixName:""};
  return db;
}
let db=loadDb();
function saveDb(){
  const tmp=DB_FILE+".tmp";
  fs.writeFileSync(tmp,JSON.stringify(db,null,2));
  fs.renameSync(tmp,DB_FILE);
}

/* ---------- segurança ---------- */
const sessions=new Map(); // tokenHash -> {user,csrf,expires}
const loginFails=new Map(); // ip -> [timestamps]
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
function effectiveHash(){return ADMIN_HASH||db.adminHash||""}
function hashPassword(password){
  const salt=crypto.randomBytes(16);
  return salt.toString("hex")+":"+crypto.scryptSync(String(password),salt,64).toString("hex");
}
function verifyPassword(password){
  const stored=effectiveHash();
  if(!stored||!stored.includes(":"))return false;
  const [saltHex,hashHex]=stored.split(":");
  try{
    const expected=Buffer.from(hashHex,"hex");
    const actual=crypto.scryptSync(String(password),Buffer.from(saltHex,"hex"),expected.length);
    return crypto.timingSafeEqual(actual,expected);
  }catch{return false}
}
function parseCookies(req){
  const out={};
  for(const part of String(req.headers.cookie||"").split(";")){
    const i=part.indexOf("="); if(i>0)out[part.slice(0,i).trim()]=decodeURIComponent(part.slice(i+1).trim());
  }
  return out;
}
function getSession(req){
  const token=parseCookies(req).nurk_session;
  if(!token)return null;
  const s=sessions.get(sha(token));
  if(!s||s.expires<Date.now()){sessions.delete(sha(token));return null}
  return s;
}
function requireAdmin(req,res){
  const s=getSession(req);
  if(!s){sendJson(res,401,{error:"Faça login no painel."});return null}
  if(req.method!=="GET"&&req.headers["x-csrf-token"]!==s.csrf){
    sendJson(res,403,{error:"Sessão inválida. Recarregue o painel."});return null;
  }
  return s;
}
function tooManyLogins(ip){
  const now=Date.now(), list=(loginFails.get(ip)||[]).filter(t=>now-t<15*60*1000);
  loginFails.set(ip,list); return list.length>=5;
}

/* ---------- utilidades HTTP ---------- */
function headers(res,type){
  res.setHeader("Content-Type",type);
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'");
}
function sendJson(res,status,obj){
  headers(res,"application/json; charset=utf-8");
  res.writeHead(status); res.end(JSON.stringify(obj));
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    let size=0; const chunks=[];
    req.on("data",c=>{size+=c.length; if(size>6*1024*1024){reject(new Error("Arquivo muito grande (máx. 6 MB)."));req.destroy()} else chunks.push(c)});
    req.on("end",()=>{try{resolve(chunks.length?JSON.parse(Buffer.concat(chunks).toString("utf8")):{})}catch{reject(new Error("Dados inválidos."))}});
    req.on("error",reject);
  });
}
const clean=(v,max)=>String(v??"").trim().slice(0,max);
function validImages(images){
  if(images===undefined)return [];
  if(!Array.isArray(images)||images.length>4)throw new Error("Envie no máximo 4 fotos.");
  for(const img of images){
    if(typeof img!=="string"||!/^data:image\/(jpeg|png|webp);base64,/.test(img)||img.length>2_000_000)
      throw new Error("Foto inválida. Use JPG, PNG ou WebP de até ~1,5 MB.");
  }
  return images;
}
function productFrom(body,existing={}){
  const name=clean(body.name,80), category=clean(body.category,40)||"Outros";
  const price=Number(body.price), status=clean(body.status,20);
  if(name.length<2)throw new Error("Coloque o nome do produto.");
  if(!Number.isFinite(price)||price<0||price>100000)throw new Error("Preço inválido.");
  if(!["available","soon","out"].includes(status))throw new Error("Status inválido.");
  return {...existing,id:existing.id||"p"+crypto.randomUUID().slice(0,8),name,category,
    price:Math.round(price*100)/100,status,icon:clean(body.icon,4)||"🎮",
    meta:clean(body.meta,90),description:clean(body.description,600),images:validImages(body.images)};
}
function stats(){
  const paid=db.orders.filter(o=>["pagamento_verificado","entregue"].includes(o.status));
  return {totalVendas:paid.reduce((s,o)=>s+o.total,0),pedidosPagos:paid.length,
    aguardando:db.orders.filter(o=>o.status==="aguardando_pagamento").length,produtos:db.products.length};
}

/* ---------- rotas ---------- */
async function api(req,res,url){
  const p=url.pathname;
  if(p==="/api/products"&&req.method==="GET")return sendJson(res,200,{products:db.products});

  if(p==="/api/orders"&&req.method==="POST"){
    const body=await readBody(req);
    const customerName=clean(body.customerName,80), contact=clean(body.contact,120), note=clean(body.note,300);
    if(customerName.length<2)return sendJson(res,400,{error:"Coloque seu nome."});
    if(contact.length<3)return sendJson(res,400,{error:"Coloque um e-mail ou @ para contato."});
    if(!Array.isArray(body.items)||!body.items.length||body.items.length>20)
      return sendJson(res,400,{error:"Carrinho vazio ou inválido."});
    const items=[];
    for(const it of body.items){
      const prod=db.products.find(x=>x.id===it.id);
      const qty=Math.floor(Number(it.qty));
      if(!prod||prod.status!=="available"||!(qty>=1&&qty<=20))
        return sendJson(res,400,{error:"Um item do carrinho não está disponível."});
      items.push({id:prod.id,name:prod.name,price:prod.price,qty});
    }
    const total=Math.round(items.reduce((s,i)=>s+i.price*i.qty,0)*100)/100;
    const order={id:crypto.randomUUID(),code:"NURK-"+crypto.randomBytes(3).toString("hex").toUpperCase(),
      customerName,contact,note,items,total,status:"aguardando_pagamento",createdAt:new Date().toISOString()};
    db.orders.unshift(order); saveDb();
    return sendJson(res,201,{order:{code:order.code,total,status:order.status},
      pix:(db.settings.pixKey||PIX_KEY)?{key:db.settings.pixKey||PIX_KEY,name:db.settings.pixName||PIX_NAME}:null,
      message:(db.settings.pixKey||PIX_KEY)?"Pague o Pix e guarde o comprovante. O pedido só é confirmado depois da verificação."
                     :"Pedido registrado. A chave Pix ainda não foi configurada pelo dono."});
  }

  if(p==="/api/admin/status"&&req.method==="GET")
    return sendJson(res,200,{setupNeeded:!effectiveHash(),setupReady:Boolean(SETUP_CODE)});
  if(p==="/api/admin/setup"&&req.method==="POST"){
    const ip=req.socket.remoteAddress||"";
    if(tooManyLogins(ip))return sendJson(res,429,{error:"Muitas tentativas. Espere 15 minutos."});
    if(effectiveHash())return sendJson(res,409,{error:"A senha do painel já foi criada. Use o login."});
    if(!SETUP_CODE)return sendJson(res,503,{error:"Falta a variável SETUP_CODE no servidor. Veja o guia."});
    const body=await readBody(req);
    const given=Buffer.from(clean(body.setupCode,120)), expected=Buffer.from(SETUP_CODE);
    const codeOk=given.length===expected.length&&crypto.timingSafeEqual(given,expected);
    if(!codeOk){const l=loginFails.get(ip)||[];l.push(Date.now());loginFails.set(ip,l);
      return sendJson(res,401,{error:"Código de instalação errado."})}
    if(String(body.password||"").length<10)
      return sendJson(res,400,{error:"A senha do painel precisa de pelo menos 10 caracteres."});
    db.adminHash=hashPassword(body.password); saveDb();
    return sendJson(res,201,{ok:true,message:"Senha criada. Agora faça login."});
  }
  if(p==="/api/admin/login"&&req.method==="POST"){
    const ip=req.socket.remoteAddress||"";
    if(tooManyLogins(ip))return sendJson(res,429,{error:"Muitas tentativas. Espere 15 minutos."});
    if(!effectiveHash())return sendJson(res,503,{error:"Primeiro crie a senha do painel com o código de instalação."});
    const body=await readBody(req);
    const ok=clean(body.user,40)===ADMIN_USER&&verifyPassword(body.password||"");
    if(!ok){const l=loginFails.get(ip)||[];l.push(Date.now());loginFails.set(ip,l);
      return sendJson(res,401,{error:"Usuário ou senha errados."})}
    const token=crypto.randomBytes(32).toString("hex"), csrf=crypto.randomBytes(24).toString("hex");
    sessions.set(sha(token),{user:ADMIN_USER,csrf,expires:Date.now()+8*60*60*1000});
    const secure=req.headers["x-forwarded-proto"]==="https";
    res.setHeader("Set-Cookie",`nurk_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure?"; Secure":""}`);
    return sendJson(res,200,{user:ADMIN_USER,csrf});
  }
  if(p==="/api/admin/logout"&&req.method==="POST"){
    if(!requireAdmin(req,res))return;
    const token=parseCookies(req).nurk_session; if(token)sessions.delete(sha(token));
    res.setHeader("Set-Cookie","nurk_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
    return sendJson(res,200,{ok:true});
  }
  if(p==="/api/admin/me"&&req.method==="GET"){
    const s=getSession(req);
    return s?sendJson(res,200,{user:s.user,csrf:s.csrf}):sendJson(res,401,{error:"Não logado."});
  }
  if(p.startsWith("/api/admin/")){
    if(!requireAdmin(req,res))return;
    if(p==="/api/admin/dashboard"&&req.method==="GET")
      return sendJson(res,200,{stats:stats(),products:db.products,orders:db.orders,settings:{pixKey:db.settings.pixKey||PIX_KEY,pixName:db.settings.pixName||PIX_NAME}});
    if(p==="/api/admin/settings"&&req.method==="PATCH"){
      const body=await readBody(req);
      db.settings={pixKey:clean(body.pixKey,140),pixName:clean(body.pixName,80)};
      saveDb(); return sendJson(res,200,{settings:db.settings});
    }
    if(p==="/api/admin/products"&&req.method==="POST"){
      const prod=productFrom(await readBody(req)); db.products.unshift(prod); saveDb();
      return sendJson(res,201,{product:prod});
    }
    const pm=p.match(/^\/api\/admin\/products\/([\w-]+)$/);
    if(pm&&(req.method==="PUT"||req.method==="DELETE")){
      const i=db.products.findIndex(x=>x.id===pm[1]);
      if(i<0)return sendJson(res,404,{error:"Produto não encontrado."});
      if(req.method==="DELETE"){db.products.splice(i,1);saveDb();return sendJson(res,200,{ok:true})}
      db.products[i]=productFrom(await readBody(req),db.products[i]); saveDb();
      return sendJson(res,200,{product:db.products[i]});
    }
    const om=p.match(/^\/api\/admin\/orders\/([\w-]+)$/);
    if(om&&req.method==="PATCH"){
      const body=await readBody(req), order=db.orders.find(o=>o.id===om[1]);
      if(!order)return sendJson(res,404,{error:"Pedido não encontrado."});
      if(!["aguardando_pagamento","pagamento_verificado","entregue","cancelado"].includes(body.status))
        return sendJson(res,400,{error:"Status inválido."});
      order.status=body.status; saveDb();
      return sendJson(res,200,{order,stats:stats()});
    }
    return sendJson(res,404,{error:"Rota não encontrada."});
  }
  return sendJson(res,404,{error:"Rota não encontrada."});
}

const MIME={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml",".ico":"image/x-icon"};
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://localhost");
    if(url.pathname==="/health")return sendJson(res,200,{ok:true,app:"nurk-store"});
    if(url.pathname.startsWith("/api/"))return await api(req,res,url);
    let file=url.pathname==="/"?"index.html":url.pathname==="/admin"?"admin.html":url.pathname.slice(1);
    const full=path.normalize(path.join(PUBLIC,file));
    if(!full.startsWith(PUBLIC)||!fs.existsSync(full)||fs.statSync(full).isDirectory()){
      headers(res,"text/plain; charset=utf-8");res.writeHead(404);return res.end("Página não encontrada");
    }
    headers(res,MIME[path.extname(full)]||"application/octet-stream");
    res.writeHead(200); fs.createReadStream(full).pipe(res);
  }catch(err){sendJson(res,400,{error:err.message||"Erro inesperado."})}
});
server.listen(PORT,()=>console.log(`NURK STORE no ar: http://localhost:${PORT}  | painel: http://localhost:${PORT}/admin`));
