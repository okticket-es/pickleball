// cómo se enseña a un jugador: «Juan M.» en listas y «JM» en su avatar, a partir del nombre de su cuenta de google

/** «Juan Mier Montoto» → «Juan M.»; un nombre suelto se queda igual. */
export function shortName(full: string): string {
  const [first = '', second] = full.trim().split(/\s+/);
  return second ? `${first} ${second[0]!.toUpperCase()}.` : first;
}

/** «Juan Mier» → «JM»; «Juan» → «J». */
export function initialsOf(full: string): string {
  return full.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}
