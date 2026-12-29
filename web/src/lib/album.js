// As fotos a mais do convite: quantas cabem e como se arrumam, sem cortar ninguém. Sem React, para ter teste.
import { temPlano } from './planos.js';

/** O servidor tem o mesmo limite em RotasDoAlbum.Maximo. */
export const maximoDeFotos = 12;

/** O que o convidado vê: sem o plano as fotos continuam guardadas, mas saem do convite. */
export const albumDoConvite = (d) => (temPlano(d, 'Cerimonia') ? d.album ?? [] : []);

/**
 * Reparte as fotos em fileiras, na ordem do casal. Em cada fileira todas ficam com a mesma altura e ninguém perde a cabeça no corte.
 * `cabe` é quanto de largura uma fileira pede, em alturas: perto de 1,6 no celular e de 3,6 no computador.
 */
export function emFileiras(fotos, cabe) {
  const r = fotos.map((f) => f.proporcao / 1000), melhor = [{ custo: 0, de: 0 }];
  // No celular a mesma parte da fileira dá menos espaço, então a foto em pé precisa de uma parte maior.
  const minima = cabe < 2.5 ? .22 : .16;
  for (let ate = 1; ate <= r.length; ate++) for (let soma = 0, menor = Infinity, de = ate - 1; de >= 0; de--) {
    soma += r[de]; menor = Math.min(menor, r[de]);
    // Ao lado de uma panorâmica, a foto em pé viraria uma tirinha: melhor uma fileira para cada.
    const custo = melhor[de].custo + Math.log(soma / cabe) ** 2 + (menor / soma < minima ? 6 : 0);
    if (!melhor[ate] || custo < melhor[ate].custo) melhor[ate] = { custo, de, soma };
  }
  const l = [];
  for (let ate = r.length; ate > 0; ate = melhor[ate].de) l.unshift({ fotos: fotos.slice(melhor[ate].de, ate), soma: melhor[ate].soma });
  // Uma foto em pé, sozinha em tela larga, passaria da altura da tela: a fileira encolhe e fica no meio.
  return l.map((f) => ({ ...f, parte: Math.min(1, f.soma / (cabe * .55)) }));
}
