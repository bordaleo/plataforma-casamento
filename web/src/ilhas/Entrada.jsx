import { useEffect, useState } from 'react';
import { enviar } from '../lib/api.js';
import { reais } from '../lib/contas.js';
import { conviteEsperando, ehConvite, levarJunto, paraOnde } from '../lib/voltar.js';

const avisos = { 'email-enviado': 'Se este e-mail tiver conta, o link chega em instantes.', 'senha-trocada': 'Senha trocada. Já pode entrar.' };

/** Formulário de entrar ou de criar conta. */
export default function Entrada({ criar = false }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [aviso, setAviso] = useState('');
  const [voltar, setVoltar] = useState('/painel');
  const [conta, setConta] = useState(null);
  useEffect(() => { if (criar) try { const c = JSON.parse(localStorage.conta); if (Array.isArray(c.itens) && c.guardado >= 0) setConta(c); } catch { /* sem conta montada no site */ } }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search), para = paraOnde(q.get('voltar'), conviteEsperando.ler()), convite = ehConvite(para);
    setAviso(avisos[q.get('aviso')] ?? '');
    if (q.get('erro') === 'link') setErro('Este link não vale mais. Peça outro.');
    setVoltar(para);
    if (convite) setAviso(q.get('aviso') === 'senha-trocada' ? 'Senha trocada. Entre para aceitar o convite.' : 'Entre ou crie sua conta para aceitar o convite.');
    if (para !== '/painel') levarJunto(para);
  }, []);
  async function mandar(e) {
    e.preventDefault();
    const campos = Object.fromEntries(new FormData(e.currentTarget));
    setErro(''); setIndo(true);
    try {
      location.href = await enviar(criar ? '/conta/criar' : '/conta/entrar', { ...campos, voltar });
    } catch (x) { setErro(x.message); setIndo(false); }
  }
  return (
    <form className="formulario" method="post" onSubmit={mandar}>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {conta && !aviso && <p className="aviso">A conta de vocês está guardada: {reais(conta.guardado)}{conta.porMes > 0 && ` e mais ${reais(conta.porMes)} por mês`}.</p>}
      {criar && <label>Seu nome<input name="nome" maxLength="80" autoComplete="name" required /></label>}
      <label>E-mail<input name="email" type="email" maxLength="254" autoComplete="email" required /></label>
      <label>Senha<input name="senha" type="password" minLength={criar ? 10 : undefined} autoComplete={criar ? 'new-password' : 'current-password'} required />
        {criar && <small>Pelo menos 10 letras ou números.</small>}</label>
      <p className="erro" role="alert">{erro}</p>
      <button className="botao" disabled={indo}>{indo ? 'Um instante' : criar ? 'Criar nossa conta' : 'Entrar'}</button>
      {criar && <p className="miudo">É grátis e não pede cartão. O dinheiro continua no banco de vocês; aqui vocês só anotam. Ao criar a conta, você concorda com os <a className="elo" href="/termos" target="_blank">termos de uso</a> e a <a className="elo" href="/privacidade" target="_blank">privacidade</a>.</p>}
    </form>
  );
}
