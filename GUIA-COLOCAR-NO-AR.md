# Colocar a NURK STORE no ar (pelo celular, via Railway)

Rota escolhida: **Railway** — plano gratuito sem cartão, com volume
persistente de 0,5 GB (é onde produtos, pedidos e sua senha ficam
salvos). O serviço "dorme" quando fica sem visitas e acorda no acesso
seguinte, então a primeira abertura pode demorar um pouco.

> Faça as contas de hospedagem e o Pix em nome de um responsável
> maior de idade. Nunca mande senha ou código de instalação no chat.

## Passo 1 — Subir o código no GitHub
1. Entre em github.com com sua conta (ou a do responsável).
2. Toque em **New repository**, nome: `nurk-store`, deixe **Private**
   se o plano permitir, e crie.
3. Em **uploading an existing file**, envie **todos os arquivos desta
   pasta** (não o ZIP fechado): `server.js`, `package.json`, a pasta
   `public`, etc. Confirme com **Commit changes**.

## Passo 2 — Criar o projeto no Railway
1. Entre em railway.com e faça login com o GitHub.
2. **New Project → Deploy from GitHub repo** e escolha `nurk-store`.
3. Se ele pedir permissão do GitHub, autorize só esse repositório.

## Passo 3 — Variáveis (antes de divulgar)
No serviço criado, abra **Variables** e adicione:
- `SETUP_CODE` = um código longo inventado por você (ex.: frase com
  números). É usado **uma única vez** para criar a senha do painel.
- `DATA_DIR` = `/data`

## Passo 4 — Volume persistente (não pule!)
1. No projeto, adicione um **Volume** ao serviço.
2. Mount path: `/data`
Sem isso, produtos e pedidos somem quando o servidor reiniciar.

## Passo 5 — Link público
1. Em **Settings → Networking**, toque em **Generate Domain**.
2. Abra o link gerado: essa é a sua loja.
3. Abra o mesmo link com `/admin` no final.

## Passo 6 — Primeira entrada no painel
1. Em `/admin`, digite o `SETUP_CODE` e crie sua senha do painel
   (mínimo 10 caracteres, diferente das outras senhas).
2. Faça login (usuário: `dono`).
3. Em **Meu Pix de recebimento**, salve a chave Pix e o nome do
   recebedor.
4. Edite os produtos de exemplo: nome, preço, fotos e status reais.
5. Faça um pedido de teste na loja e confira ele no painel. Só
   marque "Pagamento verificado" depois de ver o Pix na conta.

## Se algo der errado
- Loja abre mas painel pede código: faltou `SETUP_CODE` nas Variables.
- Produtos somem depois: o Volume não está montado em `/data`.
- Primeira abertura lenta: o plano gratuito acorda o serviço; espere
  alguns segundos e recarregue.
- Esqueceu a senha do painel: apague a variável `SETUP_CODE`, crie
  outra e peça ajuda para resetar o `adminHash` nos dados — não
  compartilhe a senha antiga com ninguém.
