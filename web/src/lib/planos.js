// O que é de cada plano. O servidor tem a mesma lista em Dominio/Planos.cs e é quem recusa; aqui é para avisar antes.
// O preço não mora aqui: vem do servidor.
const ordem = ['Gratis', 'Cerimonia', 'FestaCompleta'];
export const nomeDoPlano = { Gratis: 'Grátis', Cerimonia: 'Cerimônia', FestaCompleta: 'Festa Completa' };

/** Na ordem em que aparecem: a recomendada primeiro. Só entra aqui o que já funciona. */
export const planos = [
  { id: 'FestaCompleta', frase: 'O convite, o painel e as mesas com a cara de vocês.', tem: ['Nosso modelo: o convite com as cores, a letra e a montagem de vocês', 'Os outros 5 visuais, e até 12 fotos além da capa', 'Cada convidado acha a mesa e escolhe a cadeira', 'Mais de uma versão do salão, para comparar', 'Um link para o buffet, com as mesas e o que cada um não come', 'Plaquinhas, cartões de lugar e lista da entrada para imprimir', 'O painel nas cores de vocês', 'Convite sem a nossa assinatura'] },
  { id: 'Cerimonia', frase: 'O convite com mais fotos e mais opções prontas.', tem: ['5 visuais de convite, com Jornal e Cinema', 'Até 12 fotos no convite, além da capa', 'Convite sem a nossa assinatura', 'Tudo o que está no Grátis'] },
  { id: 'Gratis', frase: 'Tudo o que ajuda a pagar a festa.', tem: ['Dinheiro, parcelas e contratos', 'Fornecedores e reuniões', 'Convidados e confirmação de presença', 'Presentes por Pix, sem taxa nossa', 'Montar o salão e marcar os lugares', '3 visuais de convite, com a nossa assinatura no fim'] },
];
export const promessas = ['Paga uma vez só. Vale até 90 dias depois da festa, mesmo se a data mudar.', 'Desistiram em até 7 dias? O dinheiro volta inteiro.', 'Nada do que vocês guardaram é apagado por causa do plano.'];

export const maiorOuIgual = (tem, pede) => ordem.indexOf(tem) >= ordem.indexOf(pede);
/** Sem `planos` (o casal de exemplo) ou com eles desligados, tudo está liberado. */
export const temPlano = (d, pede) => !d.planos?.ligados || maiorOuIgual(d.evento.plano, pede);
const dosVisuais = { jornal: 'Cerimonia', cinema: 'Cerimonia', cor: 'FestaCompleta' };
export const planoDoVisual = (id) => dosVisuais[id] ?? 'Gratis';
/** O plano que falta para usar este visual, ou null. */
export const faltaParaOVisual = (d, id) => (temPlano(d, planoDoVisual(id)) ? null : planoDoVisual(id));
/** Quanto o casal paga para ir a este plano: quem já comprou o do meio paga só a diferença. Nulo se o preço ainda não foi posto. */
export function quantoPaga(precos, de, para) {
  const de_ = (id) => (id === 'Gratis' ? 0 : precos?.[id[0].toLowerCase() + id.slice(1)] ?? null), [ja, quer] = [de_(de), de_(para)];
  return ja == null || quer == null ? null : Math.max(0, quer - ja);
}
