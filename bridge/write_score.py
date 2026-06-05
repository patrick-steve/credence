"""Oracle bridge: read fl/results.json, push scores into CreditRegistry, snapshot the result.

This is the named trust boundary of the project. The single private key in
.env holds full write authority over the contract. In a production system
this would be a multisig or — better — replaced by verifiable training.

Run from the repo root:
    .venv/Scripts/python.exe -m bridge.write_score

Side effects:
    - Submits one batchSetScore transaction.
    - Verifies each borrower's score and gate decision via view calls.
    - Writes dashboard/public/chain_snapshot.json with real tx hashes
      and the current contract address.
"""

from __future__ import annotations

import datetime as _dt
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from web3 import Web3
from web3.exceptions import ContractLogicError


REPO = Path(__file__).resolve().parent.parent
RESULTS_PATH = REPO / "fl" / "results.json"
ABI_PATH = REPO / "contracts" / "out" / "CreditRegistry.sol" / "CreditRegistry.json"
SNAPSHOT_PATH = REPO / "dashboard" / "public" / "chain_snapshot.json"

BORROW_THRESHOLD = 600


def _load_env() -> dict:
    load_dotenv(REPO / ".env")
    required = ["RPC_URL", "CHAIN_ID", "PRIVATE_KEY", "CONTRACT_ADDRESS"]
    missing = [k for k in required if not os.environ.get(k)]
    if missing:
        sys.exit(f"missing required env: {missing}. Did you populate .env?")
    return {k: os.environ[k] for k in required}


def _load_abi() -> list:
    if not ABI_PATH.exists():
        sys.exit(f"ABI not found at {ABI_PATH}. Did you run `forge build`?")
    return json.load(ABI_PATH.open())["abi"]


def main() -> None:
    env = _load_env()
    abi = _load_abi()

    w3 = Web3(Web3.HTTPProvider(env["RPC_URL"]))
    if not w3.is_connected():
        sys.exit(f"could not connect to {env['RPC_URL']}. Is Anvil running?")
    acct = w3.eth.account.from_key(env["PRIVATE_KEY"])
    chain_id = int(env["CHAIN_ID"])
    contract_addr = Web3.to_checksum_address(env["CONTRACT_ADDRESS"])
    contract = w3.eth.contract(address=contract_addr, abi=abi)

    print(f"chain_id={chain_id}  rpc={env['RPC_URL']}  contract={contract_addr}")
    print(f"signer={acct.address}  balance={w3.from_wei(w3.eth.get_balance(acct.address), 'ether')} ETH")

    # Confirm we are the owner — the contract reverts otherwise
    onchain_owner = contract.functions.owner().call()
    if onchain_owner.lower() != acct.address.lower():
        sys.exit(f"signer {acct.address} is not contract owner {onchain_owner}")

    # Load borrowers
    if not RESULTS_PATH.exists():
        sys.exit(f"results.json not found at {RESULTS_PATH}")
    results = json.load(RESULTS_PATH.open())
    borrowers = results.get("borrowers") or []
    if not borrowers:
        sys.exit("no borrowers in results.json")

    addrs = [Web3.to_checksum_address(b["address"]) for b in borrowers]
    scores = [int(b["score"]) for b in borrowers]            # DP-FedAvg verdict
    scores_fed = [int(b.get("score_fedavg", b["score"])) for b in borrowers]
    print(f"\nwriting {len(addrs)} borrower scores (DP-FedAvg):")
    for a, s, sf in zip(addrs, scores, scores_fed):
        print(f"  {a}  dp={s}  fedavg={sf}")

    # Build, sign, and send batchSetScore
    tx = contract.functions.batchSetScore(addrs, scores).build_transaction({
        "from": acct.address,
        "nonce": w3.eth.get_transaction_count(acct.address),
        "chainId": chain_id,
        "gas": 600_000 + 30_000 * len(addrs),
        "gasPrice": w3.eth.gas_price,
    })
    signed = acct.sign_transaction(tx)
    raw = getattr(signed, "rawTransaction", None) or getattr(signed, "raw_transaction")
    tx_hash = w3.eth.send_raw_transaction(raw).hex()
    if not tx_hash.startswith("0x"):
        tx_hash = "0x" + tx_hash
    print(f"\nbatchSetScore tx: {tx_hash}")
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    print(f"  status={receipt.status}  block={receipt.blockNumber}  gas_used={receipt.gasUsed}")
    if receipt.status != 1:
        sys.exit("transaction reverted")

    # Read back per-borrower
    print("\nverifying via view calls:")
    entries = []
    for a, expected, fed_s in zip(addrs, scores, scores_fed):
        try:
            stored = int(contract.functions.getScore(a).call())
            allow = bool(contract.functions.canBorrow(a, BORROW_THRESHOLD).call())
        except ContractLogicError as e:
            sys.exit(f"view call failed for {a}: {e}")
        ok = stored == expected
        # Counterfactual: would FedAvg-equivalent score pass the same threshold?
        counterfactual_allow = fed_s >= BORROW_THRESHOLD
        print(f"  {a}  stored={stored:>3}  expected={expected:>3}  allow={allow}  fedavg_would_be={fed_s}/{counterfactual_allow}  {'OK' if ok else 'MISMATCH'}")
        entries.append({
            "address": a,
            "score": stored,
            "score_fedavg": fed_s,
            "allow": allow,
            "counterfactual_allow_fedavg": counterfactual_allow,
            "tx_hash": tx_hash,
        })

    # Snapshot for the dashboard
    snapshot = {
        "network": _infer_network_label(chain_id, env["RPC_URL"]),
        "chain_id": chain_id,
        "contract_address": contract_addr,
        "threshold": BORROW_THRESHOLD,
        "written_at": _dt.datetime.now(_dt.timezone.utc).isoformat(timespec="seconds"),
        "entries": entries,
    }
    SNAPSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
    SNAPSHOT_PATH.write_text(json.dumps(snapshot, indent=2) + "\n")
    print(f"\nwrote {SNAPSHOT_PATH}")

    # Summary banner
    allow_n = sum(1 for e in entries if e["allow"])
    print(f"\nresult: {allow_n}/{len(entries)} borrowers pass the gate at score >= {BORROW_THRESHOLD}.")


def _infer_network_label(chain_id: int, rpc: str) -> str:
    if chain_id == 31337:
        return "anvil-local"
    if chain_id == 1449000:
        return "xrpl-evm-testnet"
    return f"chain-{chain_id}"


if __name__ == "__main__":
    main()
