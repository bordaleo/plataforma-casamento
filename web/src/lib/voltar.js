// Quem veio pelo convite do par e esqueceu a senha volta para o convite, e não para a tela de quem começa do zero.
const doConvite = /^\/convite\/[\w-]+$/;
export const ehConvite = (caminho) => doConvite.test(caminho ?? '');

/** Para onde ir depois de entrar: o que o endereço pede, ou o convite que ficou esperando a troca da senha. */
export const paraOnde = (pedido, esperando) => pedido || (ehConvite(esperando) ? esperando : '/painel');

export const conviteEsperando = {
  ler: () => { try { return localStorage.getItem('convite'); } catch { return null; } },
  por: (caminho) => { try { if (ehConvite(caminho)) localStorage.setItem('convite', caminho); else localStorage.removeItem('convite'); } catch { /* navegador sem armazenamento */ } },
};

/** Os links de entrar, criar conta e trocar a senha levam junto o lugar para onde a pessoa ia. */
export function levarJunto(voltar) {
  document.querySelectorAll('.entrada-meio :is(a[href="/entrar"], a[href="/criar-conta"], a[href="/esqueci-a-senha"])').forEach((a) => { a.search = new URLSearchParams({ voltar }); });
}
