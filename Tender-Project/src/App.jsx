import React, { useCallback, useEffect, useState } from "react";
import Home from "./components/Home";
import Register from "./components/Register";
import Dashboard from "./components/Dashboard";
import { connect, errorMessage, ROLE } from "./services/blockchain";

export default function App() {
  const [wallet, setWallet] = useState(null); // { account, contract, provider }
  const [profile, setProfile] = useState(null); // on-chain Account struct
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);

  const loadProfile = useCallback(async (w) => {
    const p = await w.contract.getAccount(w.account);
    setProfile({
      name: p.name,
      emailId: p.emailId,
      phoneNumber: p.phoneNumber,
      username: p.username,
      role: Number(p.role),
    });
  }, []);

  const handleConnect = useCallback(async () => {
    setConnecting(true);
    setError("");
    try {
      const w = await connect();
      setWallet(w);
      await loadProfile(w);
    } catch (err) {
      console.error(err);
      setWallet(null);
      setProfile(null);
      setError(errorMessage(err));
    } finally {
      setConnecting(false);
    }
  }, [loadProfile]);

  // Re-connect silently if MetaMask already authorised this site.
  useEffect(() => {
    if (!window.ethereum) return;
    window.ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => accounts.length && handleConnect())
      .catch(() => {});
  }, [handleConnect]);

  // Follow account / network switches in MetaMask.
  useEffect(() => {
    if (!window.ethereum?.on) return;
    const onAccounts = (accounts) => (accounts.length ? handleConnect() : (setWallet(null), setProfile(null)));
    const onChain = () => window.location.reload();
    window.ethereum.on("accountsChanged", onAccounts);
    window.ethereum.on("chainChanged", onChain);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccounts);
      window.ethereum.removeListener("chainChanged", onChain);
    };
  }, [handleConnect]);

  let page;
  if (!wallet || !profile) {
    page = <Home onConnect={handleConnect} connecting={connecting} />;
  } else if (profile.role === ROLE.None) {
    page = <Register contract={wallet.contract} account={wallet.account} onRegistered={() => loadProfile(wallet)} />;
  } else {
    page = <Dashboard wallet={wallet} profile={profile} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">⛓</span> TenderChain
        </div>
        {wallet && (
          <div className="account" title={wallet.account}>
            {profile?.role === ROLE.Organisation && <span className="tag org">Organisation</span>}
            {profile?.role === ROLE.Bidder && <span className="tag bidder">Bidder</span>}
            <span className="mono">
              {wallet.account.slice(0, 6)}…{wallet.account.slice(-4)}
            </span>
          </div>
        )}
      </header>
      {error && (
        <div className="alert error container">
          {error}
          <button className="link" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}
      <main className="container">{page}</main>
      <footer className="footer">Designed by Aliya Shaikh and Zoya Arief</footer>
    </div>
  );
}
