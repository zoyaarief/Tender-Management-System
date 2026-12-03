import React from "react";

export default function Home({ onConnect, connecting }) {
  return (
    <section className="card hero">
      <h1>Welcome to TenderChain</h1>
      <p>
        Your one-stop decentralised solution to tender management. Organisations publish tenders, bidders place bids,
        and every step from tender creation to the selection of the winner is recorded permanently on the Ethereum
        blockchain.
      </p>
      <p className="tagline">
        All the transparency <em>with zero risk.</em>
      </p>
      <button className="btn primary" onClick={onConnect} disabled={connecting}>
        {connecting ? "Connecting…" : "Log in with MetaMask"}
      </button>
      <p className="muted small">
        Your Ethereum address is your identity: no passwords are stored. New users are asked to sign up after connecting.
      </p>
    </section>
  );
}
