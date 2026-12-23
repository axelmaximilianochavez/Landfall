type Named = { id: string; description: string };

/** 'Clothing', ' clothing ' and 'CLOTHING' are the same name. */
const keyOf = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Another expense on the trip with this name. `editing` is the expense being
 * edited: it may keep the name it already has.
 */
export function sameNameExpense<T extends Named>(expenses: T[], name: string, editing?: Named): T | undefined {
  const key = keyOf(name);
  if (!key || (editing && keyOf(editing.description) === key)) return undefined;
  return expenses.find((expense) => expense.id !== editing?.id && keyOf(expense.description) === key);
}

/** The next free name: 'Lunch' -> 'Lunch 2', then 'Lunch 3'. */
export function freeName(expenses: Named[], name: string): string {
  const taken = new Set(expenses.map((expense) => keyOf(expense.description)));
  const typed = name.trim();
  // 'Lunch 2' counts on from 'Lunch', but 'Room 101' is just a name.
  const numbered = /^(.+) \d+$/.exec(typed)?.[1];
  const base = numbered && taken.has(keyOf(numbered)) ? numbered : typed;
  let next = 2;
  while (taken.has(keyOf(`${base} ${next}`))) next++;
  return `${base} ${next}`;
}
