"use strict";
/* Cria o hash da senha do painel. A senha digitada NÃO é salva.
   Uso: node scripts/criar-senha.js   (digite a senha e aperte Enter)
   Copie a linha ADMIN_PASSWORD_HASH=... para as variáveis do servidor. */
const crypto=require("crypto"), readline=require("readline");
const rl=readline.createInterface({input:process.stdin,output:process.stdout});
rl.question("Digite a senha do painel (mín. 10 caracteres): ",senha=>{
  rl.close();
  if(String(senha).length<10){console.error("Senha muito curta. Use pelo menos 10 caracteres.");process.exit(1)}
  const salt=crypto.randomBytes(16);
  const hash=crypto.scryptSync(String(senha),salt,64);
  console.log("\nCopie esta linha para as variáveis de ambiente do servidor:\n");
  console.log(`ADMIN_PASSWORD_HASH=${salt.toString("hex")}:${hash.toString("hex")}`);
});
