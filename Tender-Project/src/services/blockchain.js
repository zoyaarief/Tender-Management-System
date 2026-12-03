import { BrowserProvider, Contract, ZeroHash } from "ethers";

// Written by `npm run deploy`. Loaded with a glob so the app still starts
// (and explains what to do) when the contract hasn't been deployed yet.
const deployments = import.meta.glob("../contracts/TenderChain.json", { eager: true });
const deployment = Object.values(deployments)[0]?.default ?? null;

export const ROLE = { None: 0, Organisation: 1, Bidder: 2 };
export const TENDER_STATUS = ["Open", "Closed"];
export const BID_STATUS = ["Processing", "Accepted", "Negotiating", "Rejected"];
export const NO_WINNER = ZeroHash;

const LOCAL_CHAIN = {
  chainName: "Hardhat Localhost",
  rpcUrls: ["http://127.0.0.1:8545"],
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
};

async function ensureNetwork(chainId) {
  const hexId = "0x" + chainId.toString(16);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexId }] });
  } catch (err) {
    // 4902: chain not added to MetaMask yet
    if (err.code === 4902 || err?.data?.originalError?.code === 4902) {
      await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{ chainId: hexId, ...LOCAL_CHAIN }] });
    } else {
      throw err;
    }
  }
}

/** Connect MetaMask and return the signer-bound TenderChain contract. */
export async function connect() {
  if (!deployment) {
    throw new Error('The TenderChain contract has not been deployed yet. Run "npm run chain" and then "npm run deploy".');
  }
  if (!window.ethereum) {
    throw new Error("MetaMask was not detected. Install the MetaMask browser extension and reload this page.");
  }

  await window.ethereum.request({ method: "eth_requestAccounts" });
  let provider = new BrowserProvider(window.ethereum);
  const { chainId } = await provider.getNetwork();
  if (Number(chainId) !== deployment.chainId) {
    await ensureNetwork(deployment.chainId);
    provider = new BrowserProvider(window.ethereum);
  }

  const code = await provider.getCode(deployment.address);
  if (code === "0x") {
    throw new Error(
      `No contract found at ${deployment.address}. The local chain was probably restarted, so run "npm run deploy" again.`
    );
  }

  const signer = await provider.getSigner();
  const account = await signer.getAddress();
  const contract = new Contract(deployment.address, deployment.abi, signer);
  return { provider, account, contract };
}

/** Turn an ethers / MetaMask error into something readable. */
export function errorMessage(err) {
  if (!err) return "Unknown error";
  if (err.code === "ACTION_REJECTED" || err.code === 4001) return "Transaction rejected in MetaMask.";
  return (
    err.reason ||
    err.revert?.args?.[0] ||
    err.info?.error?.data?.message ||
    err.info?.error?.message ||
    err.shortMessage ||
    err.message ||
    String(err)
  ).replace(/^execution reverted: /, "");
}

export const toUnix = (dateTimeLocal) => Math.floor(new Date(dateTimeLocal).getTime() / 1000);
export const fromUnix = (seconds) => new Date(Number(seconds) * 1000);
export const formatDate = (seconds) =>
  fromUnix(seconds).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export const shortHex = (hex, size = 6) => (hex ? `${hex.slice(0, size + 2)}…${hex.slice(-4)}` : "");

/** Value for a datetime-local input, in local time. */
export function toInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`;
}

/** Phase of a tender based on its dates and status. */
export function tenderPhase(t, nowSeconds = Date.now() / 1000) {
  if (Number(t.status) === 1) return t.winningBidId !== NO_WINNER ? "Closed – winner selected" : "Closed – no winner";
  if (nowSeconds < Number(t.bidOpeningDate)) return "Upcoming";
  if (nowSeconds < Number(t.bidSubmissionClosingDate)) return "Accepting bids";
  return "Bidding closed – under evaluation";
}
