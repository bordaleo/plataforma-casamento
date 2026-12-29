import { useEffect, useState } from 'react';
import { enviar, pedir } from '../lib/api.js';
import { Formulario } from './painel/Janela.jsx';

/** A mensagem vai para o e-mail de quem cuida do site. Aqui não fica cópia. */
export default function Contato() {
  const [aberto, setAberto] = useState(null), [email, setEmail] = useState(''), [foi, setFoi] = useState(false);
  useEffect(() => { pedir('/contato').then((x) => setAberto(x.aberto), () => setAberto('falhou')); pedir('/eu').then((x) => x.email && setEmail((y) => y || x.email), () => {}); }, []);
  if (foi) return <p className="aviso" role="status">A mensagem foi. A resposta chega no e-mail que você escreveu. <button type="button" className="elo" onClick={() => setFoi(false)}>Mandar outra</button></p>;
  if (aberto === null) return <p role="status">Abrindo</p>;
  if (aberto === 'falhou') return <p>Não deu para abrir. Pode ser a conexão. Recarregue a página.</p>;
  if (!aberto) return <p>O contato ainda não está aberto. Ele abre junto com o site.</p>;
  return <Formulario botao="Mandar" fazendo="Mandando" enviar={async ({ email, mensagem }) => { await enviar('/contato', { email, mensagem }); setFoi(true); }}>
    <label>O seu e-mail<input name="email" type="email" maxLength="254" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
    <label>A mensagem<textarea name="mensagem" rows="7" maxLength="4000" required /><small>Não mande senha nem dado de banco. A gente nunca pede.</small></label></Formulario>;
}
