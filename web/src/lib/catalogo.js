// Sugestões prontas. `loja` é a faixa de preço vista em lojas brasileiras (fontes em web/fotos/PRECOS.md). `total` nunca passa dela.
export const PRECOS_VISTOS_EM = '2026-12-27';
const r = (v) => v * 100;
const item = (grupo, id, nome, descricao, total, partes, loja, ...termos) => ({ grupo, id, nome, descricao, total: r(total), partes, loja: loja && loja.map(r), termos, mesmos: iguais[id] });
// Outros nomes do mesmo produto: com eles o preço de loja também vale.
const iguais = { panelas: ['jogo de panela'], 'jantar-louca': ['jogo de jantar'], talheres: ['jogo de talheres'], airfryer: ['air fryer', 'fritadeira', 'fritadeira elétrica'], 'jogo-cama': ['roupa de cama'], ferro: ['ferro de passar roupa'], aspirador: ['aspirador robô'], lavadora: ['lavadora', 'lavadora de roupas', 'máquina de lavar roupa'], tv: ['tv', 'televisão'], 'micro-ondas': ['microondas'], batedeira: ['batedeira'], malas: ['mala de viagem'], 'panela-ferro': ['panela de ferro'] };
export const catalogo = [
  item('cozinha', 'panelas', 'Jogo de panelas', 'Para o arroz de todo dia e o jantar com vocês.', 390, 3, [280, 500], 'panela', 'jogo de panela', 'frigideira', 'cacarola'),
  item('cozinha', 'panela-pressao', 'Panela de pressão', 'O feijão de domingo agradece.', 200, 2, [150, 290], 'panela de pressao', 'pressao'),
  item('cozinha', 'panela-ferro', 'Panela de ferro esmaltada', 'Dura mais do que a receita.', 600, 4, [330, 1000], 'panela de ferro', 'cocotte', 'panela esmaltada'),
  item('cozinha', 'tacas', 'Seis taças de vinho', 'Para brindar quando vocês vierem.', 150, 1, [120, 200], 'taca', 'copo', 'vinho'),
  item('cozinha', 'assadeiras', 'Travessas de forno', 'A lasanha já tem onde ir.', 150, 1, [130, 270], 'assadeira', 'travessa', 'refratario', 'forma'),
  item('cozinha', 'tabua', 'Tábua de madeira', 'Queijo, pão e conversa.', 140, 1, [110, 190], 'tabua'),
  item('cozinha', 'jantar-louca', 'Aparelho de jantar', 'Pratos iguais, pela primeira vez.', 360, 3, [245, 500], 'aparelho de jantar', 'louca', 'prato', 'jogo de jantar'),
  item('cozinha', 'talheres', 'Faqueiro', 'Garfo para todo mundo que vier.', 200, 2, [100, 350], 'faqueiro', 'talher'),
  item('cozinha', 'facas', 'Jogo de facas', 'Para nunca mais brigar com o tomate.', 170, 1, [110, 260], 'faca'),
  item('cozinha', 'airfryer', 'Airfryer', 'A batata frita de terça-feira.', 340, 2, [250, 420], 'airfryer', 'air fryer', 'fritadeira'),
  item('cozinha', 'liquidificador', 'Liquidificador', 'Vitamina, sopa e bolo de cenoura.', 200, 2, [110, 300], 'liquidificador', 'mixer'),
  item('cozinha', 'cafeteira', 'Cafeteira', 'O primeiro café do dia por sua conta.', 590, 4, [430, 690], 'cafeteira', 'maquina de cafe', 'cafe'),
  item('cozinha', 'batedeira', 'Batedeira planetária', 'O bolo de aniversário sai de casa.', 360, 3, [280, 450], 'batedeira'),
  item('casa', 'toalhas', 'Jogo de toalhas', 'Macias e só nossas.', 200, 2, [120, 300], 'toalha', 'roupao'),
  item('casa', 'travesseiros', 'Dois travesseiros', 'Um para cada lado da cama.', 150, 1, [120, 210], 'travesseiro'),
  item('casa', 'luminaria', 'Luminária', 'Luz baixa para ler antes de dormir.', 130, 1, [90, 200], 'luminaria', 'abajur'),
  item('casa', 'jogo-cama', 'Jogo de cama', 'Lençol bom muda o dia.', 420, 3, [400, 550], 'jogo de cama', 'lencol', 'roupa de cama'),
  item('casa', 'edredom', 'Edredom', 'Para o frio que a gente vai dividir.', 400, 3, [270, 570], 'edredom', 'cobertor', 'manta', 'coberta'),
  item('casa', 'ferro', 'Ferro de passar', 'A camisa do trabalho sai lisa.', 150, 1, [100, 220], 'ferro de passar', 'ferro', 'vaporizador'),
  item('casa', 'aspirador', 'Robô aspirador', 'Ele limpa, a gente descansa.', 560, 4, [330, 770], 'aspirador', 'robo'),
  item('grandes', 'geladeira', 'Geladeira', 'Muita gente junta enche uma geladeira.', 3000, 20, [2500, 3400], 'geladeira', 'refrigerador'),
  item('grandes', 'lavadora', 'Máquina de lavar', 'A roupa da festa vai ser a primeira.', 1800, 12, [1600, 2050], 'maquina de lavar', 'lavadora', 'lava e seca'),
  item('grandes', 'fogao', 'Fogão', 'Onde tudo vai começar.', 1500, 10, [1000, 2100], 'fogao', 'cooktop', 'forno'),
  item('grandes', 'sofa', 'Sofá', 'Com lugar para visita.', 1700, 10, [1250, 2200], 'sofa', 'poltrona'),
  item('grandes', 'colchao', 'Colchão', 'O presente que a gente usa toda noite.', 1600, 10, [1100, 2200], 'colchao', 'cama box', 'cama'),
  item('grandes', 'tv', 'TV para a sala', 'Para o filme de sexta.', 2300, 15, [2050, 2750], 'tv', 'televisao', 'televisor'),
  item('grandes', 'micro-ondas', 'Micro-ondas', 'Esquenta a janta de quem chega tarde.', 580, 4, [450, 700], 'micro ondas', 'microondas'),
  item('viagem', 'viagem-jantar', 'Um jantar na viagem', 'A gente pede a sobremesa por você.', 200, 5, null, 'jantar na viagem', 'restaurante', 'jantar a dois'),
  item('viagem', 'viagem-passeio', 'Um passeio na lua de mel', 'E a primeira foto vai para você.', 250, 6, null, 'passeio', 'barco', 'mergulho', 'trilha'),
  item('viagem', 'viagem-hotel', 'Uma noite de hotel', 'Janela aberta e nenhuma pressa.', 450, 3, null, 'hotel', 'pousada', 'diaria', 'hospedagem'),
  item('viagem', 'viagem-aviao', 'Um pedaço da passagem', 'O assento da janela é seu.', 1500, 10, null, 'passagem', 'aviao', 'voo'),
  item('viagem', 'viagem-praia', 'Um dia de praia', 'Água de coco, sombra e nada mais.', 120, 4, null, 'praia', 'lua de mel', 'viagem'),
  item('viagem', 'cafe-na-cama', 'Café na cama', 'Na primeira manhã depois da festa.', 90, 4, null, 'cafe na cama', 'cafe da manha'),
  item('viagem', 'malas', 'Duas malas de viagem', 'Para esta viagem e as próximas.', 720, 5, [640, 790], 'mala'),
  item('comeco', 'mercado', 'A primeira compra do mês', 'Geladeira cheia na volta da viagem.', 150, 4, null, 'mercado', 'compra do mes', 'feira'),
  item('comeco', 'pizza', 'Uma noite de pizza', 'Quando ninguém quiser cozinhar.', 90, 6, null, 'pizza'),
  item('comeco', 'cinema', 'Cinema com pipoca', 'Um sábado por sua conta.', 100, 4, null, 'cinema', 'pipoca'),
  item('comeco', 'massagem', 'Massagem para dois', 'Depois de meses de planilha.', 300, 2, null, 'massagem', 'spa'),
  item('comeco', 'planta', 'Uma planta para a casa', 'A gente promete regar.', 80, 3, null, 'planta', 'vaso', 'flor'),
  item('comeco', 'brinde', 'O brinde de um ano', 'Guardado para o primeiro aniversário de casamento.', 180, 2, null, 'brinde', 'champanhe', 'espumante'),
];
// Só foto: para os presentes que pagam a festa e os que o casal inventar.
export const outrasFotos = ['festa-mesa', 'festa-pista', 'festa-foto', 'festa-bolo', 'casa-chaves', 'cachorro'];
