// Quem veio pelo convite do par e esqueceu a senha volta para o convite, e não para a tela de quem começa do zero.
const doConvite = /^\/convite\/[\w-]+$/;
export const ehConvite = (caminho) => doConvite.test(caminho ?? '');

/** Para onde ir depois de entrar: o que o endereço pede, ou o convite que ficou esperando a troca da senha. */
export const paraOnde = (pedido, esperando) => pedido || (ehConvite(esperando) ? esperando : '/painel');

/** Só caminhos deste site: um link não pode levar a outro lugar. */
export const daqui = (caminho) => (/^\/(?![/\\])[^\s\p{Cc}]*$/u.test(caminho ?? '') ? caminho : '/painel');

/** Depois de confirmar o e-mail: quem veio de um convite, fechou a página e voltou pelo painel ainda vai para o convite. */
export const depoisDeConfirmar = (pedido, esperando) => { const para = daqui(pedido); return ['/painel', '/eventos'].includes(para) && ehConvite(esperando) ? esperando : para; };

/** Espera 2 horas, o mesmo que vale o link da senha. Depois disso, quem entrar neste aparelho pode ser outra pessoa. */
const PRAZO = 2 * 60 * 60 * 1000;
export const conviteEsperando = {
  ler: (agora = Date.now()) => { try { const { caminho, desde } = JSON.parse(localStorage.getItem('convite')); return agora >= desde && agora - desde < PRAZO ? caminho : null; } catch { return null; } },
  por: (caminho, agora = Date.now()) => { try { if (ehConvite(caminho)) localStorage.setItem('convite', JSON.stringify({ caminho, desde: agora })); else localStorage.removeItem('convite'); } catch { /* navegador sem armazenamento */ } },
};

/** Os links de entrar, criar conta e trocar a senha levam junto o lugar para onde a pessoa ia. */
export function levarJunto(voltar) {
  document.querySelectorAll('.entrada-meio :is(a[href="/entrar"], a[href="/criar-conta"], a[href="/esqueci-a-senha"])').forEach((a) => { a.search = new URLSearchParams({ voltar }); });
}
