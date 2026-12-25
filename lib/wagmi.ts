import { http, createConfig } from "wagmi";
import { bsc } from "wagmi/chains";
import { injected, walletConnect } from "wagmi/connectors";

/**
 * WalletConnect (Reown): basta plugar o Project ID em
 * NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID (ver .env.example) e rebuildar —
 * o botão conectar passa a abrir o QR Code / deep link do WalletConnect,
 * que funciona dentro de qualquer navegador. Sem o ID, só carteira
 * injetada (navegador da Trust/MetaMask/Phantom) + deep links.
 */
const wcProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim();

export const hasWalletConnect = Boolean(wcProjectId);

export const wagmiConfig = createConfig({
  chains: [bsc],
  connectors: [
    injected(),
    ...(wcProjectId
      ? [
          walletConnect({
            projectId: wcProjectId,
            showQrModal: true,
            metadata: {
              name: "LightDex",
              description:
                "LightDex — troque LIGHT e outros tokens BEP-20 na BNB Chain.",
              url: "https://dex.lightdefi.org",
              icons: ["https://dex.lightdefi.org/logo-light.png"],
            },
            qrModalOptions: {
              themeMode: "dark",
              themeVariables: { "--wcm-z-index": "60" },
            },
          }),
        ]
      : []),
  ],
  transports: {
    [bsc.id]: http("https://bsc-dataseed.binance.org"),
  },
  ssr: true,
});
