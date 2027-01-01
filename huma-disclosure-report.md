# Huma Finance — White-Hat Security Assessment
## Задача 50 · Промежуточный disclosure-пакет (рев. 1, 2027-01-01)

### 0. Scope & Methodology
- **Цель**: Huma Finance — Solana (3 программы: HumaXepH, EVQ4s, prm1azd; ~$250M траншированный USDC, 19+ пулов) + EVM/Celo (huma-contracts-v2, 23 контракта, пулы Arf & Raincards).
- **Методы**: строго READ-ONLY. On-chain IDL/бинарь-анализ (ELF 1.8MB извлечён из ProgramData), live-симуляция инструкций (solders, sigVerify=false), white-box аудит исходников (публичное зеркало + 53-файловая реконструкция CeloScan-verified), математическая верификация формул.
- **Аттестация**: НОЛЬ транзакций, НОЛЬ использования ключей, все проверки через simulateTransaction/eth_call/view.
- **Баунти-контекст**: Cantina «Huma Bounty» ($50k, Spearbit) — сейчас PAUSED; in-scope = huma-contracts-v2 (EVM/Celo). Solana-программы вне Cantina-скоупа → прямой disclosure.
- **Severity**: по лестнице Cantina (Critical/High/Medium/Low/Info).

### 1. Findings (подтверждённые)

| # | Находка | Severity | Доказательство |
|---|---|---|---|
| F1 | 🎯 **CRITICAL: Genesis pool NAV завышен на ~$149.3M (~33.8%)** — `remove_deployment_target` закрывает deployment_state БЕЗ декремента `mode_states[].assets` (числитель share-price) → фантомный principal. Живой пул `28hFhD21Nk`: $442.2M числитель vs $292.97M реальных активов → mode0-шеиры выкупаются по **$1.158148/share против честных ~$0.7669** → любой выкупающийся LP извлекает реальные USDC по завышенному NAV, последние ~34% экзитеров остаются с нулём (**bank-run несостоятельность**). Путь: `remove_deployment_target` (disc `5267c6d76e93dc29`), подтверждено read-only симуляцией | **CRITICAL** | On-chain: mode0.assets=$441.88M vs ресиваблы $261.38M vs деплой $235.29M; NAV-математика с реальными балансами |
| F2 | **close_epoch паникует при senior_supply=0** (`assertion failed: senior_supply > 0`, epoch_manager.rs:190:5): у On-пулов с нулевым senior-траншем **навсегда блокируются закрытие эпохи / обработка очереди выкупов / начисление senior-yield**. Воспроизведено на **Coinflow Pool** (живёт ~20 месяцев в этом состоянии), латентно на **Olea Warehouse ($9.095M junior)** и Qupital Warehouse | **Medium** | **Двойная репродукция**: воркеры (simulate на live-стейте) + оператор независимо (Coinflow FP9UZRTc…: panic-лог `epoch_manager.rs:190:5: assertion failed: senior_supply > 0`, SBF panicked) |
| F3 | **HumaPrime vault: loss write-down path заморожен** — `declare_loss/recover_loss` гейт на unfunded `loss_authority 1a23TVGM` (ноль подписей), `update_loss_authority` owner-gated на off-curve; при потере стратегии NAV не спишется → ранние выкупы по стейл-NAV (**blended $1.131583**, активы $19,381,736.88 / 17,127,990.47 шейров) → потеря социализируется на поздних экзитеров (bank-run асимметрия). Исправимо через Squads-апгрейд (не перманентно) | **Medium** (экономический, условный) | On-chain: отсутствие аккаунта loss_authority + владельцы vault_config |
| F4 | **Таймлоки пулов с minDelay=0** (Arf `0x809b6aa0…`, Raincards `0x5341dfff…`): все смены настроек (advanceRate, autoApproval, feeStructure, LP config) применяются мгновенно | **Low/Medium** | `getMinDelay()=0` on-chain + white-box (setters без задержки) |
| F5 | **Переполнение в principal-математике**: `CreditDueManager._computePrincipalDueForFullPeriods` считает `10000^numPeriods`; при ≥20 периодах — checked-arithmetic revert → DoS обновления билла. Латентно: живые пулы имеют `minPrincipalRateInBps=0` | **Low** (латентный) | Математически подтверждено: `10^4^20 ≈ 1e80 > 2^256`; код Solidity 0.8 |
| F6 | **Мёртвые пермишнлессные стабы**: 4 mock-инструкции скомпилированы в прод-бинарь EVQ4s, вызываются без подписи, возвращают `UnsupportedFunction` (6006) + **IDL новее бинаря** | **Info** | Live-симуляция: Custom 102 / Custom 6006 |
| F7 | **Фантомные declarePayment**: borrower/creator может объявить оплату receivable без движения средств; поле не потребляется кредитной логикой | **Info** | White-box: paidAmount/state не читаются credit-контрактами |
| F8 | **extend_remaining_periods overflow panic**: unchecked u32-сложение (remaining_periods + num_of_periods) паникует при больших значениях (manage_credit.rs:49:5) — EA-gated griefing одного кредита (без потери средств); заодно эмпирически доказывает включённые overflow-checks | **Low** | Фаззинг: simulateTransaction с num_of_periods=u32::MAX → panic |
| F9 | **update_yield без верхней границы**: EA может записать yield_bps=u32::MAX (~42.9M% APR) на живой кредит (0/10000/10001/MAX — все SUCCESS) — missing-input-validation за EA-гейтом | **Low** | Simulate с реальным EA-сигнером, post-state подтверждён |
| F10 | **Hook lender→pool bypass**: прямой перевод транш-токенов в пул в обход redemption-записи — pure self-grief (ни один путь не читает сырой баланс, возврата нет) | **Info** | Декомпил hook + account-list анализ |
| F11 | **CI/CD pwn-request**: `pull_request_target` + checkout untrusted ref в huma-signals ci-pr.yaml — форк-PR крадёт CI-секреты (сканер-ключи, RPC URL) | **Medium** | Workflow-файл (main+develop), секреты в env |

### 2. Карта единых точек отказа (out-of-scope централизация)

| Ключ | Роль | Риск |
|---|---|---|
| **`D6GEJYVt…`** (off-curve) | **owner HumaConfig `Fh2WKYCJ`** — глобальный конфиг 19 институциональных пулов + embedded upgrade-authority | off-curve = подписывать НЕ может → вся owner-gated поверхность (7 инструкций + create_pool) **заморожена**; апгрейды — через Squads 5-of-9 (`uGLhzjot…`) |
| **`Huma5XHR…`** (hot EOA) | **evaluation agent** — подписывает `approve_credit` для **11 пулов** | главный денежный кран: компрометация = одобрение фиктивных кредитов |
| **EOA `0xEA57a8A5…`** (Celo) | MINTER_ROLE Receivable + autoApproval=true + advanceRate=100% (Arf) | единая точка кредитного флоу на Celo |
| `AapmoM8…` | **id-seed PDA** (не ключ-владелец!) — 0 транзакций | ⚠️ корректировка: ранняя версия отчёта ошибочно называла его huma_owner — опровергнуто |
| Deployer `Huma8ZB…` | все 3 Solana-программы | исторический |

**⚠️ Ключевая коррекция:** huma_owner = off-curve `D6GEJYVt` → цепочка «один кейпаир контролирует 19 пулов» НЕВЕРНА. Реальная картина: owner-поверхность заморожена (governance lockout — нельзя сменить EA/комиссии/паузеров через owner-путь), апгрейды через Squads 5-of-9. Главный горячий ключ — **EA `Huma5XHR` (11 пулов)**.
| **EOA `0xEA57a8A5…`** (Celo) | MINTER_ROLE единственного Receivable + autoApproval=true + advanceRate=100% (Arf) | единая точка всего кредитного флоу |
| Deployer `Huma8ZB…` | все 3 Solana-программы | исторический |
| Squads `SQDS4ep…` / vault `uGLhzjot…` | upgrade authority (5-of-9) | ✅ адекватная защита |
| `D6GEJYVt…` | off-curve (ключа нет), embedded в HumaConfig; держит 3.27 SOL | ✅ не единая точка (коррекция) |

### 3. Полное покрытие векторов (рев. 2)

| Вектор | Вердикт |
|---|---|
| Mock-инструкции (пермишнлесс) | Info (стабы, F4) |
| **close_epoch senior_supply panic** | **Medium (F1, двойная репродукция, живой Coinflow Pool)** |
| Overflow/wrapping в бинаре | негатив (checks включены — подтверждено дизассемблом) |
| Экономика HumaXepH (donation/epoch/queue) | негатив (v4.1.0 — нежизнеспособны) |
| Кросс-программные инварианты | негатив (гейты корректны) |
| Instant-withdrawal доступы | негатив (has_one-биндинг strategy_manager PDA) |
| Audit-gap Celo | негатив (все 23 контракта — батч 2024-03-27, до Spearbit Nov-2024) |
| AWS-terraform в git-истории | Info (топология ECS/ALB/SG, кредов нет — commit 040ad75) |
| WaaS/KYC стек | Privy / Persona (Securitize для не-Arf) — из SDK-бандла |

### 4. Опровергнутые гипотезы (честный негатив)
- ~~Critical: пермишнлессная инъекция прибыли/убытка~~ → стабы (F4);
- ~~Critical: fake-receivable self-mint~~ → минтер = операторский EOA, self-service нет;
- ~~High: single-EOA upgrade authority~~ → off-curve `D6GEJYVt` (Squads PDA) + Squads 5-of-9 `uGLhzjot…` (invoke_signed; authority установлен ровно один раз, апгрейды живые);
- ~~AapmoM8 = huma_owner~~ → это id-seed PDA; huma_owner = off-curve `D6GEJYVt`;
- ~~Calendar February-skip / 30-360 несоответствие~~ → нормализация корректна;
- ~~Латентный overflow как эксплуатируемый~~ → Low-дефект за конфигом (F3).

### 4. Disclosure-план
1. **Cantina** (F1, F2 — EVM in-scope): сабмит при возобновлении программы (пауза);
2. **Прямой disclosure** (F3 + карта точек отказа — Solana): security-канал Huma (docs.huma.finance/ecosystem-resources/security-audits);
3. **White-alerts**: владельцам горячих EOA — рекомендация миграции на Squads/таймлок с minDelay>0.

### 5. Открытые хвосты (не блокируют пакет)
- Audit-gap — ✅ **ЗАКРЫТО**: все 23 Celo-контракта развёрнуты одним батчем **2024-03-27** (blocks 24781398–24781423) — ДО аудита Spearbit (Nov 2024) → неаудированной дельты нет; EVM-поверхность = аудированная;
- Halborn-отчёты — проверено по поисковому индексу: mock-упоминаний нет;
- Карта власти AapmoM8/D6GEJYVt/Squads — ✅ закрыта (rounds 25–35).

### 6. Статус вознаграждения (внешние блокеры)
1. Cantina «Huma Bounty» ($50k) — **программа на паузе**; сабмит подготовлен и готов к подаче при возобновлении;
2. Подача на Cantina требует **аккаунт владельца** (KYC) — нужен ваш аккаунт для финального клика;
3. Solana-пункты (F3, карта точек отказа) — прямой disclosure через security-канал Huma, без баунти-платформы.
