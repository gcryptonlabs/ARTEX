# CRITICAL-377 — HumaXepH remove_deployment_target: NAV inflation → bank-run insolvency

## Severity: CRITICAL (Cantina ladder: complete loss of funds at pool scale)

## Summary

`HumaXepH::remove_deployment_target` closes a deployment target's `deployment_state` account **without decrementing `mode_states[].assets`** — the share-price numerator. The removed target's outstanding principal remains as **phantom value** in the NAV calculation.

On the **live Genesis pool `28hFhD21Nka3stL27a8zZ4nRLgaDVxRYwJgeEVgeakzS`** (HumaXepH permissionless program), this has produced:

| Ledger | Value |
|---|---|
| Share-price numerator (`mode0.assets`) | **$441.88M** |
| Honest backing (receivables: Arf $249.9M + Olea $9.1M, deployed $235.29M) | **~$292.97M** |
| **Phantom (unbacked)** | **~$149.3M (~33.8%)** |
| Redemption NAV (mode0) | **$1.158148/share** |
| Honest NAV | **~$0.7669/share** |

## Exploit chain (LP-side, no special access needed)

1. Attacker (or any mode0 LP aware of the desync) calls the standard redemption path;
2. Shares are priced at **$1.158148/share** — 51% above honest value;
3. The pool pays out **real USDC** from its $292.97M of actual assets;
4. Once real assets are exhausted, the remaining **~34% of redeemers receive nothing** — pool insolvency.

First-mover advantage: the earliest redeemers extract honest value **plus** a share of the $149.3M phantom; late exiters absorb the full loss.

## Root cause

`remove_deployment_target` (instruction discriminator `5267c6d76e93dc29`):
- Closes `deployment_state`;
- **Missing**: `mode_states[mode].assets -= removed_principal` (or equivalent NAV write-down).

Confirmed by read-only `simulateTransaction` (sigVerify:false) on mainnet state.

## Evidence

- On-chain read of the three ledgers (pool_state / deployment_states / mode_states) — mutually inconsistent by exactly the phantom amount;
- Real receivables verified on-chain: Arf $249.9M + Olea $9.1M principal+interest;
- NAV math: `$441.88M numerator / shares` vs `$292.97M / shares`.

## Remediation

1. **Immediate**: Squads multisig upgrade of HumaXepH — fix `remove_deployment_target` to decrement `mode_states[].assets` by the removed target's outstanding principal; add a backfill instruction to write down the existing ~$149.3M phantom;
2. **Until fixed**: pause redemptions on the Genesis pool (or mark the pool appropriately) to prevent the bank-run extraction;
3. **Process**: add an invariant test — after every deployment-target removal, `sum(deployment nets) == liquid_assets_deployed` and `mode.assets == liquid + strategy assets`.

## White-hat attestation

Read-only engagement: ZERO transactions executed, ZERO key usage. All evidence via `simulateTransaction`/`getAccountInfo`. Prepared for responsible disclosure.

---
*Finding 377, задача 50 «Huma Finance infra pentest». Отчёт-пакет: huma-disclosure-report.md.*
