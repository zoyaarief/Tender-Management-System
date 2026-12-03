# TenderChain – Smart e-Procurement and Tender Management Using Blockchain

A decentralised e-tendering system built on Ethereum. Tender organisations publish tenders, bidders place bids,
and every step, from tender creation to the selection of the winner, is a transaction permanently recorded on
the blockchain. This gives you transparency, immutability and a full audit trail.

## Features

| Who | What they can do |
| --- | --- |
| **Tender organisation** | Register · create tenders with a bid opening and closing date · view all bids on its tenders · **approve**, **negotiate** or **reject** bids · **select a winner** after bidding closes · or **close the tender without a winner** |
| **Bidder** | Register · view all tenders from every organisation · place **one bid per tender** (amount + proposal) inside the bidding window · track bid status (Processing / Accepted / Negotiating / Rejected) and the tender outcome |
| **Everyone** | Browse the **Tender History**, a step-by-step audit trail rebuilt from the contract's events |

Rules enforced by the smart contract:

- Each Ethereum address registers once, either as an organisation or as a bidder. Usernames are unique.
- Tender IDs are `keccak256(tender name, organisation address)`, so an organisation can't publish two tenders with the same name.
- Bid IDs are `keccak256(tender ID, bidder address)`, so a bidder can place only one bid per tender.
- Bids are accepted only between the bid opening date and the bid closing date.
- Only the organisation that published a tender can change the status of its bids or close it.
- A winner can be selected only after bidding closes, and a rejected bid can't win.
- Once a tender is closed, it and its bids are frozen.

## Tech stack

| Layer | Tool |
| --- | --- |
| Smart contract | Solidity 0.8.24 (`contracts/TenderChain.sol`) |
| Development, testing and local blockchain | [Hardhat](https://hardhat.org) (Mocha and Chai tests, local node) |
| Frontend | React 18 + [Vite](https://vitejs.dev) |
| Blockchain interface | [ethers.js v6](https://docs.ethers.org/v6/) |
| Wallet | MetaMask |

> The original 2022 version used Truffle, Ganache and web3.js. All three have since been discontinued by their
> maintainers, so the project now uses Hardhat (which replaces both Truffle and Ganache) and ethers.js.

## Getting started

Requirements: Node.js 18+ and the [MetaMask](https://metamask.io/download/) browser extension.

```bash
cd Tender-Project
npm install
```

You need **three terminals**:

```bash
# 1. Start a local Ethereum blockchain (keep it running)
npm run chain
```

```bash
# 2. Compile and deploy the contract to it
npm run deploy
```

```bash
# 3. Start the web app (opens http://localhost:3000)
npm start
```

### Setting up MetaMask

1. When you click **Log in with MetaMask**, the app asks MetaMask to add and switch to the local network
   (`http://127.0.0.1:8545`, chain ID `31337`). Approve it.
2. `npm run chain` prints 20 test accounts with their private keys, each funded with 10,000 test ETH. In MetaMask,
   choose **Add account → Import account** and paste one of those private keys. Import a few: one for an
   organisation and one or more for bidders. Switch between them in MetaMask to act as different users.

> ⚠️ Those private keys are public test keys. Never send real funds to them or use them on a real network.

**Restarted `npm run chain`?** The local blockchain starts empty every time, so:
- run `npm run deploy` again, and
- in MetaMask, go to **Settings → Advanced → Clear activity tab data** for each imported account. Otherwise
  MetaMask reuses old transaction nonces and transactions fail.

### Example walkthrough

1. Log in with account #0 and register as a **Tender Organisation**.
2. **Create Tender**: give it a name, description, and opening and closing dates (for a quick demo, set the closing
   date a few minutes ahead).
3. Switch MetaMask to account #1, reload, and register as a **Bidder**. Under **All Tenders**, click **Bid now**.
4. Repeat with account #2 for a second bid.
5. Switch back to the organisation, open **My Tenders → View bids**, and approve, negotiate or reject bids.
6. After the closing date, click **Select winner** (or **Close without winner**).
7. Bidders see the result under **My Bids**, and everyone can see the full trail under **Tender History**.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run chain` | Start a local Hardhat blockchain on port 8545 |
| `npm run compile` | Compile the Solidity contract |
| `npm test` | Run the contract test suite |
| `npm run deploy` | Deploy to the local chain and write the address and ABI to `src/contracts/TenderChain.json` |
| `npm start` / `npm run dev` | Start the frontend dev server |
| `npm run build` | Production build of the frontend into `dist/` |

## Project structure

```
Tender-Project/
├── contracts/
│   └── TenderChain.sol        # the smart contract
├── scripts/
│   └── deploy.js              # deploys and exports the ABI and address for the frontend
├── test/
│   └── TenderChain.test.js    # contract tests
├── src/
│   ├── main.jsx               # React entry point
│   ├── App.jsx                # wallet connection, routing between pages
│   ├── style.css
│   ├── services/
│   │   └── blockchain.js      # MetaMask and contract helpers
│   ├── components/
│   │   ├── Home.jsx           # welcome / login
│   │   ├── Register.jsx       # organisation or bidder sign-up
│   │   ├── Dashboard.jsx      # tabs for the logged-in user
│   │   ├── TenderForm.jsx     # create a tender
│   │   ├── TenderList.jsx     # tender table (all tenders / my tenders)
│   │   ├── BidForm.jsx        # place a bid
│   │   ├── TenderBids.jsx     # organisation: evaluate bids, select winner
│   │   ├── MyBids.jsx         # bidder: bid status and outcome
│   │   └── History.jsx        # audit trail from contract events
│   └── contracts/             # generated by `npm run deploy` (git-ignored)
├── index.html
├── hardhat.config.js
├── vite.config.mjs
└── package.json
```

## Smart contract API

| Function | Caller | Description |
| --- | --- | --- |
| `createOrganisation(name, email, phone, username)` | anyone (once) | Register as a tender organisation |
| `createBidder(name, email, phone, username)` | anyone (once) | Register as a bidder |
| `createTender(name, description, bidOpeningDate, bidSubmissionClosingDate)` | organisation | Publish a tender (dates are unix seconds) |
| `createBid(tenderId, bidAmount, proposal)` | bidder | Place a bid inside the bidding window |
| `approveBid(bidId)` / `negotiateBid(bidId)` / `rejectBid(bidId)` | tender's organisation | Change a bid's status |
| `selectWinner(bidId)` | tender's organisation | Award the tender after bidding closes and close it |
| `closeTenderWithoutWinner(tenderId)` | tender's organisation | End the tender with no winner |
| `getAllTenders()`, `getTendersByOrganisation(addr)`, `getTender(id)`, `getBidsForTender(id)`, `getBidsByBidder(addr)`, `getBid(id)`, `getAccount(addr)` | anyone | Read-only views |

Events: `OrganisationAdded`, `BidderAdded`, `TenderAdded`, `BidAdded`, `BidStatusChanged`, `TenderClosed`.

## Authors

Zoya Arief and Aliya Shaikh. Department of Computer Science and Engineering, NIT Srinagar (2022), under the
supervision of Prof. Roohie Naaz.

## License

[ISC](https://choosealicense.com/licenses/isc/)
