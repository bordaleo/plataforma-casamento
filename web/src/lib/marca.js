// O nome aparece no site e no sistema só a partir daqui. Provisório: o dono ainda vai escolher. Os e-mails usam o de appsettings.json, e um teste confere se os dois são iguais.
export const marca = { nome: 'Noivos em Dia', frase: 'Casem sem dever nada a ninguém.' };

/** O logo em minúsculas, partido no último "i", que leva o ponto de ouro. Nome sem "i" sai inteiro, sem o ponto. */
export function letrasDoLogo(nome = marca.nome) {
  const t = nome.toLowerCase(), n = t.lastIndexOf('i');
  return n < 0 ? { antes: t, i: false, depois: '' } : { antes: t.slice(0, n), i: true, depois: t.slice(n + 1) };
}
