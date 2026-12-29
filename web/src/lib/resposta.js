/** O convite no formato do formulário de resposta. */
export const comoEsta = (v) => Object.fromEntries([...v.pessoas.flatMap((p) => [[`r_${p.id}`, p.resposta], [`c_${p.id}`, p.restricao ?? '']]), ['recado', v.recado ?? '']]);

/**
 * O que vai ao servidor: a resposta de cada um e, do resto, só o que esta pessoa mudou. "de_" leva o que ela tinha visto antes de escrever.
 * `base` é o convite que ela viu, e `meus`, só os campos em que ela mexeu.
 */
export function paraMandar(pessoas, base, meus) {
  const agora = { ...base, ...meus }, vai = {};
  const por = (k, valor) => { if (valor !== base[k].trim()) Object.assign(vai, { [k]: valor, [`de_${k}`]: base[k] }); };
  for (const { id } of pessoas) {
    Object.assign(vai, { [`r_${id}`]: agora[`r_${id}`], [`de_r_${id}`]: base[`r_${id}`] });
    por(`c_${id}`, agora[`r_${id}`] === 'Vai' ? agora[`c_${id}`].trim() : '');   // quem não vai não precisa dizer o que não come
  }
  por('recado', agora.recado.trim());
  return vai;
}

/** O que outra pessoa gravou nos mesmos campos em que esta mexeu. O que esta mesma já mandou, em um envio que ficou sem resposta, não é de outra. */
export const doOutro = (base, gravado, meus, mandei) => Object.fromEntries(Object.entries(gravado).filter(([k, v]) => k in meus && v !== base[k] && v !== meus[k].trim() && !mandei.some((x) => x[k]?.trim() === v)));
