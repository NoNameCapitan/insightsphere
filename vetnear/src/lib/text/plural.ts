const rules = new Intl.PluralRules("uk");

/** Ukrainian noun form for a count: plural(5, "місце", "місця", "місць") → "місць". */
export function plural(n: number, one: string, few: string, many: string): string {
  const form = rules.select(n);
  return form === "one" ? one : form === "few" ? few : many;
}
