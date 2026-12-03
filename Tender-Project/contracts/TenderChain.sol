// SPDX-License-Identifier: ISC
pragma solidity ^0.8.24;

/// @title TenderChain - Smart e-Procurement and Tender Management
/// @notice Tender organisations register, publish tenders with a bid opening
///         and closing date, and evaluate the bids they receive. Bidders
///         register, view all tenders and place one bid per tender inside
///         the bidding window. A tender ends either with a winner or without
///         one, and every step is recorded on-chain as an event.
contract TenderChain {
    enum TenderStatus {
        Open,
        Closed
    }

    enum BidStatus {
        Processing,
        Accepted,
        Negotiating,
        Rejected
    }

    enum Role {
        None,
        Organisation,
        Bidder
    }

    struct Account {
        address account;
        string name; // organisation name
        string emailId;
        string phoneNumber;
        string username;
        Role role;
    }

    struct Tender {
        bytes32 tenderId;
        address organisation;
        string tenderName;
        string tenderDescription;
        uint256 bidOpeningDate; // unix seconds
        uint256 bidSubmissionClosingDate; // unix seconds
        TenderStatus status;
        bytes32 winningBidId; // zero when there is no winner
        uint256 bidCount;
        uint256 createdAt;
    }

    struct Bid {
        bytes32 bidId;
        bytes32 tenderId;
        address bidder;
        uint256 bidAmount;
        string proposal;
        uint256 timeStamp;
        BidStatus status;
    }

    uint256 public organisationCount;
    uint256 public bidderCount;

    mapping(address => Account) private accounts;
    mapping(bytes32 => bool) private usernameTaken;

    mapping(bytes32 => Tender) private tenders;
    bytes32[] private tenderIds;
    mapping(address => bytes32[]) private organisationTenderIds;

    mapping(bytes32 => Bid) private bids;
    mapping(bytes32 => bytes32[]) private tenderBidIds;
    mapping(address => bytes32[]) private bidderBidIds;

    event OrganisationAdded(address indexed organisation, string organisationName, string emailId, string phoneNumber, string username);
    event BidderAdded(address indexed bidder, string organisationName, string emailId, string phoneNumber, string username);
    event TenderAdded(
        address indexed organisation,
        bytes32 indexed tenderId,
        string tenderName,
        uint256 bidOpeningDate,
        uint256 bidSubmissionClosingDate,
        string tenderDescription
    );
    event BidAdded(address indexed bidder, bytes32 indexed tenderId, bytes32 indexed bidId, uint256 bidAmount, uint256 timeStamp);
    event BidStatusChanged(bytes32 indexed tenderId, bytes32 indexed bidId, BidStatus status);
    event TenderClosed(bytes32 indexed tenderId, bytes32 winningBidId, address winner);

    // ------------------------------------------------------------------ modifiers

    modifier notRegistered() {
        require(accounts[msg.sender].role == Role.None, "Account already registered");
        _;
    }

    modifier onlyOrganisation() {
        require(accounts[msg.sender].role == Role.Organisation, "Only registered tender organisations");
        _;
    }

    modifier onlyBidder() {
        require(accounts[msg.sender].role == Role.Bidder, "Only registered bidders");
        _;
    }

    modifier tenderExists(bytes32 tenderId) {
        require(tenders[tenderId].organisation != address(0), "Tender does not exist");
        _;
    }

    /// @dev The caller must be the organisation that published the bid's tender,
    ///      and the tender must still be open.
    modifier onlyTenderOwnerOfBid(bytes32 bidId) {
        Bid storage b = bids[bidId];
        require(b.bidder != address(0), "Bid does not exist");
        Tender storage t = tenders[b.tenderId];
        require(t.organisation == msg.sender, "Only the tender's organisation");
        require(t.status == TenderStatus.Open, "Tender is closed");
        _;
    }

    // ------------------------------------------------------------- registration

    function createOrganisation(
        string calldata organisationName,
        string calldata emailId,
        string calldata phoneNumber,
        string calldata username
    ) external notRegistered {
        _register(Role.Organisation, organisationName, emailId, phoneNumber, username);
        organisationCount++;
        emit OrganisationAdded(msg.sender, organisationName, emailId, phoneNumber, username);
    }

    function createBidder(
        string calldata organisationName,
        string calldata emailId,
        string calldata phoneNumber,
        string calldata username
    ) external notRegistered {
        _register(Role.Bidder, organisationName, emailId, phoneNumber, username);
        bidderCount++;
        emit BidderAdded(msg.sender, organisationName, emailId, phoneNumber, username);
    }

    function _register(
        Role role,
        string calldata name,
        string calldata emailId,
        string calldata phoneNumber,
        string calldata username
    ) private {
        require(bytes(name).length > 0, "Name required");
        require(bytes(username).length > 0, "Username required");
        bytes32 key = keccak256(bytes(username));
        require(!usernameTaken[key], "Username already taken");
        usernameTaken[key] = true;

        accounts[msg.sender] = Account({
            account: msg.sender,
            name: name,
            emailId: emailId,
            phoneNumber: phoneNumber,
            username: username,
            role: role
        });
    }

    // ------------------------------------------------------------------ tenders

    function generateForTender(string memory tenderName, address organisation) public pure returns (bytes32) {
        return keccak256(abi.encode(tenderName, organisation));
    }

    function generateForBid(bytes32 tenderId, address bidder) public pure returns (bytes32) {
        return keccak256(abi.encode(tenderId, bidder));
    }

    function createTender(
        string calldata tenderName,
        string calldata tenderDescription,
        uint256 bidOpeningDate,
        uint256 bidSubmissionClosingDate
    ) external onlyOrganisation returns (bytes32 tenderId) {
        require(bytes(tenderName).length > 0, "Tender name required");
        require(bidSubmissionClosingDate > bidOpeningDate, "Closing date must be after opening date");
        require(bidSubmissionClosingDate > block.timestamp, "Closing date must be in the future");

        tenderId = generateForTender(tenderName, msg.sender);
        require(tenders[tenderId].organisation == address(0), "Tender already exists");

        Tender storage t = tenders[tenderId];
        t.tenderId = tenderId;
        t.organisation = msg.sender;
        t.tenderName = tenderName;
        t.tenderDescription = tenderDescription;
        t.bidOpeningDate = bidOpeningDate;
        t.bidSubmissionClosingDate = bidSubmissionClosingDate;
        t.status = TenderStatus.Open;
        t.createdAt = block.timestamp;

        tenderIds.push(tenderId);
        organisationTenderIds[msg.sender].push(tenderId);

        emit TenderAdded(msg.sender, tenderId, tenderName, bidOpeningDate, bidSubmissionClosingDate, tenderDescription);
    }

    // --------------------------------------------------------------------- bids

    function createBid(
        bytes32 tenderId,
        uint256 bidAmount,
        string calldata proposal
    ) external onlyBidder tenderExists(tenderId) returns (bytes32 bidId) {
        Tender storage t = tenders[tenderId];
        require(t.status == TenderStatus.Open, "Tender is closed");
        require(block.timestamp >= t.bidOpeningDate, "Bidding has not opened yet");
        require(block.timestamp < t.bidSubmissionClosingDate, "Sorry, the bidding period is over");
        require(bidAmount > 0, "Bid amount must be greater than zero");

        bidId = generateForBid(tenderId, msg.sender);
        require(bids[bidId].bidder == address(0), "Only one bid can be placed by a bidder");

        bids[bidId] = Bid({
            bidId: bidId,
            tenderId: tenderId,
            bidder: msg.sender,
            bidAmount: bidAmount,
            proposal: proposal,
            timeStamp: block.timestamp,
            status: BidStatus.Processing
        });
        tenderBidIds[tenderId].push(bidId);
        bidderBidIds[msg.sender].push(bidId);
        t.bidCount++;

        emit BidAdded(msg.sender, tenderId, bidId, bidAmount, block.timestamp);
    }

    // ------------------------------------------------------- bid status changes

    function approveBid(bytes32 bidId) external onlyTenderOwnerOfBid(bidId) {
        _setBidStatus(bidId, BidStatus.Accepted);
    }

    function rejectBid(bytes32 bidId) external onlyTenderOwnerOfBid(bidId) {
        _setBidStatus(bidId, BidStatus.Rejected);
    }

    function negotiateBid(bytes32 bidId) external onlyTenderOwnerOfBid(bidId) {
        _setBidStatus(bidId, BidStatus.Negotiating);
    }

    /// @notice Award the tender to a bid. Only after bidding has closed,
    ///         and never to a rejected bid. This closes the tender.
    function selectWinner(bytes32 bidId) external onlyTenderOwnerOfBid(bidId) {
        Bid storage b = bids[bidId];
        Tender storage t = tenders[b.tenderId];
        require(block.timestamp >= t.bidSubmissionClosingDate, "Bidding is still open");
        require(b.status != BidStatus.Rejected, "Cannot select a rejected bid");

        _setBidStatus(bidId, BidStatus.Accepted);
        t.status = TenderStatus.Closed;
        t.winningBidId = bidId;
        emit TenderClosed(t.tenderId, bidId, b.bidder);
    }

    /// @notice End a tender without a winner.
    function closeTenderWithoutWinner(bytes32 tenderId) external tenderExists(tenderId) {
        Tender storage t = tenders[tenderId];
        require(t.organisation == msg.sender, "Only the tender's organisation");
        require(t.status == TenderStatus.Open, "Tender is closed");
        t.status = TenderStatus.Closed;
        emit TenderClosed(tenderId, bytes32(0), address(0));
    }

    function _setBidStatus(bytes32 bidId, BidStatus status) private {
        bids[bidId].status = status;
        emit BidStatusChanged(bids[bidId].tenderId, bidId, status);
    }

    // -------------------------------------------------------------------- views

    function getAccount(address who) external view returns (Account memory) {
        return accounts[who];
    }

    function tenderCount() external view returns (uint256) {
        return tenderIds.length;
    }

    function getTender(bytes32 tenderId) external view tenderExists(tenderId) returns (Tender memory) {
        return tenders[tenderId];
    }

    function getAllTenders() external view returns (Tender[] memory list) {
        list = new Tender[](tenderIds.length);
        for (uint256 i = 0; i < tenderIds.length; i++) list[i] = tenders[tenderIds[i]];
    }

    function getTendersByOrganisation(address organisation) external view returns (Tender[] memory list) {
        bytes32[] storage ids = organisationTenderIds[organisation];
        list = new Tender[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) list[i] = tenders[ids[i]];
    }

    function getBid(bytes32 bidId) external view returns (Bid memory) {
        require(bids[bidId].bidder != address(0), "Bid does not exist");
        return bids[bidId];
    }

    function getBidsForTender(bytes32 tenderId) external view tenderExists(tenderId) returns (Bid[] memory list) {
        bytes32[] storage ids = tenderBidIds[tenderId];
        list = new Bid[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) list[i] = bids[ids[i]];
    }

    function getBidsByBidder(address bidder) external view returns (Bid[] memory list) {
        bytes32[] storage ids = bidderBidIds[bidder];
        list = new Bid[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) list[i] = bids[ids[i]];
    }
}
