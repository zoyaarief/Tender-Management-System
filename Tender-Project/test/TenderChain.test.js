const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

const HOUR = 60 * 60;
const Status = { Open: 0n, Closed: 1n };
const BidStatus = { Processing: 0n, Accepted: 1n, Negotiating: 2n, Rejected: 3n };
const ZERO = ethers.ZeroHash;

describe("TenderChain", function () {
  async function registeredFixture() {
    const [org, org2, alice, bob, stranger] = await ethers.getSigners();
    const c = await ethers.deployContract("TenderChain");
    await c.connect(org).createOrganisation("City Council", "council@example.com", "0123456789", "council");
    await c.connect(org2).createOrganisation("University", "uni@example.com", "0987654321", "uni");
    await c.connect(alice).createBidder("Alice Builders", "alice@example.com", "111", "alice");
    await c.connect(bob).createBidder("Bob Construction", "bob@example.com", "222", "bob");
    return { c, org, org2, alice, bob, stranger };
  }

  async function tenderFixture() {
    const f = await registeredFixture();
    const now = await time.latest();
    await f.c.connect(f.org).createTender("Library", "Build a library", now, now + HOUR);
    const tenderId = await f.c.generateForTender("Library", f.org.address);
    return { ...f, tenderId, closing: now + HOUR };
  }

  async function biddedFixture() {
    const f = await tenderFixture();
    await f.c.connect(f.alice).createBid(f.tenderId, 900, "Alice proposal");
    await f.c.connect(f.bob).createBid(f.tenderId, 700, "Bob proposal");
    const aliceBid = await f.c.generateForBid(f.tenderId, f.alice.address);
    const bobBid = await f.c.generateForBid(f.tenderId, f.bob.address);
    return { ...f, aliceBid, bobBid };
  }

  describe("registration", function () {
    it("registers organisations and bidders with roles", async function () {
      const { c, org, alice } = await loadFixture(registeredFixture);
      expect((await c.getAccount(org.address)).role).to.equal(1n);
      expect((await c.getAccount(alice.address)).role).to.equal(2n);
      expect(await c.organisationCount()).to.equal(2n);
      expect(await c.bidderCount()).to.equal(2n);
    });

    it("emits OrganisationAdded and BidderAdded", async function () {
      const [, , , , , x, y] = await ethers.getSigners();
      const c = await ethers.deployContract("TenderChain");
      await expect(c.connect(x).createOrganisation("Org", "e", "p", "orgx"))
        .to.emit(c, "OrganisationAdded").withArgs(x.address, "Org", "e", "p", "orgx");
      await expect(c.connect(y).createBidder("Bid", "e", "p", "bidy"))
        .to.emit(c, "BidderAdded").withArgs(y.address, "Bid", "e", "p", "bidy");
    });

    it("rejects double registration and duplicate usernames", async function () {
      const { c, org, alice, stranger } = await loadFixture(registeredFixture);
      await expect(c.connect(org).createBidder("x", "e", "p", "new")).to.be.revertedWith("Account already registered");
      await expect(c.connect(alice).createOrganisation("x", "e", "p", "new")).to.be.revertedWith("Account already registered");
      await expect(c.connect(stranger).createBidder("x", "e", "p", "alice")).to.be.revertedWith("Username already taken");
      await expect(c.connect(stranger).createBidder("", "e", "p", "s")).to.be.revertedWith("Name required");
    });
  });

  describe("tenders", function () {
    it("creates a tender with a hashed id", async function () {
      const { c, org, tenderId, closing } = await loadFixture(tenderFixture);
      const t = await c.getTender(tenderId);
      expect(t.tenderName).to.equal("Library");
      expect(t.organisation).to.equal(org.address);
      expect(t.bidSubmissionClosingDate).to.equal(BigInt(closing));
      expect(t.status).to.equal(Status.Open);
      expect(t.winningBidId).to.equal(ZERO);
      expect(await c.tenderCount()).to.equal(1n);
      expect((await c.getTendersByOrganisation(org.address)).length).to.equal(1);
    });

    it("only lets organisations create tenders", async function () {
      const { c, alice, stranger } = await loadFixture(tenderFixture);
      const now = await time.latest();
      await expect(c.connect(alice).createTender("X", "", now, now + HOUR)).to.be.revertedWith("Only registered tender organisations");
      await expect(c.connect(stranger).createTender("X", "", now, now + HOUR)).to.be.revertedWith("Only registered tender organisations");
    });

    it("validates names and dates, and rejects duplicates", async function () {
      const { c, org, org2 } = await loadFixture(tenderFixture);
      const now = await time.latest();
      await expect(c.connect(org).createTender("Library", "", now, now + HOUR)).to.be.revertedWith("Tender already exists");
      await expect(c.connect(org).createTender("", "", now, now + HOUR)).to.be.revertedWith("Tender name required");
      await expect(c.connect(org).createTender("A", "", now + HOUR, now)).to.be.revertedWith("Closing date must be after opening date");
      await expect(c.connect(org).createTender("A", "", now - 2 * HOUR, now - HOUR)).to.be.revertedWith("Closing date must be in the future");
      // same name from another organisation is a different tender
      await expect(c.connect(org2).createTender("Library", "", now, now + HOUR)).to.emit(c, "TenderAdded");
      expect(await c.tenderCount()).to.equal(2n);
    });
  });

  describe("bids", function () {
    it("places a bid inside the bidding window", async function () {
      const { c, alice, tenderId } = await loadFixture(tenderFixture);
      const bidId = await c.generateForBid(tenderId, alice.address);
      await expect(c.connect(alice).createBid(tenderId, 500, "proposal"))
        .to.emit(c, "BidAdded");
      const b = await c.getBid(bidId);
      expect(b.bidAmount).to.equal(500n);
      expect(b.proposal).to.equal("proposal");
      expect(b.status).to.equal(BidStatus.Processing);
      expect((await c.getTender(tenderId)).bidCount).to.equal(1n);
      expect((await c.getBidsByBidder(alice.address)).length).to.equal(1);
    });

    it("allows only one bid per bidder per tender", async function () {
      const { c, alice, tenderId } = await loadFixture(biddedFixture);
      await expect(c.connect(alice).createBid(tenderId, 100, "again")).to.be.revertedWith("Only one bid can be placed by a bidder");
    });

    it("only lets registered bidders bid", async function () {
      const { c, org, stranger, tenderId } = await loadFixture(tenderFixture);
      await expect(c.connect(org).createBid(tenderId, 1, "")).to.be.revertedWith("Only registered bidders");
      await expect(c.connect(stranger).createBid(tenderId, 1, "")).to.be.revertedWith("Only registered bidders");
    });

    it("enforces opening date, closing date, amount and tender existence", async function () {
      const { c, org, alice, bob, tenderId } = await loadFixture(tenderFixture);
      const now = await time.latest();
      await c.connect(org).createTender("Future", "", now + HOUR, now + 2 * HOUR);
      const futureId = await c.generateForTender("Future", org.address);

      await expect(c.connect(alice).createBid(futureId, 1, "")).to.be.revertedWith("Bidding has not opened yet");
      await expect(c.connect(alice).createBid(tenderId, 0, "")).to.be.revertedWith("Bid amount must be greater than zero");
      await expect(c.connect(alice).createBid(ethers.id("nope"), 1, "")).to.be.revertedWith("Tender does not exist");

      await time.increase(HOUR);
      await expect(c.connect(bob).createBid(tenderId, 1, "")).to.be.revertedWith("Sorry, the bidding period is over");
      await expect(c.connect(bob).createBid(futureId, 1, "")).to.emit(c, "BidAdded");
    });
  });

  describe("evaluation", function () {
    it("lets the tender's organisation approve, negotiate and reject bids", async function () {
      const { c, org, tenderId, aliceBid, bobBid } = await loadFixture(biddedFixture);
      await expect(c.connect(org).negotiateBid(aliceBid)).to.emit(c, "BidStatusChanged").withArgs(tenderId, aliceBid, BidStatus.Negotiating);
      await expect(c.connect(org).approveBid(aliceBid)).to.emit(c, "BidStatusChanged").withArgs(tenderId, aliceBid, BidStatus.Accepted);
      await expect(c.connect(org).rejectBid(bobBid)).to.emit(c, "BidStatusChanged").withArgs(tenderId, bobBid, BidStatus.Rejected);
      expect((await c.getBid(aliceBid)).status).to.equal(BidStatus.Accepted);
      expect((await c.getBid(bobBid)).status).to.equal(BidStatus.Rejected);
    });

    it("blocks anyone else from changing bid status", async function () {
      const { c, org2, alice, bob, aliceBid, bobBid } = await loadFixture(biddedFixture);
      await expect(c.connect(org2).approveBid(aliceBid)).to.be.revertedWith("Only the tender's organisation");
      await expect(c.connect(alice).approveBid(aliceBid)).to.be.revertedWith("Only the tender's organisation");
      await expect(c.connect(alice).rejectBid(bobBid)).to.be.revertedWith("Only the tender's organisation");
      await expect(c.connect(bob).selectWinner(bobBid)).to.be.revertedWith("Only the tender's organisation");
      await expect(c.connect(bob).approveBid(ethers.id("nope"))).to.be.revertedWith("Bid does not exist");
    });

    it("ends the tender with a winner after bidding closes", async function () {
      const { c, org, bob, tenderId, aliceBid, bobBid } = await loadFixture(biddedFixture);
      await expect(c.connect(org).selectWinner(bobBid)).to.be.revertedWith("Bidding is still open");

      await c.connect(org).rejectBid(aliceBid);
      await time.increase(HOUR);
      await expect(c.connect(org).selectWinner(aliceBid)).to.be.revertedWith("Cannot select a rejected bid");

      await expect(c.connect(org).selectWinner(bobBid)).to.emit(c, "TenderClosed").withArgs(tenderId, bobBid, bob.address);
      const t = await c.getTender(tenderId);
      expect(t.status).to.equal(Status.Closed);
      expect(t.winningBidId).to.equal(bobBid);
      expect((await c.getBid(bobBid)).status).to.equal(BidStatus.Accepted);

      // closed tenders are frozen
      await expect(c.connect(org).approveBid(aliceBid)).to.be.revertedWith("Tender is closed");
      await expect(c.connect(org).closeTenderWithoutWinner(tenderId)).to.be.revertedWith("Tender is closed");
    });

    it("ends the tender without a winner", async function () {
      const { c, org, alice, tenderId } = await loadFixture(biddedFixture);
      await expect(c.connect(alice).closeTenderWithoutWinner(tenderId)).to.be.revertedWith("Only the tender's organisation");
      await expect(c.connect(org).closeTenderWithoutWinner(tenderId))
        .to.emit(c, "TenderClosed").withArgs(tenderId, ZERO, ethers.ZeroAddress);
      const t = await c.getTender(tenderId);
      expect(t.status).to.equal(Status.Closed);
      expect(t.winningBidId).to.equal(ZERO);
      await expect(c.connect(alice).createBid(tenderId, 1, "")).to.be.reverted;
    });

    it("lists tenders and bids", async function () {
      const { c, tenderId } = await loadFixture(biddedFixture);
      expect((await c.getAllTenders()).map((t) => t.tenderName)).to.deep.equal(["Library"]);
      expect((await c.getBidsForTender(tenderId)).map((b) => b.bidAmount)).to.deep.equal([900n, 700n]);
    });
  });
});
