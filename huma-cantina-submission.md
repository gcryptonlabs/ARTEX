# Cantina Submission Draft — Huma Bounty (in-scope: huma-contracts-v2, EVM/Celo)

> Подготовлено: 2027-01-01. White-hat, read-only. Готово к подаче при возобновлении программы.

## Submission 1 — Pool TimelockController created with minDelay=0

- **Severity (Cantina ladder): Low/Medium** (governance defense-in-depth gap; no direct fund loss path).
- **Assets:** both deployed pool timelocks — Arf `0x809b6aa09ba96bddfdd84a83fe69af4d8451a3bf`, Raincards `0x5341dffffb746f481aee25d3f09cf9511dba1a30`.
- **Root cause:** `PoolFactory.addTimelock → LibTimelockController.addTimelockController(0, poolOwners, poolExecutors, address(0))` hardcodes `minDelay = 0`.
- **Impact:** all pool-owner setters (`setFeeStructure`, `setPoolSettings`: advanceRate, receivableAutoApproval, maxCreditLine, LP config) take effect **instantly** — LPs get zero reaction window to governance changes.
- **On-chain evidence:** `getMinDelay()` returns `0` on both timelocks (verified via eth_call).
- **Remediation:** create timelocks with `minDelay` ≥ 24–72h (e.g., 172800), or enforce a delay in the setters.

## Submission 2 — CreditDueManager full-period principal math overflows at ≥20 periods

- **Severity (Cantina ladder): Low** (latent DoS; currently unreachable because live pools have `minPrincipalRateInBps = 0`).
- **Asset:** `CreditDueManager._computePrincipalDueForFullPeriods` (huma-contracts-v2).
- **Root cause:** computes `HUNDRED_PERCENT_IN_BPS ** numPeriods` twice; `10^4^20 ≈ 1e80 > 2^256`, so Solidity 0.8 checked arithmetic **reverts** for `numPeriods ≥ 20`.
- **Impact:** if a pool ever enables `minPrincipalRateInBps > 0`, any credit ≥20 periods past due bricks its bill refresh (`getDueInfo` revert) — permanent DoS of that credit's accounting.
- **PoC (math):** `10^4^19 < 2^256 < 10^4^20` (verified numerically); revert confirmed by checked arithmetic semantics.
- **Remediation:** reformulate as iterative/`mulDiv`-based principal amortization (no raw power-of-10000), e.g., compute period-by-period or use `wadMul`/`PRBMath` with bounds.

## Not in scope (documented, not submitted)
- Solana findings (close_epoch panic Medium, mock stubs, centralization map) — separate direct disclosure.
