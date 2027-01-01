# Direct Responsible Disclosure — Huma Finance (Solana programs)

> White-hat, READ-ONLY: zero transactions executed, zero key usage. All findings verified by on-chain simulation.

## F1 [Medium] — close_epoch panics on senior-empty pools (live)

- **Program:** EVQ4s1b6N1vmWFDv8PRNc77kufBP8HcrSNWXQAhRsJq9 (core credit).
- **Bug:** `assert!(senior_supply > 0)` at `programs/huma/src/pool/epoch_manager.rs:190:5` — panics when a pool's senior tranche supply is zero, permanently blocking epoch closure, redemption-queue processing and senior-yield accrual for that pool.
- **Live reproduction (simulateTransaction, read-only):**
  ```
  Program log: panicked at programs/huma/src/pool/epoch_manager.rs:190:5:
  assertion failed: senior_supply > 0
  Program EVQ4s1b6N1vmWFDv8PRNc77kufBP8HcrSNWXQAhRsJq9 failed: SBF program panicked
  ```
  Reproduced on **Coinflow Pool** (pool_config `FP9UZRTc1FwqdpYSuFWuD6sCxDirr55bTbDQ4BhkAj51`, live in this state ~20 months). Latent on **Olea Warehouse** (junior ~$9.095M — currently guarded earlier by `EpochClosedTooEarly` 6505) and Qupital Warehouse. 13 of 38 on-chain TrancheState accounts are zero-supply.
- **Remediation:** replace the assert with a graceful no-op/error when senior supply is 0 (skip senior distribution), or require senior supply ≥1 to keep a pool On.

## F2 [Info] — Permissionless mock_* stub instructions + IDL/binary mismatch

- Four instructions (`mock_distribute_profit`, `mock_distribute_loss`, `mock_distribute_loss_recovery`, `mock_distribute_profit_to_tranches`) are compiled into the deployed binary with no signer requirement; handlers return `UnsupportedFunction` (6006) — dead stubs. The deployed Context account order (`huma_config, pool_state, pool_config`) differs from the published IDL (`huma_config, pool_config, pool_state`), and the IDL is newer than the binary.
- **Recommendation:** remove the mock handlers from production builds and re-publish a binary-matching IDL.

## F3 [Info] — Centralization map (against the published "Minimized Admin Rights" claim)

| Key | Role |
|---|---|
| `Huma5XHRKy2nPezzHUViDsrGZN7e2GvYzMgc5treFPrd` (hot EOA, active) | evaluation agent — signs `approve_credit` for **11 pools** |
| `HGLosmCD…` (hot EOA, active) | HumaPrime strategist (whitelisted role) |
| `0xEA57a8A51377752fFddaa3db4d13CE8F97677F2D` (Celo) | MINTER_ROLE + autoApproval=true + advanceRate=100% (Arf) |
| Pool timelocks `0x809b6aa0…` / `0x5341dfff…` | minDelay=0 (instant settings changes) |
| Squads 5-of-9 `uGLhzjot…` + upgrade authority `Hc4oJ8WC…` | ✅ proper multisig control (upgrades live) |

- **Recommendation:** migrate the EA and strategist keys to Squads multisigs; set timelock minDelay > 0.

## Honest negatives (tested, not exploitable)
- Fake-receivable self-mint — minter is an operator EOA, no self-service path.
- Share-price donation/first-depositor, epoch yield capture, redemption-queue front-running (HumaXepH v4.1.0) — non-viable.
- Cross-program double/illegal profit-loss distribution — gated.
- Overflow-wrapping in release arithmetic — overflow checks enabled.

---

*Подготовлено в рамках задачи 50 «Huma Finance infra pentest». Контакт для ответа предоставляется владельцем пакета.*
