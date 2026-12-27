// Leva ao painel a conta montada no site. Ela só sai do aparelho quando tudo chegou ao servidor.
import { emReais } from './frases.js';

/** Cada valor leva um número próprio, tirado do número do casamento: mandar de novo não grava duas vezes. `soSeFaltar`: o que já chegou, e o casal pode ter mudado no painel, fica como está. `lugar` guarda a ordem do site. */
export function enviosDaConta(conta, { evento, quem, hoje }) {
  const parte = (n) => evento.slice(0, -2) + n.toString(16).padStart(2, '0');
  return [
    ...(conta.guardado > 0 ? [['/aportes', { id: parte(255), quem, valor: emReais(conta.guardado), data: hoje, nota: 'O que já tínhamos', tipo: 'Inicial', soSeFaltar: 'sim' }]] : []),
    ...(conta.porMes > 0 ? [['/guardar', { porMes: emReais(conta.porMes), onde: '', rende: 'NaoInformado', soSeFaltar: 'sim' }]] : []),
    ...conta.itens.map((i, n) => ['/orcamento', { id: parte(n), categoria: 'Festa', descricao: i.nome, previsto: emReais(i.valor), unidades: i.unidades ?? '', minimo: 1, soSeFaltar: 'sim', lugar: n + 1 }]),
  ].map(([caminho, campos]) => ({ chave: campos.id ?? caminho, caminho, campos }));
}

/**
 * Um envio que falha não corta os outros. `guardar` recebe a conta com o que já foi, ou null quando não falta mais nada.
 * `hoje` pergunta o dia ao servidor: a data do aparelho pode estar adiantada, e dinheiro com data futura é recusado.
 */
export async function levarConta(conta, { evento, quem, hoje, enviar, guardar }) {
  let c = conta.levada?.evento === evento ? conta : { ...conta, levada: { evento, foram: [] } };
  guardar(c);
  let faltam;
  try { faltam = enviosDaConta(c, { evento, quem, hoje: await hoje() }).filter((x) => !c.levada.foram.includes(x.chave)); } catch { return false; }
  let falhou = false;
  for (const x of faltam) {
    try { await enviar(x.caminho, x.campos); } catch { falhou = true; continue; }
    guardar(c = { ...c, levada: { evento, foram: [...c.levada.foram, x.chave] } });
  }
  if (!falhou) guardar(null);
  return !falhou;
}
