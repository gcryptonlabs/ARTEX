# Профессиональные агенты форка (recon / verifier / report)

Форк добавляет три агента поверх восьми встроенных. Все они работают как
чат-агенты (страница «Чат» или чат задачи): выберите агента и поставьте задачу
текстом. Промпты редактируются в UI (Система → Агенты) с историей версий.

## recon — пассивная разведка

**Зачем:** отделить фазу Intelligence Gathering от активных атак (PTES).
Агент собирает инвентарь активов и поверхность атаки до первого активного
действия, не дублируя работу воркера.

**Инструменты:** `list_assets`, `insert_assets`, `list_companies`,
`list_findings`, `web_search`, интерактивный шелл (только пассивные команды:
subfinder/amass в passive-режиме, dig, whois, curl публичных страниц),
ScopeSentry MCP (`mcp__scopesentry__*`).

**Пример задачи:**
> Собери пассивную разведку по скоупу задачи: поддомены, сертификаты,
> технологии, точки входа. Заполни insert_assets и закончи сводкой
> attack surface без активных проверок.

## verifier — независимая верификация находок

**Зачем:** убрать ложные срабатывания до попадания в отчёт. Проверяет каждую
находку по записанному трафику (не по словам автора).

**Инструменты:** `list_findings`, `list_task_findings`, `get_finding_retest_context`,
`get_finding_traffic`, `traffic_search`, `traffic_get`, `traffic_messages`,
`diff_identity`, `list_assets`, `update_finding_report`, `get_task_node_detail`.

**Пример задачи:**
> Проверь все находки critical/high этой задачи по записанному трафику.
> По каждой вынеси вердикт VERIFIED / NEEDS EVIDENCE / FALSE POSITIVE
> с одной строкой обоснования и запиши verification_status.

## report — клиентский отчёт

**Зачем:** превратить технические находки в деловой отчёт на языке заказчика —
резюме для руководства, оценка риска, приоритеты ремедиации.

**Инструменты:** `list_findings`, `list_task_findings`, `list_assets`,
`list_companies`, `get_finding_traffic`, `get_task_node_detail`.

**Пример задачи:**
> Составь клиентский отчёт по задаче: executive summary, таблица находок,
> бизнес-влияние и рекомендации по каждой, методология и скоуп. Выдай
> Markdown — я скормлю его в scripts/report-docx.py.

## Жизненный цикл

1. Задача создаётся → **recon** строит инвентарь (или воркер, если фаза пропущена).
2. Воркеры/планировщик находят уязвимости → **reporter** пишет технические отчёты.
3. **verifier** подтверждает/отклоняет находки по трафику.
4. **report** собирает клиентский Markdown → `scripts/report-docx.py` → DOCX.

## Технические детали

- Агенты создаются one-time сидами при старте (`recon_agent_seed_v1`,
  `verifier_agent_seed_v1`, `report_agent_seed_v1` в настройках) — ключи
  `recon`/`verifier`/`report` не конфликтуют с пользовательскими агентами.
- Промпты — в `agent_prompts` с версионированием; дефолты в
  `agent/promptcatalog.go` (`BuiltinPromptSeeds`).
- Биндинги инструментов — в `server/orchestration.go` (seed-функции).
