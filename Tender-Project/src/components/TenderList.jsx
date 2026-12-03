import React, { useEffect, useState } from "react";
import BidForm from "./BidForm";
import TenderBids from "./TenderBids";
import { NO_WINNER, errorMessage, formatDate, shortHex, tenderPhase } from "../services/blockchain";

export default function TenderList({ wallet, isOrg, refreshKey, onChange }) {
  const { contract, account } = wallet;
  const [tenders, setTenders] = useState(null);
  const [names, setNames] = useState({}); // address -> display name
  const [winners, setWinners] = useState({}); // tenderId -> { name, amount }
  const [myBidTenders, setMyBidTenders] = useState(new Set());
  const [open, setOpen] = useState(null); // expanded tenderId
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = isOrg ? await contract.getTendersByOrganisation(account) : await contract.getAllTenders();
      const sorted = [...list].sort((a, b) => Number(b.createdAt) - Number(a.createdAt));

      const winnerEntries = await Promise.all(
        sorted
          .filter((t) => t.winningBidId !== NO_WINNER)
          .map(async (t) => {
            const bid = await contract.getBid(t.winningBidId);
            return [t.tenderId, { bidder: bid.bidder, amount: bid.bidAmount }];
          })
      );

      const addresses = new Set([...sorted.map((t) => t.organisation), ...winnerEntries.map(([, w]) => w.bidder)]);
      const nameEntries = await Promise.all(
        [...addresses].map(async (a) => [a, (await contract.getAccount(a)).name])
      );

      const mine = isOrg ? [] : await contract.getBidsByBidder(account);

      if (cancelled) return;
      setTenders(sorted);
      setWinners(Object.fromEntries(winnerEntries));
      setNames(Object.fromEntries(nameEntries));
      setMyBidTenders(new Set(mine.map((b) => b.tenderId)));
      setError("");
    })().catch((err) => {
      console.error(err);
      if (!cancelled) setError(errorMessage(err));
    });
    return () => {
      cancelled = true;
    };
  }, [contract, account, isOrg, refreshKey]);

  if (error) return <div className="alert error">{error}</div>;
  if (!tenders) return <p className="muted">Loading tenders from the blockchain…</p>;
  if (tenders.length === 0) {
    return (
      <section className="card empty">
        {isOrg ? "You have not published any tenders yet. Use “Create Tender” to publish one." : "No tenders have been published yet."}
      </section>
    );
  }

  const now = Date.now() / 1000;

  return (
    <section className="card flush">
      <table className="table">
        <thead>
          <tr>
            <th>Tender ID</th>
            <th>Tender</th>
            {!isOrg && <th>Organisation</th>}
            <th>Bid opening</th>
            <th>Bid closing</th>
            <th>Status</th>
            <th>Bids</th>
            <th>Winner</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {tenders.map((t) => {
            const id = t.tenderId;
            const phase = tenderPhase(t, now);
            const canBid =
              !isOrg &&
              Number(t.status) === 0 &&
              now >= Number(t.bidOpeningDate) &&
              now < Number(t.bidSubmissionClosingDate) &&
              !myBidTenders.has(id);
            const winner = winners[id];
            return (
              <React.Fragment key={id}>
                <tr className={open === id ? "selected" : ""}>
                  <td className="mono" title={id}>
                    {shortHex(id)}
                  </td>
                  <td>
                    <strong>{t.tenderName}</strong>
                    <div className="muted small desc">{t.tenderDescription}</div>
                  </td>
                  {!isOrg && <td>{names[t.organisation]}</td>}
                  <td className="nowrap">{formatDate(t.bidOpeningDate)}</td>
                  <td className="nowrap">{formatDate(t.bidSubmissionClosingDate)}</td>
                  <td>
                    <span className={`pill ${phase.startsWith("Closed") ? "closed" : phase === "Accepting bids" ? "open" : "wait"}`}>
                      {phase}
                    </span>
                  </td>
                  <td>{Number(t.bidCount)}</td>
                  <td>{winner ? `${names[winner.bidder]} (${winner.amount})` : "None"}</td>
                  <td className="nowrap">
                    {isOrg && (
                      <button className="btn small" onClick={() => setOpen(open === id ? null : id)}>
                        {open === id ? "Hide bids" : "View bids"}
                      </button>
                    )}
                    {!isOrg && canBid && (
                      <button className="btn small primary" onClick={() => setOpen(open === id ? null : id)}>
                        {open === id ? "Cancel" : "Bid now"}
                      </button>
                    )}
                    {!isOrg && myBidTenders.has(id) && <span className="muted small">You bid</span>}
                  </td>
                </tr>
                {open === id && (
                  <tr className="expanded">
                    <td colSpan={isOrg ? 8 : 9}>
                      {isOrg ? (
                        <TenderBids contract={contract} tender={t} onChange={onChange} />
                      ) : (
                        <BidForm
                          contract={contract}
                          tender={t}
                          onPlaced={() => {
                            setOpen(null);
                            onChange();
                          }}
                        />
                      )}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
