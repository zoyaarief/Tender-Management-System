import React, { useCallback, useEffect, useState } from "react";
import TenderForm from "./TenderForm";
import TenderList from "./TenderList";
import MyBids from "./MyBids";
import History from "./History";
import { ROLE } from "../services/blockchain";

export default function Dashboard({ wallet, profile }) {
  const isOrg = profile.role === ROLE.Organisation;
  const tabs = isOrg
    ? [
        ["tenders", "My Tenders"],
        ["create", "Create Tender"],
        ["history", "Tender History"],
      ]
    : [
        ["tenders", "All Tenders"],
        ["bids", "My Bids"],
        ["history", "Tender History"],
      ];

  const [tab, setTab] = useState("tenders");
  const [stats, setStats] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    const { contract, account } = wallet;
    (async () => {
      const [all, mine, bids] = await Promise.all([
        contract.tenderCount(),
        isOrg ? contract.getTendersByOrganisation(account) : Promise.resolve([]),
        isOrg ? Promise.resolve([]) : contract.getBidsByBidder(account),
      ]);
      setStats({ all: Number(all), mine: mine.length, bids: bids.length });
    })().catch(console.error);
  }, [wallet, isOrg, refreshKey]);

  return (
    <div>
      <section className="welcome">
        <div>
          <h2>Dashboard</h2>
          <p className="muted">
            Welcome, <strong>{profile.name}</strong> (@{profile.username})
          </p>
        </div>
        {stats && (
          <div className="stats">
            <div className="stat">
              <span className="num">{stats.all}</span>
              <span>Tenders on TenderChain</span>
            </div>
            <div className="stat">
              <span className="num">{isOrg ? stats.mine : stats.bids}</span>
              <span>{isOrg ? "Published by you" : "Bids placed"}</span>
            </div>
          </div>
        )}
      </section>

      <nav className="tabs">
        {tabs.map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
        <button className="refresh" onClick={refresh} title="Reload from the blockchain">
          ↻ Refresh
        </button>
      </nav>

      {tab === "tenders" && <TenderList wallet={wallet} isOrg={isOrg} refreshKey={refreshKey} onChange={refresh} />}
      {tab === "create" && isOrg && (
        <TenderForm
          contract={wallet.contract}
          onCreated={() => {
            refresh();
            setTab("tenders");
          }}
        />
      )}
      {tab === "bids" && !isOrg && <MyBids wallet={wallet} refreshKey={refreshKey} />}
      {tab === "history" && <History wallet={wallet} refreshKey={refreshKey} />}
    </div>
  );
}
