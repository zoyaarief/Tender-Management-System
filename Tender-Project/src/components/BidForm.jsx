import React, { useState } from "react";
import { errorMessage, formatDate } from "../services/blockchain";

export default function BidForm({ contract, tender, onPlaced }) {
  const [amount, setAmount] = useState("");
  const [proposal, setProposal] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!/^\d+$/.test(amount) || BigInt(amount) === 0n) return setError("Enter a whole-number bid amount greater than zero.");
    setBusy(true);
    try {
      const tx = await contract.createBid(tender.tenderId, BigInt(amount), proposal.trim());
      await tx.wait();
      onPlaced();
    } catch (err) {
      console.error(err);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form inline-form">
      <h4>Place a bid on “{tender.tenderName}”</h4>
      <p className="muted small">
        Bids close {formatDate(tender.bidSubmissionClosingDate)}. You can place only one bid on this tender.
      </p>
      <label>
        Bid amount
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder="e.g. 250000" required />
      </label>
      <label>
        Bid proposal
        <textarea value={proposal} onChange={(e) => setProposal(e.target.value)} rows={3} required
          placeholder="Describe what you will deliver, timelines, terms…" />
      </label>
      <label className="check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />I agree to submit this bid
        to the blockchain, permanently.
      </label>
      <p className="warning small">Bids once submitted to the blockchain are immutable.</p>
      {error && <div className="alert error">{error}</div>}
      <button className="btn primary" disabled={busy || !agree}>
        {busy ? "Waiting for confirmation…" : "Submit bid"}
      </button>
    </form>
  );
}
