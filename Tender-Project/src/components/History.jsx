import React, { useEffect, useState } from "react";
import { BID_STATUS, NO_WINNER, errorMessage, formatDate, shortHex } from "../services/blockchain";

/**
 * Step-by-step audit trail rebuilt from the contract's events:
 * every registration, tender, bid, status change and closure.
 */
export default function History({ wallet, refreshKey }) {
  const { contract, provider } = wallet;
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const logs = await contract.queryFilter("*", 0, "latest");
      const names = {};
      const nameOf = async (addr) => (names[addr] ??= (await contract.getAccount(addr)).name || shortHex(addr));
      const tenderNames = {};
      const tenderOf = async (id) => (tenderNames[id] ??= (await contract.getTender(id)).tenderName);
      const blockTimes = {};
      const timeOf = async (n) => (blockTimes[n] ??= (await provider.getBlock(n)).timestamp);

      const items = [];
      for (const log of logs) {
        if (!log.fragment) continue;
        const a = log.args;
        let text;
        switch (log.fragment.name) {
          case "OrganisationAdded":
            text = `Organisation “${a.organisationName}” registered`;
            break;
          case "BidderAdded":
            text = `Bidder “${a.organisationName}” registered`;
            break;
          case "TenderAdded":
            text = `${await nameOf(a.organisation)} published tender “${a.tenderName}” (bids ${formatDate(a.bidOpeningDate)} – ${formatDate(a.bidSubmissionClosingDate)})`;
            break;
          case "BidAdded":
            text = `${await nameOf(a.bidder)} bid ${a.bidAmount} on “${await tenderOf(a.tenderId)}”`;
            break;
          case "BidStatusChanged": {
            const bid = await contract.getBid(a.bidId);
            text = `Bid by ${await nameOf(bid.bidder)} on “${await tenderOf(a.tenderId)}” marked ${BID_STATUS[Number(a.status)]}`;
            break;
          }
          case "TenderClosed":
            text =
              a.winningBidId === NO_WINNER
                ? `Tender “${await tenderOf(a.tenderId)}” ended without a winner`
                : `Tender “${await tenderOf(a.tenderId)}” ended – winner: ${await nameOf(a.winner)}`;
            break;
          default:
            continue;
        }
        items.push({ key: `${log.transactionHash}-${log.index}`, text, tx: log.transactionHash, time: await timeOf(log.blockNumber) });
      }
      if (!cancelled) setEvents(items.reverse());
    })().catch((err) => {
      console.error(err);
      if (!cancelled) setError(errorMessage(err));
    });
    return () => {
      cancelled = true;
    };
  }, [contract, provider, refreshKey]);

  if (error) return <div className="alert error">{error}</div>;
  if (!events) return <p className="muted">Loading history…</p>;
  if (events.length === 0) return <section className="card empty">Nothing has happened on TenderChain yet.</section>;

  return (
    <section className="card">
      <p className="muted small">Every action below is a transaction permanently recorded on the blockchain.</p>
      <ul className="timeline">
        {events.map((e) => (
          <li key={e.key}>
            <span className="when">{formatDate(e.time)}</span>
            <span>{e.text}</span>
            <span className="mono muted small" title={e.tx}>tx {shortHex(e.tx)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
