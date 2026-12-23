const check10 = (nine: string) => {
  const sum = [...nine].reduce((total, digit, i) => total + (10 - i) * Number(digit), 0);
  const key = (11 - (sum % 11)) % 11;
  return key === 10 ? 'X' : String(key);
};
const check13 = (twelve: string) => {
  const sum = [...twelve].reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return String((10 - (sum % 10)) % 10);
};

/** Rend l'ISBN à 13 chiffres, ou null si la clé de contrôle est fausse ou si ce n'est pas un livre. */
export function parseIsbn(text: string): string | null {
  const code = text.replace(/^\s*ISBN(?:-1[03])?\s*:?/i, '').replace(/[\s\u00a0\-‐‑–.]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(code)) {
    if (check10(code.slice(0, 9)) !== code[9]) return null;
    const twelve = `978${code.slice(0, 9)}`;
    return twelve + check13(twelve);
  }
  // 979-0 est réservé aux partitions de musique.
  if (!/^97[89]\d{10}$/.test(code) || code.startsWith('9790')) return null;
  return check13(code.slice(0, 12)) === code[12] ? code : null;
}

/** Ancienne forme à 10 caractères ; elle n'existe pas pour les ISBN en 979. */
export function toIsbn10(isbn: string): string | null {
  if (!isbn.startsWith('978')) return null;
  const nine = isbn.slice(3, 12);
  return nine + check10(nine);
}

/** Texte tapé qui ressemble à un ISBN, juste ou faux. */
export const looksLikeIsbn = (text: string) => /^(?:ISBN\D*)?[\d\s\-‐‑–.]{9,}[\dXx]\s*$/i.test(text) && text.replace(/\D/g, '').length >= 9;
