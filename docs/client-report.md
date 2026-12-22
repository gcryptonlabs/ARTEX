# Клиентские отчёты (DOCX)

`scripts/report-docx.py` собирает профессиональный отчёт о тестировании на
проникновение в формате DOCX (python-docx) из трёх источников:

1. **metadata.json** — данные проекта:
   ```json
   {
     "project": "Тестирование на проникновение веб-приложений example.com",
     "client": "Заказчик (№ договора)",
     "date": "2026-12-22",
     "tester": "gcryptonlabs (ARTEX 0.7.2-ru)",
     "start": "2026-12-15",
     "end": "2026-12-21",
     "targets": ["example.com", "api.example.com"],
     "scope": "Опционально: текстовое описание объёма работ",
     "tools": ["nmap", "httpx", "nuclei", "sqlmap", "…"]
   }
   ```
2. **findings.json** — список находок; поля соответствуют таблице `findings`
   ARTEX (`id`, `severity`, `vulnclass`, `name`, `summary`, `evidence`,
   `verification_status`, `verification_note` — рекомендации; дополнительно
   `asset` для актива).
3. **report.md** — полный отчёт агента (идёт в приложение А).

## Запуск

```sh
python3 scripts/report-docx.py \
  --meta export/meta.json \
  --findings export/findings.json \
  --report-md export/report.md \
  --out report.docx
```

Требуется `pip install python-docx`.

## Структура документа

1. **Резюме для руководства** — скоуп, период, статистика по критичности,
   итоговая оценка риска (вычисляется автоматически), топ-3 приоритетные
   находки, гриф конфиденциальности.
2. **Методология** — PTES + OWASP WSTG, список использованных средств.
3. **Сводная таблица находок** — ID, критичность (цветовая маркировка),
   класс, название, статус проверки.
4. **Детали находок** — описание, доказательства, рекомендации по каждой.
5. **Приложение А** — полный текст отчёта агента.

## Экспорт данных из ARTEX (пример)

```sql
-- meta
SELECT json_build_object(
  'project', name,
  'start', to_char(created_at, 'YYYY-MM-DD'),
  'end',   to_char(COALESCE(now(), now()), 'YYYY-MM-DD'),
  'tester', 'gcryptonlabs (ARTEX)',
  'targets', (SELECT array_agg(value) FROM task_scope WHERE task_id = t.id AND kind='domain')
) FROM tasks t WHERE t.id = <task_id>;

-- findings
SELECT json_agg(json_build_object(
  'id', id, 'severity', severity, 'vulnclass', vulnclass, 'name', name,
  'summary', summary, 'evidence', evidence,
  'verification_status', verification_status, 'verification_note', verification_note
)) FROM findings WHERE task_id = <task_id>;
```

Дальнейшие планы: автосборка DOCX из UI (кнопка «Экспорт отчёта» на странице
задачи) и PDF-вариант.
