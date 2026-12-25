# LightDeFi — Contratos AMM (fase 2)

DEX de produto constante (`x * y = k`) estilo Uniswap V2, adaptada para a
**BNB Chain**, escrita em Solidity `^0.8.20` sem nenhum import externo —
só interfaces e bibliotecas próprias deste diretório.

> **Estado: código-fonte pronto e compilando. NENHUM deploy foi feito.**
> Deploy exige a carteira e o gas (BNB) do dono do projeto, e **auditoria
> independente antes de colocar dinheiro real em mainnet**. Contrato
> compilando não é contrato seguro.

## Arquitetura

```
src/
├── LightFactory.sol        Cria e registra pares (CREATE2), controla feeTo/feeToSetter
├── LightPair.sol           Pool de um par de tokens; é também o token LP
├── LightRouter.sol         Entrada do usuário: liquidez, swaps, BNB <-> WBNB
├── LightERC20.sol          Base ERC-20 + permit (EIP-2612) do token LP
├── interfaces/
│   ├── IERC20.sol
│   ├── IERC20Permit.sol
│   ├── IWBNB.sol
│   ├── ILightFactory.sol
│   ├── ILightPair.sol      (+ ILightCallee, callback de flash swap)
│   └── ILightRouter.sol
└── libraries/
    ├── LightLibrary.sol    sortTokens, pairFor (CREATE2), quote e cotações
    ├── Math.sol            min / sqrt
    └── UQ112x112.sol       Ponto fixo do preço acumulado (TWAP)
```

### Como funciona

- **LightFactory** — `createPair(tokenA, tokenB)` ordena os tokens
  (`token0 < token1`), implanta um `LightPair` via CREATE2
  (salt = `keccak256(token0, token1)`, endereço determinístico), chama
  `initialize` e registra em `getPair` (nas duas ordens) e `allPairs`.
  Só o `feeToSetter` pode chamar `setFeeTo` / `setFeeToSetter`.
- **LightPair** — guarda as reservas (`uint112` cada), o preço acumulado
  para TWAP (`price0CumulativeLast` / `price1CumulativeLast`, atualizado na
  primeira interação de cada bloco) e implementa:
  - `mint(to)` — cunha LP proporcional aos tokens já transferidos ao par.
    Na primeira liquidez, `MINIMUM_LIQUIDITY` (1000 wei de LP) é travado
    para sempre no endereço zero (proteção anti-inflação de share).
  - `burn(to)` — queima o LP transferido ao par e devolve os dois tokens.
  - `swap(amount0Out, amount1Out, to, data)` — swap otimista com taxa de
    **0,30%**; se `data` não for vazio, chama `lightCall` em `to` antes de
    conferir o pagamento (**flash swap**). A checagem de `k` com a taxa
    descontada reverte tudo se não pagarem o suficiente.
  - `skim(to)` / `sync()` — recolhe excedentes / força reservas = saldos.
  - Trava de reentrância (`lock`) em mint/burn/swap/skim/sync.
  - **Taxa do protocolo (opcional, desligada por padrão):** se a factory
    tiver `feeTo != address(0)`, 1/6 da taxa de swap (crescimento de
    `sqrt(k)`) é cunhado como LP para `feeTo` em cada mint/burn. Com
    `feeTo` zerado, 100% dos 0,30% ficam na pool para os LPs.
- **LightERC20** — o token LP ("LightDeFi LP", `LIGHT-LP`, 18 casas), com
  `permit` (EIP-2612) para aprovar por assinatura, sem transação.
- **LightRouter** — o caminho normal de uso. Cuida de `deadline`, slippage
  (`amountMin` / `amountOutMin` / `amountInMax`), cria o par se não existir
  e converte BNB <-> WBNB (devolvendo troco). Factory e WBNB são
  **imutáveis** no construtor. Funções: `addLiquidity`, `addLiquidityETH`,
  `removeLiquidity`, `removeLiquidityETH` (+ variantes `WithPermit`),
  `swapExactTokensForTokens`, `swapExactETHForTokens`,
  `swapExactTokensForETH` (+ variantes de saída exata
  `swapTokensForExactTokens`, `swapETHForExactTokens`,
  `swapTokensForExactETH`), `quote`, `getAmountOut/In`, `getAmountsOut/In`.

### Limitações conhecidas

- **Tokens com taxa na transferência (fee-on-transfer) não são suportados**
  pelo router: o valor que chega ao par difere do cotado e o swap reverte
  ou sai pior. Não listar esse tipo de token sem funções próprias.
- Tokens rebasing também quebram as reservas (usar `skim`/`sync` não resolve
  o modelo). Evitar.
- O router consulta o par via `factory.getPair`, então ele **não depende**
  do init code hash (ver abaixo).

## Como compilar

Configuração fixada no `foundry.toml`: solc **0.8.20**, optimizer ligado
(200 runs), `evm_version = "paris"` (sem PUSH0, compatibilidade máxima com
a BNB Chain).

### Com Foundry (recomendado)

```bash
cd contracts
forge build
```

### Sem Foundry (solc via npm, fora do repo)

Não instale `node_modules` dentro de `contracts/`. Num diretório temporário:

```bash
mkdir -p /tmp/lightdefi-solc && cd /tmp/lightdefi-solc
npm init -y && npm install solc@0.8.20
# compilar com a API JS do pacote solc (standard JSON), optimizer 200 runs,
# evmVersion "paris", fontes = contracts/src/**/*.sol
```

> Compilação provada em 2026-12-25 com `solc 0.8.20+commit.a1b79de6`
> (pacote npm `solc@0.8.20`, optimizer 200, paris): sem erros nem warnings.
> Tamanhos (creation / deployed): LightFactory 10.785 / 10.548 B,
> LightPair 8.686 / 8.420 B, LightRouter 13.596 / 13.080 B — todos abaixo
> do limite de 24.576 B de contrato implantado.

## Ordem de deploy (quando o dono autorizar)

Pré-requisitos: carteira do dono com BNB para o gas, chave privada **fora**
do código e do Git (variável de ambiente / hardware wallet), e teste antes
na testnet da BNB Chain (chainId 97) — confira o endereço do WBNB da
testnet na documentação oficial, ele é diferente do da mainnet.

1. **LightFactory** — construtor recebe o `feeToSetter` (endereço que poderá
   ligar a taxa do protocolo; idealmente uma multisig, não uma carteira quente):
   ```bash
   forge create src/LightFactory.sol:LightFactory \
     --rpc-url <RPC_BNB_CHAIN> --private-key $DEPLOYER_KEY \
     --constructor-args <FEE_TO_SETTER>
   ```
2. **LightRouter** — construtor recebe a factory do passo 1 e o WBNB.
   Na **BNB Chain mainnet** o WBNB é
   `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c`:
   ```bash
   forge create src/LightRouter.sol:LightRouter \
     --rpc-url <RPC_BNB_CHAIN> --private-key $DEPLOYER_KEY \
     --constructor-args <FACTORY> 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c
   ```
3. (Opcional) `factory.setFeeTo(<endereço>)` a partir do `feeToSetter` para
   ligar a taxa do protocolo. Sem isso, a taxa fica 100% com os LPs.
4. Criar os primeiros pares e liquidez pelo router (`addLiquidityETH` etc.).
5. Verificar o código-fonte no BscScan e guardar os endereços implantados.

### Init code hash — atualizar se algo mudar

`LightLibrary.INIT_CODE_HASH` é o `keccak256` do creation code do
`LightPair`, usado por `pairFor` para calcular o endereço do par via
CREATE2 sem chamar a factory. Valor atual, calculado com a configuração do
`foundry.toml` (solc 0.8.20, optimizer 200, paris):

```
0x4aefdabe59970e2eafa505cb0dff101e7c0b46be4a8f11be07c8e7153ae8ffed
```

**Recalcule e atualize esse valor** sempre que mudar o `LightPair` (ou
qualquer coisa que ele herde/importa) ou as configurações do compilador
(versão do solc, optimizer, runs, evm_version), senão `pairFor` aponta para
o endereço errado:

```bash
forge inspect src/LightPair.sol:LightPair bytecode | cast keccak
```

O `LightRouter` não usa `pairFor` (consulta `factory.getPair`), então um
hash desatualizado não quebra o roteador — só afeta integrações externas
que calculem o endereço do par por conta própria.

## Avisos

- **Deploy exige a carteira e o gas do dono.** Nenhuma chave privada deve
  entrar neste repositório, em código ou em chat.
- **Auditoria antes de mainnet com dinheiro real.** Este código segue o
  modelo consagrado do Uniswap V2, mas foi adaptado (Solidity 0.8, WBNB,
  nomes próprios) e adaptação é onde bug mora. Testar em testnet, escrever
  testes (mint/burn/swap/flash swap/permit/feeTo) e auditar antes de
  anunciar liquidez pública.
- `feeToSetter` é poder de verdade (liga a taxa do protocolo): usar multisig
  e registrar publicamente quem controla.
