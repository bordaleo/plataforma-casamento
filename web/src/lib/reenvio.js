const deOutra = ['mudouconvite', 'mudouproposta', 'jarespondido'];

/**
 * O que mandar: os campos que mudaram desde a base, e também os que já tinham ido em um envio sem resposta, porque aquele envio pode ter gravado.
 * "de_" vai sempre, com a base inteira: é com ela que o servidor sabe como a conta ficaria depois de cada envio.
 */
export function oQueMudou(base, agora, foram = [], igual = (a, b) => a.trim() === b.trim()) {
  const vai = {};
  for (const [k, era] of Object.entries(base)) {
    if (k in agora && (!igual(agora[k], era) || foram.some((x) => k in x))) vai[k] = agora[k];
    vai[`de_${k}`] = era;
  }
  return vai;
}

/** Um convite do casal no formato do formulário. */
export const conviteDe = (c) => Object.fromEntries([['nome', c.nome], ...c.pessoas.flatMap((p) => [[`p_${p.id}`, p.nome], [`r_${p.id}`, p.resposta], [`c_${p.id}`, p.restricao ?? '']])]);

/**
 * Um formulário que pode ser mandado de novo depois de uma queda. A tela relê os dados quando a conexão cai, e a releitura já pode trazer o que esta pessoa gravou:
 * por isso a base fica parada desde o primeiro envio sem resposta até um dar certo ou outra pessoa ter mudado.
 * `monta` recebe a base e os envios sem resposta e devolve os campos; `envia` devolve os dados de depois, ou nada se a tela não conseguiu ler.
 */
export function reenvio() {
  let presa = null, foram = [];
  return async (base, monta, envia) => {
    const b = { ...base, ...presa }, vai = monta(b, foram);
    try {
      const r = await envia(vai);
      foram = [];
      // Gravou, mas a tela continua com os dados de antes: a base passa a ser o que esta pessoa mandou.
      presa = r === undefined ? Object.fromEntries(Object.keys(b).map((k) => [k, vai[k] ?? b[k]])) : null;
      return r;
    } catch (x) {
      if (x.semResposta) { presa = b; foram = [...foram, vai]; }
      else if (deOutra.includes(x.codigo)) { presa = null; foram = []; }
      throw x;
    }
  };
}
