// O aviso de primeiro acesso: o convite e o painel podem ficar com a cara do casal, até onde o plano deixa.
import { planoDoVisual, temPlano } from './planos.js';
import { escreverVisual, lerVisual, mudarVisual, visuais } from './visuais.js';

const CHAVE = 'boas-vindas', guardado = () => { try { return localStorage; } catch { return null; } };   // navegador sem armazenamento
const vistas = (onde) => { try { const l = JSON.parse(onde.getItem(CHAVE)); return Array.isArray(l) ? l : []; } catch { return []; } };
/** Uma vez por casamento, e só no começo: ninguém mexeu no visual, o convite não está no ar e nada foi fechado. */
export const mostrarBoasVindas = (d, onde = guardado()) => !d.exemplo && !d.evento.visual && !d.evento.cara && !d.evento.publicado && !d.itens?.some((i) => i.contratado != null) && !!onde && !vistas(onde).includes(d.evento.id);
export const viuBoasVindas = (id, onde = guardado()) => { try { onde.setItem(CHAVE, JSON.stringify([...new Set([...vistas(onde), id])])); } catch { /* aparece de novo na próxima vez */ } };

/** O modelo montado no site antes de criar a conta. Vem do aparelho: só passa o que é um visual de verdade. */
export const modeloDoSite = (onde = guardado()) => { try { const v = lerVisual(onde.getItem('modelo')); return v.visual === 'cor' ? escreverVisual(v) : null; } catch { return null; } };
export const esquecerModelo = (onde = guardado()) => { try { onde.removeItem('modelo'); } catch { /* sem armazenamento */ } };
/** O que falta mudar no convite para ele ficar como o modelo do site. */
export const mudancasDoModelo = (modelo, salvo) => mudarVisual('', salvo, lerVisual(modelo));

/** O que este casal já pode mudar. */
export function oQuePodem(d) {
  const quantos = visuais.filter((v) => temPlano(d, planoDoVisual(v.id))).length;
  return { quantos, tudo: temPlano(d, 'FestaCompleta') };
}
