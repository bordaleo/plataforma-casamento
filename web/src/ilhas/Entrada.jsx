import { useState } from 'react';
import { enviar, pedir } from '../lib/api.js';

/** Formulário de entrar ou de criar conta. */
export default function Entrada({ criar = false }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  async function mandar(e) {
    e.preventDefault();
    const campos = Object.fromEntries(new FormData(e.currentTarget));
    setErro(''); setIndo(true);
    try {
      await enviar(criar ? '/conta/criar' : '/conta/entrar', { ...campos, voltar: '/painel' });
      await pedir('/eu');
      location.href = '/painel';
    } catch (x) { setErro(x.message); setIndo(false); }
  }
  return (
    <form className="formulario" onSubmit={mandar}>
      {criar && <label>Seu nome<input name="nome" maxLength="80" autoComplete="name" required /></label>}
      <label>E-mail<input name="email" type="email" maxLength="254" autoComplete="email" required /></label>
      <label>Senha<input name="senha" type="password" minLength={criar ? 10 : undefined} autoComplete={criar ? 'new-password' : 'current-password'} required />
        {criar && <small>Pelo menos 10 letras ou números.</small>}</label>
      <p className="erro" role="alert">{erro}</p>
      <button className="botao" disabled={indo}>{indo ? 'Um instante' : criar ? 'Criar nossa conta' : 'Entrar'}</button>
    </form>
  );
}
