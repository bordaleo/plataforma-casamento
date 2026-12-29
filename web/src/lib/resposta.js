import { oQueMudou } from './reenvio.js';

/** O convite no formato do formulário de resposta. */
export const comoEsta = (v) => Object.fromEntries([...v.pessoas.flatMap((p) => [[`r_${p.id}`, p.resposta], [`c_${p.id}`, p.restricao ?? '']]), ['recado', v.recado ?? '']]);

/**
 * O que vai ao servidor: a resposta de cada um e, do resto, só o que esta pessoa mudou. "de_" leva o que ela tinha visto antes de escrever.
 * `base` é o convite que ela viu, `meus`, só os campos em que ela mexeu, e `foram`, os envios que ficaram sem resposta.
 */
export function paraMandar(pessoas, base, meus, foram = []) {
  const tem = { ...base, ...meus }, agora = { recado: tem.recado.trim() }, respostas = {};
  for (const { id } of pessoas) {
    respostas[`r_${id}`] = agora[`r_${id}`] = tem[`r_${id}`];
    agora[`c_${id}`] = tem[`r_${id}`] === 'Vai' ? tem[`c_${id}`].trim() : '';   // quem não vai não precisa dizer o que não come
  }
  return { ...oQueMudou(Object.fromEntries(Object.keys(agora).map((k) => [k, base[k]])), agora, foram), ...respostas };
}

/** O que outra pessoa gravou nos mesmos campos em que esta mexeu. O que esta mesma já mandou, em um envio que ficou sem resposta, não é de outra. O que um conflito anterior já mostrou (`ja`) continua, enquanto for diferente. */
export const doOutro = (base, gravado, meus, mandei, ja = {}) => Object.fromEntries(Object.entries(gravado).filter(([k, v]) => k in meus && (v !== base[k] || k in ja) && v !== meus[k].trim() && !mandei.some((x) => x[k]?.trim() === v)));
