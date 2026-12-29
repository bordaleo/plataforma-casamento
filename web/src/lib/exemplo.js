// Casal fictício usado em todo o site. Os números são os mesmos em todas as cenas.
export const nomes = ['Vó Dita', 'Seu Osmar', 'Tia Nice', 'Madrinha Ivone'];
export const pagos = [...nomes.slice(0, 3)];
export const depois = ['Prima Tati', 'Beto da banda', 'Júlia e Caio', 'Dona Cida'];
export const ritmo = 150000;                                   // média guardada por mês
export const parcelasDoCartorio = [{ mes: 1, valor: 75000 }, { mes: 2, valor: 75000 }];
export const casal = { nomes: 'Marina e Davi', lugar: 'Tiradentes, MG', guardado: 740000, meta: 3210000, convidados: 90 };
export const itens = [
  { id: 'cartorio', nome: 'Cartório', valor: 150000, contratado: true },
  { id: 'dj', nome: 'DJ', valor: 220000 },
  { id: 'jantar', nome: 'Jantar', valor: 1440000, unidades: 90 },
  { id: 'foto', nome: 'Fotógrafa', valor: 430000 },
  { id: 'roupa', nome: 'Vestido e terno', valor: 320000 },
  { id: 'salao', nome: 'Salão do sítio', valor: 650000 },
];
