import React, { useEffect, useState } from "react";
import { BID_STATUS, errorMessage, formatDate } from "../services/blockchain";

/** Organisation view: all bids on one of its tenders, with evaluation actions. */
export default function TenderBids({ contract, tender, onChange }) {
  const [bids, setBids] = useState(null);
  const [bidders, setBidders] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  const isOpen = Number(tender.status) === 0;
  const biddingClosed = Date.now() / 1000 >= Number(tender.bidSubmissionClosingDate);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await contract.getBidsForTender(tender.tenderId);
      const entries = await Promise.all(list.map(async (b) => [b.bidder, await contract.getAccount(b.bidder)]));
      if (cancelled) return;
      setBids([...list].sort((a, b) => (a.bidAmount < b.bidAmount ? -1 : a.bidAmount > b.bidAmount ? 1 : 0)));
      setBidders(Object.fromEntries(entries));
    })().catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [contract, tender.tenderId, reload]);

  async function run(label, fn) {
    setBusy(label);
    setError("");
    try {
      const tx = await fn();
      await tx.wait();
      setReload((r) => r + 1);
      onChange();
    } catch (err) {
      console.error(err);
      setError(errorMessage(err));
    } finally {
      setBusy("");
    }
  }

  if (!bids) return <p className="muted">Loading bids…</p>;

  return (
    <div className="bids">
      <div className="bids-head">
        <h4>Bids on “{tender.tenderName}”</h4>
        {isOpen && (
          <button
            className="btn small danger"
            disabled={!!busy}
            onClick={() => {
              if (window.confirm("Close this tender without a winner? This cannot be undone.")) {
                run("close", () => contract.closeTenderWithoutWinner(tender.tenderId));
              }
            }}
          >
            Close without winner
          </button>
        )}
      </div>
      {isOpen && !biddingClosed && (
        <p className="muted small">
          Bidding is open until {formatDate(tender.bidSubmissionClosingDate)}. You can approve, negotiate or reject bids now;
          the winner can be selected once bidding closes.
        </p>
      )}
      {error && <div className="alert error">{error}</div>}
      {bids.length === 0 ? (
        <p className="muted">No bids yet.</p>
      ) : (
        <table className="table inner">
          <thead>
            <tr>
              <th>Bidder</th>
              <th>Amount</th>
              <th>Proposal</th>
              <th>Placed</th>
              <th>Status</th>
              {isOpen && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {bids.map((b) => {
              const who = bidders[b.bidder];
              const status = BID_STATUS[Number(b.status)];
              const winner = tender.winningBidId === b.bidId;
              return (
                <tr key={b.bidId} className={winner ? "winner" : ""}>
                  <td>
                    <strong>{who?.name}</strong>
                    <div className="muted small">
                      @{who?.username} · {who?.emailId} · {who?.phoneNumber}
                    </div>
                  </td>
                  <td>{b.bidAmount.toString()}</td>
                  <td className="desc">{b.proposal}</td>
                  <td className="nowrap">{formatDate(b.timeStamp)}</td>
                  <td>
                    <span className={`pill ${status.toLowerCase()}`}>{winner ? "Winner" : status}</span>
                  </td>
                  {isOpen && (
                    <td className="actions">
                      <button className="btn small" disabled={!!busy || status === "Accepted"}
                        onClick={() => run("approve", () => contract.approveBid(b.bidId))}>Approve</button>
                      <button className="btn small" disabled={!!busy || status === "Negotiating"}
                        onClick={() => run("negotiate", () => contract.negotiateBid(b.bidId))}>Negotiate</button>
                      <button className="btn small" disabled={!!busy || status === "Rejected"}
                        onClick={() => run("reject", () => contract.rejectBid(b.bidId))}>Reject</button>
                      <button className="btn small primary" disabled={!!busy || !biddingClosed || status === "Rejected"}
                        title={!biddingClosed ? "Available after the bid closing date" : ""}
                        onClick={() => {
                          if (window.confirm(`Select ${who?.name} as the winner? This closes the tender.`)) {
                            run("winner", () => contract.selectWinner(b.bidId));
                          }
                        }}>Select winner</button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
