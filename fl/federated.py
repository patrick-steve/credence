"""Hand-rolled FedAvg loop with optional Opacus DP-SGD per client.

Why hand-rolled: the project is small enough that a 100-line federated loop is
more transparent than a framework, lets us swap DP on/off cleanly, and avoids
version-pinning fights between Flower and Opacus.

Public API:
    fedavg(banks, *, rounds, local_epochs, dp, target_epsilon, ...)
        -> (final_model, history)

`banks` is a list of (X_train, y_train) numpy pairs, already scaled.
`history` is a list of {"round": r, "auc": float, "epsilons": [...]} dicts.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Sequence

import numpy as np
import torch
import torch.nn as nn
from sklearn.metrics import roc_auc_score
from torch.utils.data import DataLoader, TensorDataset

from fl.model import CreditMLP, new_model

# Opacus is optional at import time so a DP-disabled run still works on
# environments without it. The import is lazy inside _train_local_dp.


# ---------------------------------------------------------------------------
# Configuration containers
# ---------------------------------------------------------------------------


@dataclass
class TrainConfig:
    epochs: int = 1
    batch_size: int = 256
    lr: float = 1e-3
    weight_decay: float = 0.0


@dataclass
class DPConfig:
    target_epsilon: float = 8.0
    target_delta: float = 1e-5
    max_grad_norm: float = 1.0


@dataclass
class RoundRecord:
    round: int
    auc: float
    accuracy: float
    epsilons: list[float] = field(default_factory=list)


# ---------------------------------------------------------------------------
# State-dict utilities
# ---------------------------------------------------------------------------


_OPACUS_PREFIX = "_module."


def clean_state_dict(model: nn.Module, dp: bool) -> dict[str, torch.Tensor]:
    """Return a state_dict with Opacus' `_module.` prefix stripped (if present).

    Opacus' `GradSampleModule` wraps the model and prefixes every parameter
    key. Averaging across DP and non-DP clients only works if their keys line
    up, so we strip the prefix here defensively (also harmless when dp=False).
    """
    sd = model.state_dict()
    out: dict[str, torch.Tensor] = {}
    for k, v in sd.items():
        nk = k[len(_OPACUS_PREFIX):] if k.startswith(_OPACUS_PREFIX) else k
        out[nk] = v.detach().cpu().clone()
    return out


def weighted_average(states: Sequence[dict[str, torch.Tensor]], sizes: Sequence[int]) -> dict[str, torch.Tensor]:
    """FedAvg: per-parameter weighted mean by client sample count."""
    if not states:
        raise ValueError("weighted_average called with no states")
    total = float(sum(sizes))
    keys = list(states[0].keys())
    avg: dict[str, torch.Tensor] = {}
    for k in keys:
        stacked = torch.stack([s[k].float() for s in states], dim=0)
        weights = torch.tensor(sizes, dtype=torch.float32).view(-1, *([1] * (stacked.ndim - 1)))
        avg[k] = (stacked * weights).sum(dim=0) / total
        # Preserve original dtype where it matters (e.g. long buffers).
        avg[k] = avg[k].to(states[0][k].dtype)
    return avg


# ---------------------------------------------------------------------------
# Local training (non-DP and DP variants)
# ---------------------------------------------------------------------------


def _make_loader(X: np.ndarray, y: np.ndarray, batch_size: int, *, shuffle: bool = True) -> DataLoader:
    ds = TensorDataset(
        torch.from_numpy(X.astype(np.float32)),
        torch.from_numpy(y.astype(np.float32)),
    )
    return DataLoader(ds, batch_size=batch_size, shuffle=shuffle, drop_last=False)


def _train_local_plain(
    model: nn.Module,
    X: np.ndarray,
    y: np.ndarray,
    cfg: TrainConfig,
    device: str = "cpu",
) -> None:
    model.to(device)
    model.train()
    loader = _make_loader(X, y, cfg.batch_size, shuffle=True)
    opt = torch.optim.Adam(model.parameters(), lr=cfg.lr, weight_decay=cfg.weight_decay)
    loss_fn = nn.BCEWithLogitsLoss()
    for _ in range(cfg.epochs):
        for xb, yb in loader:
            xb, yb = xb.to(device), yb.to(device)
            opt.zero_grad()
            logits = model(xb)
            loss = loss_fn(logits, yb)
            loss.backward()
            opt.step()


def _train_local_dp(
    model: nn.Module,
    X: np.ndarray,
    y: np.ndarray,
    cfg: TrainConfig,
    dp: DPConfig,
    device: str = "cpu",
) -> float:
    """Train one client under DP-SGD. Returns the achieved epsilon."""
    from opacus import PrivacyEngine

    model.to(device)
    model.train()
    loader = _make_loader(X, y, cfg.batch_size, shuffle=True)
    opt = torch.optim.Adam(model.parameters(), lr=cfg.lr, weight_decay=cfg.weight_decay)
    loss_fn = nn.BCEWithLogitsLoss()

    pe = PrivacyEngine()
    model, opt, loader = pe.make_private_with_epsilon(
        module=model,
        optimizer=opt,
        data_loader=loader,
        target_epsilon=dp.target_epsilon,
        target_delta=dp.target_delta,
        epochs=cfg.epochs,
        max_grad_norm=dp.max_grad_norm,
    )

    for _ in range(cfg.epochs):
        for xb, yb in loader:
            xb, yb = xb.to(device), yb.to(device)
            opt.zero_grad()
            logits = model(xb)
            loss = loss_fn(logits, yb)
            loss.backward()
            opt.step()

    return float(pe.get_epsilon(dp.target_delta))


# ---------------------------------------------------------------------------
# Evaluation
# ---------------------------------------------------------------------------


def evaluate(model: nn.Module, X_test: np.ndarray, y_test: np.ndarray, device: str = "cpu") -> tuple[float, float]:
    model.eval()
    with torch.no_grad():
        logits = model(torch.from_numpy(X_test.astype(np.float32)).to(device))
        probs = torch.sigmoid(logits).cpu().numpy()
    try:
        auc = float(roc_auc_score(y_test, probs))
    except ValueError:
        auc = float("nan")
    acc = float(((probs >= 0.5).astype(int) == y_test.astype(int)).mean())
    return auc, acc


# ---------------------------------------------------------------------------
# FedAvg driver
# ---------------------------------------------------------------------------


def fedavg(
    banks: Sequence[tuple[np.ndarray, np.ndarray]],
    test_set: tuple[np.ndarray, np.ndarray],
    *,
    rounds: int = 20,
    local_epochs: int = 1,
    batch_size: int = 256,
    lr: float = 1e-3,
    dp: bool = False,
    target_epsilon: float = 8.0,
    target_delta: float = 1e-5,
    max_grad_norm: float = 1.0,
    seed: int = 0,
    device: str = "cpu",
) -> tuple[nn.Module, list[RoundRecord], float | None]:
    """Run R rounds of FedAvg over `banks`, evaluated on `test_set`.

    Returns:
        global_model: the final averaged model
        history: per-round RoundRecord list
        final_epsilon: max client epsilon at the last round, or None if dp=False
    """
    torch.manual_seed(seed)
    np.random.seed(seed)

    train_cfg = TrainConfig(epochs=local_epochs, batch_size=batch_size, lr=lr)
    dp_cfg = DPConfig(target_epsilon=target_epsilon, target_delta=target_delta, max_grad_norm=max_grad_norm)

    global_model = new_model(seed=seed)
    history: list[RoundRecord] = []
    last_epsilon: float | None = None

    for r in range(rounds):
        client_states: list[dict[str, torch.Tensor]] = []
        client_sizes: list[int] = []
        client_eps: list[float] = []

        for (X_b, y_b) in banks:
            local = new_model()
            local.load_state_dict(global_model.state_dict())

            if dp:
                eps = _train_local_dp(local, X_b, y_b, train_cfg, dp_cfg, device=device)
                client_eps.append(eps)
            else:
                _train_local_plain(local, X_b, y_b, train_cfg, device=device)

            client_states.append(clean_state_dict(local, dp=dp))
            client_sizes.append(len(X_b))

        averaged = weighted_average(client_states, client_sizes)
        global_model.load_state_dict(averaged)

        auc, acc = evaluate(global_model, *test_set, device=device)
        rec = RoundRecord(round=r, auc=auc, accuracy=acc, epsilons=client_eps)
        history.append(rec)

        if dp and client_eps:
            last_epsilon = float(max(client_eps))

    return global_model, history, last_epsilon


def train_centralized(
    X_train: np.ndarray,
    y_train: np.ndarray,
    test_set: tuple[np.ndarray, np.ndarray],
    *,
    epochs: int = 20,
    batch_size: int = 256,
    lr: float = 1e-3,
    seed: int = 0,
    device: str = "cpu",
) -> tuple[nn.Module, list[RoundRecord]]:
    """Pool all data, train one model. Each 'epoch' produces a history entry."""
    torch.manual_seed(seed)
    np.random.seed(seed)

    model = new_model(seed=seed)
    model.to(device)
    loader = _make_loader(X_train, y_train, batch_size, shuffle=True)
    opt = torch.optim.Adam(model.parameters(), lr=lr)
    loss_fn = nn.BCEWithLogitsLoss()
    history: list[RoundRecord] = []
    for ep in range(epochs):
        model.train()
        for xb, yb in loader:
            xb, yb = xb.to(device), yb.to(device)
            opt.zero_grad()
            loss = loss_fn(model(xb), yb)
            loss.backward()
            opt.step()
        auc, acc = evaluate(model, *test_set, device=device)
        history.append(RoundRecord(round=ep, auc=auc, accuracy=acc))
    return model, history


__all__ = [
    "TrainConfig",
    "DPConfig",
    "RoundRecord",
    "clean_state_dict",
    "weighted_average",
    "evaluate",
    "fedavg",
    "train_centralized",
]
