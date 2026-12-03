import React, { useEffect, useState } from "react";
import { BID_STATUS, errorMessage, formatDate } from "../services/blockchain";

/** Bidder view: every bid this account placed and how it is progressing. */
export default function MyBids({ wallet, refreshKey }) {
  const { contract, account } = wallet;
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const bids = await contract.getBidsByBidder(account);
      const list = await Promise.all(
        bids.map(async (b) => {
          const t = await contract.getTender(b.tenderId);
          const org = await contract.getAccount(t.organisation);
          let outcome = "In progress";
          if (Number(t.status) === 1) outcome = t.winningBidId === b.bidId ? "Won" : "Not selected";
          return { bid: b, tender: t, orgName: org.name, outcome };
        })
      );
      if (!cancelled) setRows(list.sort((a, b) => Number(b.bid.timeStamp) - Number(a.bid.timeStamp)));
    })().catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [contract, account, refreshKey]);

  if (error) return <div className="alert error">{error}</div>;
  if (!rows) return <p className="muted">Loading your bids…</p>;
  if (rows.length === 0) return <section className="card empty">You have not placed any bids yet.</section>;

  return (
    <section className="card flush">
      <table className="table">
        <thead>
          <tr>
            <th>Tender</th>
            <th>Organisation</th>
            <th>Your amount</th>
            <th>Proposal</th>
            <th>Placed</th>
            <th>Bid status</th>
            <th>Tender outcome</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ bid, tender, orgName, outcome }) => {
            const status = BID_STATUS[Number(bid.status)];
            return (
              <tr key={bid.bidId}>
                <td><strong>{tender.tenderName}</strong></td>
                <td>{orgName}</td>
                <td>{bid.bidAmount.toString()}</td>
                <td className="desc">{bid.proposal}</td>
                <td className="nowrap">{formatDate(bid.timeStamp)}</td>
                <td><span className={`pill ${status.toLowerCase()}`}>{status}</span></td>
                <td>
                  <span className={`pill ${outcome === "Won" ? "accepted" : outcome === "Not selected" ? "closed" : "wait"}`}>
                    {outcome}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
