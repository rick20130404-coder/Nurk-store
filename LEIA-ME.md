# NURK STORE — Etapa 2: painel do dono (SEM WhatsApp)

Loja de produtos e serviços permitidos, agora com servidor próprio.
O WhatsApp foi removido de tudo: o pedido é feito no próprio site.

## O que funciona
**Cliente:** loja dark gamer no celular, busca, filtros, ordenação por
preço, carrinho, pedido com nome + e-mail/@, código do pedido e chave
Pix para copiar. O pedido nasce como **aguardando pagamento**.

**Dono (`/admin`):** login só seu, total de vendas confirmadas, pedidos
pagos/aguardando, adicionar/editar/excluir produtos, enviar até 4 fotos
por produto, mudar preço e status, ver pedidos e marcar
**pagamento verificado → entregue** (ou cancelado). Só pedido verificado
ou entregue entra no total de vendas.

## Segurança (de verdade, no servidor)
- Permissões verificadas no servidor em toda rota do painel — esconder
  botão na tela não é a proteção.
- A senha do painel **não fica no código**: só o hash (scrypt) vai na
  variável `ADMIN_PASSWORD_HASH`. Sessão com cookie HttpOnly, proteção
  CSRF e bloqueio após 5 senhas erradas em 15 minutos.
- Preço e total do pedido são recalculados no servidor (cliente não
  consegue adulterar o total pelo navegador).
- Nunca coloque senha de jogo/banco no site, em foto ou descrição.
  A chave Pix de recebimento é pública por natureza; a senha do painel, não.

## Como testar (PC com Node 18+)
```bash
node scripts/criar-senha.js        # gera o hash da sua senha
# copie a linha gerada e rode (troque o hash e a chave Pix):
ADMIN_PASSWORD_HASH=seu_hash PIX_KEY=sua_chave PIX_NAME="Seu Nome" npm start
```
Abra `http://localhost:3000` (loja) e `http://localhost:3000/admin`
(painel, usuário `dono`). Faça um pedido de teste na loja e confira
ele aparecer no painel.

> Só tem celular? Sem problema: pule o teste local e coloque direto
> num servidor (abaixo), testando pelo link público.

## Como colocar no ar
Veja o passo a passo pelo celular em `GUIA-COLOCAR-NO-AR.md`
(Railway gratuito + volume em `/data` + `SETUP_CODE` para criar a
senha do painel na primeira entrada em `/admin`; o Pix é salvo
depois dentro do próprio painel).

Esta etapa tem servidor, então **não** funciona em hospedagem só de
arquivos (Netlify Drop/GitHub Pages). Use um serviço que rode Node,
por exemplo Render, Railway ou Fly.io:
1. Envie esta pasta como projeto (comando de início: `npm start`).
2. Nas variáveis de ambiente do serviço, cadastre `ADMIN_USER`,
   `ADMIN_PASSWORD_HASH`, `PIX_KEY` e `PIX_NAME` (veja `.env.example`).
3. **Importante:** cadastre um disco/volume persistente e aponte
   `DATA_DIR` para ele — senão produtos e pedidos somem quando o
   servidor reiniciar. Faça backup de `data/db.json` de vez em quando.
4. Abra o link público, entre em `/admin` e troque os produtos de
   exemplo pelos seus, com fotos e preços reais.

Para receber Pix como loja, use conta de um responsável maior de idade
e confira o nome do recebedor que aparece para o cliente.

## Próximas etapas possíveis
- Pix automático com confirmação por webhook (gateway de pagamento)
- Banco de dados de verdade (Postgres) e backup automático
- Aviso de novo pedido por e-mail
