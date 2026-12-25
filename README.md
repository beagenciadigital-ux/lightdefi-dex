# LightDex

**LightDex**, a DEX do projeto **Light DeFi (LIGHT)** na BNB Chain — energia solar fotovoltaica + DeFi.
O token LIGHT (BEP-20, `0x842668E2B9A73240aBF6532DEdC89c9c3e050C98`, 9 decimais) financia
usinas solares no Brasil e no mundo; a LightDex é a casa de troca e liquidez do token.

## O que funciona hoje

- **Swap real** na BNB Chain (chainId 56) sobre a liquidez das pools V2 da PancakeSwap
  (Router `0x10ED43C718714eb63d5aA57B78B54704E256024E`): cotação ao vivo via `getAmountsOut`,
  slippage configurável, approve, impacto de preço, mínimo recebido, taxa da pool (0,25%),
  saldo da carteira e rota via WBNB quando não há par direto.
- **LIGHT como token da casa**: primeiro na lista, par padrão BNB → LIGHT, pool LIGHT/BNB em destaque.
- **Carteira**: dentro do navegador da carteira (Trust/MetaMask/Phantom) ou com extensão,
  conectar é direto via carteira injetada — sem deep link de "abrir no app" (dentro da Trust
  isso dá "Deep Link não suportado"). Fora dela: WalletConnect (se configurado, ver abaixo),
  deep links MetaMask/Phantom e orientação na tela pra Trust (app → Descobrir →
  dex.lightdefi.org), porque a Trust não suporta deep link.
- **Tokens**: LIGHT, BNB, WBNB, USDT, USDC, BUSD, CAKE, BTCB, ETH + importar por endereço
  (símbolo/decimais lidos on-chain).
- **Pools**: pares principais com reservas e TVL lidos on-chain; APR não é exibido sem fonte de volume.
- **Liquidez**: adicionar/remover via router (`addLiquidityETH`, `removeLiquidityETH` etc.),
  posição LP e % da pool.
- **Preços USD**: CoinGecko (API pública sem chave), com fallback gracioso.
- Tema claro/escuro, mobile-first, pt-BR. Sem promessa de retorno em nenhum texto.

## WalletConnect (Reown) — só plugar o Project ID

O código já está pronto (`lib/wagmi.ts`): com o Project ID definido, o botão
"Conectar carteira" abre o WalletConnect (QR Code no desktop, deep link pro app
da carteira no celular), que funciona dentro de qualquer navegador.

1. Criar o projeto grátis em https://cloud.reown.com e copiar o **Project ID**
   (é chave pública de projeto, pode ir no front).
2. Definir `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=<id>` — local em `.env.local`
   (modelo em `.env.example`), produção nas variáveis de ambiente do deploy.
3. **Rebuild + redeploy**: é variável `NEXT_PUBLIC_`, entra no bundle em tempo
   de build (site estático). Sem rebuild, o ID novo não aparece.

Sem o ID, nada quebra: vale o fluxo de carteira injetada + deep links acima.

## Rodar local

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # export estático em out/ (Cloudflare Pages)
npm run quote:proof  # cotação real read-only no router via RPC público
```

## Deploy (Cloudflare Pages)

Projeto Pages `lightdefi-dex`, build `npm run build`, output `out`. O `wrangler.toml` já está no repo.
Conectando o repo GitHub ao Pages, cada push na `main` publica.

## Fase 2 — contratos próprios

`contracts/` traz o AMM próprio estilo Uniswap V2 (LightFactory, LightPair, LightRouter),
compilado e pronto, com README de deploy. **Nada foi deployado**: deploy exige carteira + gas
do dono e auditoria antes de mainnet com dinheiro real. Quando os contratos próprios subirem,
basta trocar `ROUTER_V2`/`FACTORY_V2` em `lib/tokens.ts`. Farm/staking também é fase 2.

## Segurança

Nenhum segredo em código/repo/front. Nenhuma chave privada em lugar nenhum. A LightDex nunca
custodia fundos: toda troca é assinada na carteira do usuário direto no contrato do router.
Confira sempre o endereço do token antes de trocar. Cripto envolve risco.
