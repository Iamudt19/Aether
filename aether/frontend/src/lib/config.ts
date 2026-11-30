import { connectorsForWallets } from '@rainbow-me/rainbowkit';
import {
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  coinbaseWallet,
  walletConnectWallet,
} from '@rainbow-me/rainbowkit/wallets';
import { createConfig, http, fallback } from 'wagmi';
import { polygonAmoy, hardhat, sepolia } from 'wagmi/chains';

const projectId =
  process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '8259c77e3fb2bc61e1b8b8eb30090858';

const connectors = connectorsForWallets(
  [
    {
      groupName: 'Recommended',
      wallets: [
        injectedWallet,
        metaMaskWallet,
        rainbowWallet,
        coinbaseWallet,
        walletConnectWallet,
      ],
    },
  ],
  {
    appName: 'Aether Carbon',
    projectId,
  }
);

export const config = createConfig({
  connectors,
  chains: [sepolia, hardhat, polygonAmoy],
  multiInjectedProviderDiscovery: true,
  transports: {
    [sepolia.id]: fallback([
      http('https://ethereum-sepolia-rpc.publicnode.com'),
      http('https://rpc.sepolia.org'),
      http('https://1rpc.io/sepolia'),
      http('https://sepolia.gateway.tenderly.co'),
      http(),
    ]),
    [hardhat.id]: http('http://127.0.0.1:8545'),
    [polygonAmoy.id]: http('https://rpc-amoy.polygon.technology'),
  },
  ssr: true,
});

export { contractAddress } from './constants';
