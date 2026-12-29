// A tela inicial mostra uma coisa por vez. Aqui se decide qual, da mais urgente para a que pode esperar.
import { reais } from './contas.js';
import { contagem, nomeDoMes, semPrefixo } from './festa.js';
import { dia, foraDoContrato, maiorFalta } from './frases.js';

const diasDepois = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);

/** Devolve { titulo, texto, botao, faz } ou null. `faz` diz o que o botão abre: { abrir }, { ir } ou { pagar }. */
export function agora(d, s) {
  const e = d.evento, p = s.abertas[0], promessa = d.presentes.flatMap((x) => x.promessas).filter((x) => !x.recebidaEm && (x.avisadaEm || x.mes.slice(0, 7) <= d.hoje.slice(0, 7))).sort((a, b) => !!b.avisadaEm - !!a.avisadaEm)[0], gente = contagem(d.convites);
  const passou = !!e.data && e.data < d.hoje, guardando = s.plano > 0 && s.mesesDeCaixa > 0, combinar = !s.plano && s.mesesDeCaixa > 0;
  const passo = (titulo, texto, botao, faz) => ({ titulo, texto, botao, faz });
  if (s.semOrigem) return passo('De onde veio esse dinheiro?', `Vocês pagaram ${reais(s.semOrigem)} a mais do que está anotado aqui.`, 'Anotar o que entrou', { abrir: { tipo: 'aporte', valor: s.semOrigem } });
  if (p && p.vencimento < d.hoje) return passo(`“${p.item}” venceu`, `${reais(p.valor)} em ${dia(p.vencimento)}. Já pagaram?`, 'Já pagamos', { pagar: p.id });
  const daParcela = p && passo(`“${p.item}” vence ${p.vencimento === d.hoje ? 'hoje' : `em ${dia(p.vencimento)}`}`, s.caixa >= p.valor ? `São ${reais(p.valor)}, e vocês já têm.` : `São ${reais(p.valor)}. Ainda faltam ${reais(p.valor - s.caixa)}.`, ...(p.vencimento <= diasDepois(d.hoje, 7) && s.caixa >= p.valor ? ['Já pagamos', { pagar: p.id }] : ['Ver o que falta pagar', { ir: 'pagar' }]));
  if (p && p.vencimento <= diasDepois(d.hoje, 7)) return daParcela;
  if (!d.aportes.length && !passou) return passo('Comecem com o que já têm', 'Pode ser pouco. O primeiro valor já mostra o que dá para pagar.', 'Anotar o primeiro valor', { abrir: { tipo: 'aporte', antes: true } });
  const falta = maiorFalta(d.hoje, s);
  if (falta) return passo(`O dinheiro não chega em ${falta.mes}`, `${guardando ? `Mesmo guardando ${reais(s.plano)} por mês, faltam` : 'Só com o que já está guardado, faltam'} ${reais(falta.falta)} para as parcelas.`, combinar ? 'Combinar quanto guardar' : 'Ver o que falta pagar', combinar ? { abrir: { tipo: 'plano' } } : { ir: 'pagar' });
  const doPresente = promessa && passo(promessa.avisadaEm ? 'Chegou um presente?' : 'O presente chegou?', `De ${d.convites.find((c) => c.id === promessa.conviteId)?.nome}: ${reais(promessa.valor)}${promessa.avisadaEm ? '. Confiram no banco se já entrou.' : `, para ${nomeDoMes(promessa.mes)}.`}`, 'Ver o presente', { ir: 'presentes' });
  if (passou) return doPresente ?? daParcela ?? null;   // depois da festa não há mais o que preparar
  if (!e.data) return passo('Quando vai ser?', 'Com a data, a conta mostra quanto vocês vão ter no dia.', 'Escolher a data', { abrir: { tipo: 'ajustes' } });
  if (s.semNumero.length) return passo('Para quantas pessoas é o contrato?', `“${s.semNumero[0].nome}” é pago por pessoa. Com esse número, a conta avisa se a lista passar dele.`, 'Contar', { abrir: { tipo: 'item', id: s.semNumero[0].id } });
  if (!d.itens.length) return passo('O que não pode faltar?', 'Ponham a primeira coisa da festa e vejam se o dinheiro já paga.', 'Pôr na festa', { abrir: { tipo: 'item' } });
  const reuniao = (d.fornecedores ?? []).filter((f) => f.reuniaoDia >= d.hoje && f.reuniaoDia <= diasDepois(d.hoje, 3) && f.situacao !== 'Descartado').sort((a, b) => `${a.reuniaoDia}${a.reuniaoHora ?? ''}`.localeCompare(`${b.reuniaoDia}${b.reuniaoHora ?? ''}`))[0];
  if (reuniao) return passo(`Reunião com ${reuniao.nome} ${reuniao.reuniaoDia === d.hoje ? 'hoje' : reuniao.reuniaoDia === diasDepois(d.hoje, 1) ? 'amanhã' : `em ${dia(reuniao.reuniaoDia)}`}`, 'As perguntas já estão separadas. Dá para anotar as respostas durante a conversa.', 'Ver as perguntas', { abrir: { tipo: 'reuniao', id: reuniao.id } });
  if (doPresente) return doPresente;
  if (p && p.vencimento <= diasDepois(d.hoje, 30)) return daParcela;
  if (e.rende === 'NaoInformado' || !e.porMes) return passo(e.rende === 'NaoInformado' ? 'Onde está o dinheiro?' : 'Quanto por mês?', 'Contem onde guardam e quanto combinaram guardar por mês. O resto a gente calcula.', 'Contar', { abrir: { tipo: 'plano' } });
  if (e.pessoas.length < 2 && e.convite) return passo('Falta uma pessoa aqui', 'Mandem o link para quem vai casar com você. Os dois cuidam da mesma conta.', 'Pegar o link', { abrir: { tipo: 'ajustes' } });
  if (!d.convites.length) return passo('Quem não pode faltar?', 'A lista também muda a conta do jantar.', 'Começar a lista', { ir: 'convidados' });
  if ((e.conferidoEm ?? '') < diasDepois(d.hoje, -30)) return passo('Quanto rendeu este mês?', 'Olhem o saldo no banco e digam quanto está lá. Leva meio minuto.', 'Conferir o saldo', { abrir: { tipo: 'saldo' } });
  if (!e.publicado) return passo('O convite está quase pronto', `Falta só pôr no ar o site de ${semPrefixo(e.nome)}.`, 'Preparar o convite', { ir: 'site' });
  if (gente.vao && !d.salao?.some((m) => m.lugares)) return passo(`${gente.vao} já ${gente.vao === 1 ? 'disse' : 'disseram'} que ${gente.vao === 1 ? 'vai' : 'vão'}`, 'Dá para começar a escolher quem senta com quem.', 'Montar o salão', { ir: 'mesas' });
  if (gente.faltam) return passo(`${gente.faltam} ainda não ${gente.faltam === 1 ? 'respondeu' : 'responderam'}`, 'O recado do WhatsApp já vai escrito.', 'Lembrar', { ir: 'convidados' });
  if (s.aMais) return passo('Entrou mais gente na lista', foraDoContrato(s.foraDoContrato[0]), 'Ver o pagamento', { abrir: { tipo: 'pagamento', id: s.foraDoContrato[0].id } });
  return null;
}
