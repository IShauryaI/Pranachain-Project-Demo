"""A small private blockchain that records who may see each result.

Every change adds a block. Each block holds the SHA-256 hash of the block before it, so
editing an old block breaks every link after it. Only the patient who owns a result can
give or remove access. If the chain has been changed by hand, nobody gets access.
"""

import fcntl
import hashlib
import json
import os
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path


class ChainError(Exception):
    """The saved chain was edited or damaged."""


def hash_block(block: dict) -> str:
    content = {key: value for key, value in block.items() if key != "hash"}
    return hashlib.sha256(json.dumps(content, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


class PatientBlockchain:
    def __init__(self, path: str | Path):
        self.path = Path(path)

    # Reading

    def blocks(self) -> list[dict]:
        if not self.path.exists():
            return []
        try:
            chain = json.loads(self.path.read_text())
            previous = "0"
            for block in chain:
                if block["prev_hash"] != previous or block["hash"] != hash_block(block):
                    raise ChainError("The access record was changed.")
                previous = block["hash"]
        except (ValueError, KeyError, TypeError) as error:
            raise ChainError("The access record cannot be read.") from error
        return chain

    def is_valid(self) -> bool:
        try:
            self.blocks()
        except ChainError:
            return False
        return True

    def latest(self) -> dict[str, dict]:
        """The newest block for each result."""
        return {block["prediction_id"]: block for block in self.blocks() if block["prediction_id"]}

    def visible_to(self, account: str) -> set[str]:
        return {prediction for prediction, block in self.latest().items() if account in block["access"]}

    # Changes, only by the owner

    def record(self, owner: str, prediction_id: str) -> None:
        with self._changing() as chain:
            if any(block["prediction_id"] == prediction_id for block in chain):
                raise PermissionError("This result is already recorded.")
            self._add(chain, prediction_id, owner, [owner])

    def grant(self, owner: str, prediction_id: str, account: str) -> bool:
        return self._change_access(owner, prediction_id, lambda access: access | {account})

    def revoke(self, owner: str, prediction_id: str, account: str) -> bool:
        return self._change_access(owner, prediction_id, lambda access: access - {account})

    def _change_access(self, owner: str, prediction_id: str, change) -> bool:
        with self._changing() as chain:
            current = next((block for block in reversed(chain) if block["prediction_id"] == prediction_id), None)
            if current is None or current["owner"] != owner:
                raise PermissionError("Only the patient who owns this result can change access.")
            access = sorted(change(set(current["access"])) | {owner})
            if access == current["access"]:
                return False
            self._add(chain, prediction_id, owner, access)
            return True

    @staticmethod
    def _add(chain: list[dict], prediction_id: str | None, owner: str | None, access: list[str]) -> None:
        block = {
            "prediction_id": prediction_id,
            "owner": owner,
            "access": access,
            "time": datetime.now(UTC).isoformat(),
            "prev_hash": chain[-1]["hash"] if chain else "0",
        }
        chain.append({**block, "hash": hash_block(block)})

    @contextmanager
    def _changing(self) -> Iterator[list[dict]]:
        """Let one process change the chain at a time and never leave a half-written file."""
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.path.with_suffix(".lock"), "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            chain = self.blocks()
            if not chain:
                self._add(chain, None, None, [])
            yield chain
            temporary = self.path.with_suffix(".tmp")
            temporary.write_text(json.dumps(chain, indent=2))
            os.replace(temporary, self.path)
