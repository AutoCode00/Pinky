// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title PinkyPromise
/// @notice Two people, one promise. No tokens, no stakes, no score of what was broken.
/// @dev Compile with evmVersion "paris" (no PUSH0).
contract PinkyPromise {
    enum Outcome { None, Kept, Moved, LetGo }

    struct Promise {
        address from;
        address to;          // zero while an open offer is waiting
        string text;         // empty in "just between us" mode
        bytes32 textHash;    // keccak256(text), or keccak256(text + salt) in private mode
        string replyLine;    // public promises only
        uint8 tile;
        uint64 due;
        uint64 linkedAt;
        Outcome a;           // the author's answer
        Outcome b;           // the friend's answer
        Outcome result;      // Moved is not final: the promise goes on with its new date
        address invite;      // one-time key that open offers can be locked to
        uint64 proposedDue;  // a new date waiting for the other person
        address proposedBy;
    }

    uint256 public constant MAX_TEXT_BYTES = 800;   // 200 characters at 4 bytes each
    uint256 public constant MAX_REPLY_BYTES = 400;  // 100 characters at 4 bytes each
    uint64 public constant MAX_AHEAD = 36525 days;  // 100 years

    uint256 public total;
    uint256 public linkedTotal;
    uint256 public keptTotal;

    mapping(uint256 => Promise) private _promises;
    mapping(address => uint256[]) private _of;

    event Offered(uint256 indexed id, address indexed from, address indexed to, uint64 due);
    event Linked(uint256 indexed id, address indexed to, string replyLine);
    event Answered(uint256 indexed id, address indexed who, Outcome outcome);
    event Finished(uint256 indexed id, Outcome result);
    event MoveProposed(uint256 indexed id, address indexed who, uint64 newDue);
    event DateMoved(uint256 indexed id, uint64 newDue);
    event Withdrawn(uint256 indexed id);

    error NotFound();
    error NotYours();
    error NeedsSomebodyElse();
    error AlreadyLinked();
    error NotLinkedYet();
    error AlreadyFinished();
    error TooEarly();
    error DateHasPassed();
    error DateTooFar();
    error TooLong();
    error NothingWritten();
    error InviteNeeded();
    error ReplyWouldBePublic();
    error PickADate();

    // ---------------------------------------------------------------- offering

    /// @param to a friend's wallet, or zero for "the first person to link".
    function offer(address to, string calldata text, bytes32 textHash, uint8 tile, uint64 due)
        external
        returns (uint256 id)
    {
        return _offer(to, text, textHash, tile, due, address(0));
    }

    /// @notice An open offer that only the holder of the link can accept.
    /// @param invite address of a throwaway key; the key itself travels in the link.
    function offerWithInvite(string calldata text, bytes32 textHash, uint8 tile, uint64 due, address invite)
        external
        returns (uint256 id)
    {
        if (invite == address(0)) revert InviteNeeded();
        return _offer(address(0), text, textHash, tile, due, invite);
    }

    function _offer(address to, string calldata text, bytes32 textHash, uint8 tile, uint64 due, address invite)
        private
        returns (uint256 id)
    {
        if (to == msg.sender) revert NeedsSomebodyElse();
        if (bytes(text).length > MAX_TEXT_BYTES) revert TooLong();
        _checkDue(due);

        // For public promises the hash is always the real one, whatever was passed in.
        if (bytes(text).length > 0) textHash = keccak256(bytes(text));
        else if (textHash == bytes32(0)) revert NothingWritten();

        id = ++total;
        Promise storage p = _promises[id];
        p.from = msg.sender;
        p.to = to;
        p.text = text;
        p.textHash = textHash;
        p.tile = tile;
        p.due = due;
        p.invite = invite;

        _of[msg.sender].push(id);
        if (to != address(0)) _of[to].push(id);
        emit Offered(id, msg.sender, to, due);
    }

    /// @notice The author takes an offer back before anyone has linked.
    function withdraw(uint256 id) external {
        Promise storage p = _get(id);
        if (msg.sender != p.from) revert NotYours();
        if (p.linkedAt != 0) revert AlreadyLinked();
        delete _promises[id];
        emit Withdrawn(id);
    }

    // ----------------------------------------------------------------- linking

    function link(uint256 id, string calldata replyLine) external {
        if (_get(id).invite != address(0)) revert InviteNeeded();
        _link(id, replyLine);
    }

    /// @param sig signature of `inviteDigest(id, you)` made with the key from the link.
    function linkWithInvite(uint256 id, string calldata replyLine, bytes calldata sig) external {
        address invite = _get(id).invite;
        if (invite == address(0) || _recover(inviteDigest(id, msg.sender), sig) != invite) revert InviteNeeded();
        _link(id, replyLine);
    }

    function inviteDigest(uint256 id, address friend) public view returns (bytes32) {
        bytes32 inner = keccak256(abi.encode(block.chainid, address(this), id, friend));
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", inner));
    }

    function _link(uint256 id, string calldata replyLine) private {
        Promise storage p = _promises[id];
        if (msg.sender == p.from) revert NeedsSomebodyElse();
        if (p.linkedAt != 0) revert AlreadyLinked();
        if (p.to != address(0) && p.to != msg.sender) revert NotYours();
        if (p.due <= block.timestamp) revert DateHasPassed();
        if (bytes(replyLine).length > MAX_REPLY_BYTES) revert TooLong();
        if (bytes(replyLine).length > 0 && bytes(p.text).length == 0) revert ReplyWouldBePublic();

        if (p.to == address(0)) {
            p.to = msg.sender;
            _of[msg.sender].push(id);
        }
        p.replyLine = replyLine;
        p.linkedAt = uint64(block.timestamp);
        linkedTotal++;
        emit Linked(id, msg.sender, replyLine);
    }

    // ---------------------------------------------------------- how did it go?

    /// @notice Kept or LetGo. Final once both answers match; until then each can change theirs.
    /// @dev Moving needs a date, so it goes through `move`.
    function answer(uint256 id, Outcome o) external {
        Promise storage p = _live(id);
        if (block.timestamp < p.due) revert TooEarly();
        if (o == Outcome.None || o == Outcome.Moved) revert PickADate();

        if (msg.sender == p.from) p.a = o;
        else p.b = o;
        if (p.proposedBy == msg.sender) _clearProposal(p);
        emit Answered(id, msg.sender, o);

        if (p.a == p.b) {
            p.result = o;
            _clearProposal(p);
            if (o == Outcome.Kept) keptTotal++;
            emit Finished(id, o);
        }
    }

    /// @notice One person proposes a new date; the other calls this with the same date to agree.
    function move(uint256 id, uint64 newDue) external {
        Promise storage p = _live(id);
        _checkDue(newDue);

        if (p.proposedDue == newDue && p.proposedBy != msg.sender) {
            p.due = newDue;
            p.result = Outcome.Moved;
            p.a = Outcome.None;
            p.b = Outcome.None;
            _clearProposal(p);
            emit DateMoved(id, newDue);
        } else {
            // A different date replaces the previous proposal, whoever made it.
            if (p.proposedBy != address(0) && p.proposedBy != msg.sender) {
                if (p.proposedBy == p.from) p.a = Outcome.None;
                else p.b = Outcome.None;
            }
            if (msg.sender == p.from) p.a = Outcome.Moved;
            else p.b = Outcome.Moved;
            p.proposedDue = newDue;
            p.proposedBy = msg.sender;
            emit MoveProposed(id, msg.sender, newDue);
        }
    }

    // ------------------------------------------------------------------- views

    /// @dev `from` is zero for ids that never existed or were withdrawn.
    function get(uint256 id) external view returns (Promise memory) {
        return _promises[id];
    }

    function promisesOf(address who) external view returns (uint256[] memory) {
        return _of[who];
    }

    // ---------------------------------------------------------------- internal

    function _get(uint256 id) private view returns (Promise storage p) {
        p = _promises[id];
        if (p.from == address(0)) revert NotFound();
    }

    function _live(uint256 id) private view returns (Promise storage p) {
        p = _get(id);
        if (p.linkedAt == 0) revert NotLinkedYet();
        if (msg.sender != p.from && msg.sender != p.to) revert NotYours();
        if (p.result == Outcome.Kept || p.result == Outcome.LetGo) revert AlreadyFinished();
    }

    function _checkDue(uint64 due) private view {
        if (due <= block.timestamp) revert DateHasPassed();
        if (due > block.timestamp + MAX_AHEAD) revert DateTooFar();
    }

    function _clearProposal(Promise storage p) private {
        p.proposedDue = 0;
        p.proposedBy = address(0);
    }

    function _recover(bytes32 digest, bytes calldata sig) private pure returns (address) {
        if (sig.length != 65) return address(0);
        return ecrecover(digest, uint8(sig[64]), bytes32(sig[0:32]), bytes32(sig[32:64]));
    }
}
