// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title CreditRegistry
/// @notice Single-owner registry of credit scores written by an off-chain
///         oracle that runs the federated, differentially-private credit
///         model. Reads are free; writes are owner-gated. The contract has
///         no opinion about how the score was produced — its role is to
///         expose the score and a threshold-based borrow check.
contract CreditRegistry {
    address public owner;
    mapping(address => uint16) private scores;
    mapping(address => bool) public hasScore;

    event ScoreSet(address indexed user, uint16 score);

    error NotOwner();
    error LengthMismatch();

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setScore(address user, uint16 score) external onlyOwner {
        scores[user] = score;
        hasScore[user] = true;
        emit ScoreSet(user, score);
    }

    function batchSetScore(address[] calldata users, uint16[] calldata scores_)
        external
        onlyOwner
    {
        if (users.length != scores_.length) revert LengthMismatch();
        for (uint256 i = 0; i < users.length; i++) {
            scores[users[i]] = scores_[i];
            hasScore[users[i]] = true;
            emit ScoreSet(users[i], scores_[i]);
        }
    }

    function getScore(address user) external view returns (uint16) {
        return scores[user];
    }

    function canBorrow(address user, uint16 threshold) external view returns (bool) {
        return hasScore[user] && scores[user] >= threshold;
    }
}
