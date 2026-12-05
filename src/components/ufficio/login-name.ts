/** Nome utente leggibile: per i login interni (…@x.cantiere.local) mostra utente@impresa (il login accetta questa forma breve). */
export function displayLoginServer(login: string | null) {
  if (!login) return null;
  return login.endsWith(".cantiere.local") ? login.replace(/\.cantiere\.local$/, "") : login;
}
