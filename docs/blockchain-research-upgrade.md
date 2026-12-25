# Анализ: блокчейн-исследования в ARTEX — чего не хватает и план апгрейда

Дата: 25.12.2026. Основание: разбор живой задачи №37 (исследование смарт-контрактов
Butter Network, запущена 24.12) + инвентаризация образа воркера + чтение кода гейтов.

## 1. Факты из задачи №37 (доказательства из трассировки)

- Масштаб: 23 119 действий, 45 инструментов, **508 ошибок**, 11 находок, 388 фактов.
- Прямые слова воркеров (из трассировки):
  - «**No blockchain-specific tools.** I'll use curl through the proxy to query explorers and RPC endpoints»;
  - «**Etherscan API needs an API key. I don't have one.**»;
  - «**The platform blocks even read-only RPC calls** to ethereum-rpc.publicnode.com… so it's treated [as mutation]»;
  - «bscscan.com is **approval_pending** — I'll do independent work and not wait»;
  - «Etherscan pages are JS-rendered but…» (скрейпинг HTML-страниц Cloudflare).
- 329 упоминаний блокеров в выводах (approval_pending / blocked / api key).

## 2. Диагноз: почему «работа получилась слабоватой»

Не проблема модели или методологии — проблема инструментария и гейтов:

1. **В воркере НЕТ блокчейн-инструментов.** Проверено в образе: cast, forge, anvil,
   chisel, solc, slither, echidna, geth, heimdall, node.js — отсутствуют все. Воркеры
   писали JSON-RPC-клиенты на python/curl вручную (6558 bash-вызовов, 325 ошибок).
   Каждый шаг — велосипед вместо готовой команды.
2. **Read-only RPC блокируется мутационным гейтом.** `intercept/stateful_guard.go`
   (`ClassifyHTTPAction`) считает любой POST с телом мутацией. JSON-RPC `eth_call`,
   `eth_getCode`, `eth_getStorageAt` и т.п. — read-only по своей природе, но для
   платформы это «мутация» → «mutation lease for host eth» / «pre-mutation baseline
   required» → чтение состояния контракта (основа всего исследования!) встало.
3. **Explorer без API-ключа.** Etherscan/Bscscan API требуют ключ — его нет.
   Правильная альтернатива — **Sourcify API (открытый, без ключа)** и
   4byte.directory — не использовались, потому что воркеры о них не знали
   (нет скилла-методики).
4. **Approval-трение на новых хостах.** Каждый новый публичный сервис
   (bscscan.com, RPC-эндпоинты) → approval_pending → ожидание оператора →
   простой воркеров. Для исследовательских публичных API нужен каталог
   предодобрённых доменов.
5. **Нет пути для «живого» PoC.** Отправка транзакций справедливо заблокирована,
   но нет штатного пути реконструкции инцидента: локальный **форк цепи**
   (`anvil --fork-url <RPC> --fork-block-number <блок>`), где мутации локальны и
   гейт их не блокирует.

## 3. План апгрейда (по приоритету)

### P0 — разблокировать чтение блокчейна (код)
- В `ClassifyHTTPAction` распознавать JSON-RPC: read-only методы
  (`eth_call`, `eth_get*`, `eth_chainId`, `net_version`, `eth_blockNumber`,
  `eth_estimateGas`, `eth_feeHistory`) — read-only; `eth_sendTransaction`,
  `eth_sendRawTransaction` — мутация (без изменений).
- Эффект: немедленно разблокирует текущую задачу №37.

### P0 — блокчейн-инструменты в образ воркера
- **Foundry** (cast/forge/anvil/chisel, один статический бинарь ~40 МБ) — must-have;
- **solc** (компилятор, для проверки PoC-контрактов);
- **heimdall** (декомпилятор EVM-байткода — для неверифицированных контрактов);
- **slither + solc-select** (статический аудитор исходников Solidity);
- **echidna** (property-based фаззинг контрактов);
- python: `web3`, `eth-account` (уже есть pycryptodome/requests);
- опционально: node.js + ethers/hardhat; `solana-cli` (+spl-token), если нужен Solana.

### P1 — скилл-методика «smart-contract-recon»
- Источники без ключей: Sourcify (verified source по адресу), 4byte.directory
  (сигнатуры селекторов), explorer-страницы только как fallback;
- Чек-лист: цепь → verified source → ABI → proxy-детект (EIP-1967/1822/2535 слоты
  implementation/admin/beacon) → owner/роли → storage layout → upgradeability-риски →
  критичные функции (setOwner, initialize, delegatecall, selfdestruct, approve) →
  RPC-вызовы eth_getStorageAt/eth_call для проверки фактов;
- Реконструкция инцидентов: tx по хэшу → receipt/logs → trace (через публичный
  RPC debug_traceTransaction или Tenderly API) → локальный форк → повтор сценария.

### P1 — доступы и предодобрённые домены
- Завести бесплатный Etherscan/Bscscan API-ключ → `task_credentials`/env воркера;
- Каталог предодобрённых исследовательских доменов (опциональная настройка):
  `sourcify.dev`, `repo.sourcify.dev`, `4byte.directory`, `api.etherscan.io`,
  `bscscan.com`, `polygonscan.com`, `*.publicnode.com`, `rpc.ankr.com`,
  `eth.llamarpc.com` — снимает approval-трение (по аналогии с research toolset).

### P2 — дальше
- Интеграция Tenderly API (trace/state-diff) по ключу — глубокий разбор транзакций;
- Отдельный агент-специализация «blockchain» (промпт + тулсет + скилл) для
  контрактных исследований;
- Solana: solana-cli + anchor + Helius RPC (если появятся Solana-проекты).

## 4. Статус реализации (25.12.2026)

- [x] P0 код-фикс JSON-RPC read-only (`intercept/stateful_guard.go`, тесты в
  `TestClassifyHTTPActionCommandFlags`) — коммит a199d791;
- [x] P0 инструменты в `Dockerfile.worker`: Foundry v1.11.0, solc 0.8.28 (sha256),
  heimdall 0.9.3, echidna v2.4.0, solana-cli v4.5.2, slither/solc-select/web3/
  eth-account — коммит 3e32f4ec;
- [x] P1 скилл `skills/smart-contract-recon`;
- [x] P1 предодобрённые research-домены: `server.ToolingResearchBase` +
  `ARTEX_RESEARCH_SCOPE_EXTRA` (sourcify, 4byte, explorers, публичные RPC);
- [x] P2 агент `blockchain` (сид + промпт + биндинги, interactive shell);
- [ ] P1 Etherscan/Bscscan API-ключ — на стороне заказчика: завести бесплатный
  ключ и положить в task_credentials (`save_task_credential`), скилл его подхватит;
- [ ] P2 Tenderly API — по ключу заказчика.

## 5. Что НЕ трогаем

- Задачу №37 не закрываем — исследование продолжается; P0-фиксы будут доступны
  новым интентам после пересборки панели/воркера.
- Мутационные блокировки (отправка реальных транзакций) остаются как есть —
  это осознанная защита; PoC переносятся в локальный форк.
