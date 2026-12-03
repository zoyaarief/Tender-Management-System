const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const factory = await hre.ethers.getContractFactory("TenderChain");
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const { chainId } = await hre.ethers.provider.getNetwork();
  const artifact = await hre.artifacts.readArtifact("TenderChain");

  // Write address + ABI where the React app can import it.
  const outDir = path.join(__dirname, "..", "src", "contracts");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "TenderChain.json"),
    JSON.stringify({ address, chainId: Number(chainId), abi: artifact.abi }, null, 2)
  );

  console.log(`TenderChain deployed to ${address} (chainId ${chainId})`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
