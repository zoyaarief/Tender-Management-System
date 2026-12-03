import React, { useState } from "react";
import { errorMessage } from "../services/blockchain";

export default function Register({ contract, account, onRegistered }) {
  const [role, setRole] = useState("organisation");
  const [form, setForm] = useState({ name: "", emailId: "", phoneNumber: "", username: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const fn = role === "organisation" ? contract.createOrganisation : contract.createBidder;
      const tx = await fn(form.name.trim(), form.emailId.trim(), form.phoneNumber.trim(), form.username.trim());
      await tx.wait();
      await onRegistered();
    } catch (err) {
      console.error(err);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card narrow">
      <h2>Create an Account</h2>
      <p className="muted">
        Register <span className="mono">{account}</span> on TenderChain.
      </p>

      <div className="segmented">
        <button className={role === "organisation" ? "active" : ""} onClick={() => setRole("organisation")} type="button">
          Tender Organisation
        </button>
        <button className={role === "bidder" ? "active" : ""} onClick={() => setRole("bidder")} type="button">
          Bidder
        </button>
      </div>
      <p className="muted small">
        {role === "organisation"
          ? "An organisation that wants to source products or services by publishing tenders."
          : "A person or organisation that wants to bid to supply to tender organisations."}
      </p>

      <form onSubmit={submit} className="form">
        <label>
          {role === "organisation" ? "Organisation name" : "Bidder / company name"}
          <input name="name" value={form.name} onChange={update} required />
        </label>
        <label>
          Email
          <input name="emailId" type="email" value={form.emailId} onChange={update} required />
        </label>
        <label>
          Username
          <input name="username" value={form.username} onChange={update} required pattern="[A-Za-z0-9_.\-]{3,32}"
            title="3–32 letters, numbers, dots, dashes or underscores" />
        </label>
        <label>
          Phone number
          <input name="phoneNumber" type="tel" value={form.phoneNumber} onChange={update} required />
        </label>
        <p className="warning small">Registration is stored on the blockchain and cannot be changed later.</p>
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Waiting for confirmation…" : `Register as ${role === "organisation" ? "organisation" : "bidder"}`}
        </button>
      </form>
    </section>
  );
}
