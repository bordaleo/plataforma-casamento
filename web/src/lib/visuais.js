/** As caras que o convite pode ter. Cada uma muda letra, cor e composição; o conteúdo é sempre o mesmo. */
export const visuais = [
  { id: 'cartaz', nome: 'Cartaz', frase: 'Colorido e direto' },
  { id: 'classico', nome: 'Clássico', frase: 'Papel, moldura e retrato oval' },
  { id: 'azulejo', nome: 'Azulejo', frase: 'Azul, branco e geometria' },
  { id: 'jornal', nome: 'Jornal', frase: 'O casamento na primeira página' },
  { id: 'cinema', nome: 'Cinema', frase: 'Cartaz de filme, para festa à noite' },
  { id: 'bossa', nome: 'Bossa', frase: 'Capa de disco dos anos 60' },
];
export const visualDe = (id) => (visuais.find((v) => v.id === id) ?? visuais[0]).id;
