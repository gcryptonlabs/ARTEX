// Russian integer cardinals have three forms. Keep placeholders intact for t().
type Forms = readonly [one: string, few: string, many: string];
type Template = Partial<Record<Intl.LDMLPluralRule, string>>;

function counted([one, few, many]: Forms, prefix: string | [string, string] = "", suffix = ""): Template {
  const [singular, plural] = typeof prefix === "string" ? [prefix, prefix] : prefix;
  return {
    one: `${singular}{count} ${one}${suffix}`,
    few: `${plural}{count} ${few}${suffix}`,
    many: `${plural}{count} ${many}${suffix}`,
  };
}

const tasks: Forms = ["задача", "задачи", "задач"];
const tasksAccusative: Forms = ["задачу", "задачи", "задач"];
const calls: Forms = ["вызов", "вызова", "вызовов"];
const files: Forms = ["файл", "файла", "файлов"];
const assets: Forms = ["актив", "актива", "активов"];
const archives: Forms = ["архив", "архива", "архивов"];
const conversations: Forms = ["диалог", "диалога", "диалогов"];
const errors: Forms = ["ошибка", "ошибки", "ошибок"];
const requests: Forms = ["запрос", "запроса", "запросов"];
const tools: Forms = ["инструмент", "инструмента", "инструментов"];
const records: Forms = ["запись", "записи", "записей"];
const findings: Forms = ["находка", "находки", "находок"];

const templates = new Map<string, Template>([
  ["{count} archives", counted(archives)],
  ["{count} archives could not be deleted", counted(archives, "Не удалось удалить ")],
  ["{count} assets", counted(assets)],
  ["{count} assets in total", counted(assets, "Всего ")],
  ["{count} backups", counted(["резервная копия", "резервные копии", "резервных копий"])],
  ["{count} calls", counted(calls)],
  ["{count} calls in total", counted(calls, "Всего ")],
  ["{count} chars", counted(["символ", "символа", "символов"])],
  ["{count} consecutive failures", counted(errors, "", " подряд")],
  ["{count} conversations running", counted(["активный диалог", "активных диалога", "активных диалогов"])],
  ["{count} days ago", counted(["день", "дня", "дней"], "", " назад")],
  ["{count} hours ago", counted(["час", "часа", "часов"], "", " назад")],
  ["{count} minutes ago", counted(["минуту", "минуты", "минут"], "", " назад")],
  ["{count} errors", counted(errors)],
  ["{count} events", counted(["событие", "события", "событий"])],
  ["{count} findings total", counted(findings, "Всего ")],
  ["{count} flows selected", counted(["поток", "потока", "потоков"], ["Выбран ", "Выбрано "])],
  ["{count} lines", counted(["строка", "строки", "строк"])],
  ["{count} missed calls", counted(["пропущенный вызов", "пропущенных вызова", "пропущенных вызовов"])],
  ["{count} missing skills", counted(["навык", "навыка", "навыков"], ["Отсутствует ", "Отсутствуют "])],
  ["{count} more errors", counted(errors, "Ещё ")],
  [
    "{count} new broadcasts · Back to latest",
    counted(["новое объявление", "новых объявления", "новых объявлений"], "", " · К последним"),
  ],
  ["{count} nodes in total", counted(["узел", "узла", "узлов"], "Всего ")],
  ["{count} records", counted(records)],
  ["{count} requests", counted(requests)],
  ["{count} tasks", counted(tasks)],
  ["{count} tasks are not yet categorized.", counted(tasks, "", " без категории.")],
  [
    "{count} tasks could not be archived: {details}",
    counted(tasksAccusative, "Не удалось архивировать ", " · {details}"),
  ],
  ["{count} tasks could not be moved: {details}", counted(tasksAccusative, "Не удалось переместить ", " · {details}")],
  [
    "{count} tasks could not be moved: {details} and more",
    counted(tasksAccusative, "Не удалось переместить ", " · {details} и др."),
  ],
  ["{count} tasks could not be restored", counted(tasksAccusative, "Не удалось восстановить ")],
  [
    "{count} tasks currently use this category. Renaming updates the task list accordingly.",
    counted(tasks, "В этой категории сейчас ", ". После переименования список задач обновится."),
  ],
  ["{count} tasks failed to delete: {details}", counted(tasksAccusative, "Не удалось удалить ", " · {details}")],
  [
    "{count} tasks failed to delete: {details} and more",
    counted(tasksAccusative, "Не удалось удалить ", " · {details} и др."),
  ],
  ["{count} tasks failed: {details}", counted(tasks, "", " с ошибками · {details}")],
  ["{count} tasks failed: {details} and more", counted(tasks, "", " с ошибками · {details} и др.")],
  ["{count} tools", counted(tools)],
  ["{count} tools discovered", counted(tools, ["Обнаружен ", "Обнаружено "])],
  ["{count} turns", counted(["ход", "хода", "ходов"])],
  ["{count} type keywords", counted(["ключевое слово", "ключевых слова", "ключевых слов"], "", " для типов")],
  ["{count} warnings", counted(["предупреждение", "предупреждения", "предупреждений"])],
  ["Approve {count} request(s)?", counted(requests, "Одобрить ", "?")],
  ["Archive {count} tasks", counted(tasksAccusative, "Архивировать ")],
  ["Bind {count} traffic records", counted(records, "Привязать ", " трафика")],
  ["Bound {count} traffic records", counted(records, ["Привязана ", "Привязано "], " трафика")],
  [
    "Delete {count} selected conversations?",
    counted(["выбранный диалог", "выбранных диалога", "выбранных диалогов"], "Удалить ", "?"),
  ],
  [
    "Delete {count} selected tasks?",
    counted(["выбранную задачу", "выбранные задачи", "выбранных задач"], "Удалить ", "?"),
  ],
  ["Delete {count} tasks", counted(tasksAccusative, "Удалить ")],
  ["Deleted {count} assets", counted(assets, ["Удалён ", "Удалено "])],
  ["Deleted {count} conversations", counted(conversations, ["Удалён ", "Удалено "])],
  ["Deleted {count} findings", counted(findings, ["Удалена ", "Удалено "])],
  ["Deleted {count} tasks", counted(tasks, ["Удалена ", "Удалено "])],
  ["Deleted {count} tasks ({details})", counted(tasks, ["Удалена ", "Удалено "], " ({details})")],
  ["Deleted {count} traffic records", counted(records, ["Удалена ", "Удалено "], " трафика")],
  [
    "Deleted {count} traffic records older than the retention window",
    counted(records, ["Удалена ", "Удалено "], " трафика старше окна хранения"),
  ],
  ["Deny {count} request(s)?", counted(requests, "Отклонить ", "?")],
  ["Failed to delete {count} conversations: {details}", counted(conversations, "Не удалось удалить ", " · {details}")],
  ["Found {count} tools", counted(tools, ["Найден ", "Найдено "])],
  ["Loaded {count} models", counted(["модель", "модели", "моделей"], ["Загружена ", "Загружено "])],
  ['Moved {count} tasks to "{target}"', counted(tasks, ["Перемещена ", "Перемещено "], " в «{target}»")],
  ["Paused {count} tasks", counted(tasks, ["Приостановлена ", "Приостановлено "])],
  ["Permanently delete {count} task archives?", counted(archives, "Безвозвратно удалить ", " задач?")],
  ["Purged {count} traffic records", counted(records, ["Удалена ", "Удалено "], " трафика")],
  [
    "Purged {count} traffic records, freeing {size} of storage",
    counted(records, ["Удалена ", "Удалено "], " трафика. Освобождено {size}"),
  ],
  ["Register {count} entries", counted(records, "Зарегистрировать ")],
  ["Resumed {count} tasks", counted(tasks, ["Возобновлена ", "Возобновлено "])],
  [
    "Saved; {count} invalid lines",
    counted(["некорректная строка", "некорректные строки", "некорректных строк"], "Сохранено · "),
  ],
  ["Scope updated, {count} entries in total", counted(records, "Область проверки обновлена. Всего ")],
  [
    "Search test succeeded · {backend} returned {count} results",
    counted(["результат", "результата", "результатов"], "Проверка поиска прошла успешно · {backend} вернул "),
  ],
  ["Skill installed: {name} ({count} files)", counted(files, "Установлен навык «{name}» (", ")")],
  ["This category contains {count} tasks.", counted(tasks, "В этой категории ", ".")],
  [
    "This will permanently delete {count} asset records. This action cannot be undone.",
    counted(
      records,
      ["Будет безвозвратно удалена ", "Будут безвозвратно удалены "],
      " об активах. Это действие нельзя отменить.",
    ),
  ],
  ["Uploaded {count} files", counted(files, ["Загружен ", "Загружено "])],
  [
    "Turbo mode accepts approvals automatically for {count} unfinished tasks. Block rules and other network controls still apply.",
    counted(
      ["незавершённой задачи", "незавершённых задач", "незавершённых задач"],
      "В режиме Турбо одобрения автоматически принимаются для ",
      ". Блок-правила и другие сетевые ограничения продолжают действовать.",
    ),
  ],
  [
    "Unapproved scope entries: {count}. Worker egress is deny-by-default, and an unapproved entry grants nothing until an operator approves it.",
    counted(
      ["неподтверждённая запись области", "неподтверждённые записи области", "неподтверждённых записей области"],
      "",
      ". Исходящий доступ исполнителя запрещён по умолчанию; неподтверждённая запись ничего не открывает, пока оператор её не одобрит.",
    ),
  ],
]);

const rules = new Intl.PluralRules("ru");

/** Unlisted keys and fractional values keep the neutral wording from ru.json. */
export function russianPlural(key: string, count: number): string | undefined {
  const forms = templates.get(key);
  if (!forms || !Number.isSafeInteger(count)) return undefined;
  return forms[rules.select(count)];
}
