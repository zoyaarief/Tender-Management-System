import React, { useState } from "react";
import { errorMessage, toInputValue, toUnix } from "../services/blockchain";

export default function TenderForm({ contract, onCreated }) {
  const now = new Date();
  const [form, setForm] = useState({
    tenderName: "",
    tenderDescription: "",
    bidOpeningDate: toInputValue(now),
    bidClosingDate: toInputValue(new Date(now.getTime() + 24 * 60 * 60 * 1000)),
    agree: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (e) =>
    setForm({ ...form, [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    const opening = toUnix(form.bidOpeningDate);
    const closing = toUnix(form.bidClosingDate);
    if (closing <= opening) return setError("The bid closing date must be after the bid opening date.");
    if (closing <= Date.now() / 1000) return setError("The bid closing date must be in the future.");

    setBusy(true);
    try {
      const tx = await contract.createTender(form.tenderName.trim(), form.tenderDescription.trim(), opening, closing);
      await tx.wait();
      onCreated();
    } catch (err) {
      console.error(err);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h3>Create a Tender</h3>
      <form onSubmit={submit} className="form">
        <label>
          Tender name
          <input name="tenderName" value={form.tenderName} onChange={update} required />
        </label>
        <div className="row">
          <label>
            Bid opening date
            <input type="datetime-local" name="bidOpeningDate" value={form.bidOpeningDate} onChange={update} required />
          </label>
          <label>
            Bid closing date
            <input type="datetime-local" name="bidClosingDate" value={form.bidClosingDate} onChange={update} required />
          </label>
        </div>
        <label>
          Tender description
          <textarea name="tenderDescription" value={form.tenderDescription} onChange={update} rows={4} required />
        </label>
        <label className="check">
          <input type="checkbox" name="agree" checked={form.agree} onChange={update} required />I agree to submit this
          tender to the blockchain, permanently.
        </label>
        <p className="warning small">Tenders once submitted to the blockchain are immutable.</p>
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary" disabled={busy || !form.agree}>
          {busy ? "Waiting for confirmation…" : "Submit tender"}
        </button>
      </form>
    </section>
  );
}
