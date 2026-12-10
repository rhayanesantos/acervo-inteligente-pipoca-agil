/**
 * Nome de trilha legível para a página de métricas.
 *
 * A API devolve nomes como "TRILHA PRODUCT OWNER" (as páginas públicas mostram
 * assim de propósito). Aqui viram "Product Owner":
 * - tira "trilha" do começo, sem diferenciar maiúsculas e minúsculas;
 * - põe cada palavra com a inicial maiúscula;
 * - deixa em minúsculas preposições e artigos curtos, exceto na primeira palavra;
 * - mantém siglas de até 3 letras que vierem em maiúsculas (ex.: "IA", "PO").
 */

const LOWERCASE_WORDS = new Set(["de", "da", "do", "das", "dos", "e", "para", "com", "em"]);

const LOCALE = "pt-BR";

const isAcronym = (word: string) =>
  word.length <= 3 && /\p{L}/u.test(word) && word === word.toLocaleUpperCase(LOCALE);

const capitalize = (word: string) =>
  word.charAt(0).toLocaleUpperCase(LOCALE) + word.slice(1).toLocaleLowerCase(LOCALE);

export function formatTrailName(name: string): string {
  const withoutPrefix = name.trim().replace(/^trilha(?![\p{L}\p{N}])[\s:\-–—]*/iu, "");
  const words = withoutPrefix.split(/\s+/).filter(Boolean);
  if (words.length === 0) return name.trim();

  return words
    .map((word, index) => {
      const lower = word.toLocaleLowerCase(LOCALE);
      // Preposições nunca são siglas: "DE" vira "de" (ou "De" na primeira palavra).
      if (LOWERCASE_WORDS.has(lower)) return index > 0 ? lower : capitalize(word);
      if (isAcronym(word)) return word;
      return capitalize(word);
    })
    .join(" ");
}
