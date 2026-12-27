import { Pt } from './Marca.jsx';
import { useEffect, useState } from 'react';
import { enviar, pedir } from '../lib/api.js';
import { juntar } from '../lib/frases.js';
import { conviteEsperando, ehConvite, levarJunto } from '../lib/voltar.js';
import { Formulario } from './painel/Janela.jsx';

export function Esqueci() {
  const [foi, setFoi] = useState(false), [convite, setConvite] = useState(null);
  useEffect(() => { const para = new URLSearchParams(location.search).get('voltar'); if (para) levarJunto(para); if (ehConvite(para)) setConvite(para); }, []);
  if (foi) return <p className="aviso" role="status">Se este e-mail tiver conta, o link chega em instantes. Ele vale por 2 horas.{convite && ' Depois de trocar a senha neste aparelho, você volta para o convite. Em outro aparelho, abra de novo o link do convite.'}</p>;
  return <Formulario botao="Mandar o link" enviar={async (c) => { await enviar('/conta/esqueci', c); if (convite) conviteEsperando.por(convite); setFoi(true); }}>
    <label>E-mail<input name="email" type="email" maxLength="254" autoComplete="email" required /></label></Formulario>;
}

export function NovaSenha() {
  const mandar = async (c) => { const q = new URLSearchParams(location.search); location.href = await enviar('/conta/nova-senha', { ...c, u: q.get('u'), t: q.get('t') }); };
  return <Formulario botao="Trocar a senha" enviar={mandar}>
    <label>Nova senha<input name="senha" type="password" minLength="10" autoComplete="new-password" required /><small>Pelo menos 10 letras ou números.</small></label></Formulario>;
}

/** Quem recebeu o link do par. Sem login, passa por Entrar e volta para cá. */
export function Convite() {
  const [c, setC] = useState(null);
  const [estado, setEstado] = useState('abrindo'), [meus, setMeus] = useState([]);
  useEffect(() => {
    pedir(`/convite/${encodeURIComponent(location.pathname.split('/')[2] ?? '')}`).then((x) => { conviteEsperando.por(null); setC(x); setEstado('ok'); }, async (x) => {
      if (x.status === 401) return location.replace('/entrar?' + new URLSearchParams({ voltar: location.pathname }));
      if (x.status !== 404) return setEstado('falhou');
      conviteEsperando.por(null);
      // Quem já entrou por este link e toca nele de novo não precisa de outro: precisa do painel.
      setMeus((await pedir('/eu').catch(() => null))?.eventos ?? []); setEstado('vencido');
    });
  }, []);
  if (estado === 'abrindo') return <p role="status">Abrindo o convite</p>;
  if (estado === 'vencido') return <><h1>Este link já foi usado ou trocado<Pt /></h1>{meus.length > 0 ? <><p>Você já cuida de {juntar(meus.map((e) => e.nome))}. Se foi você quem usou o link, está tudo certo.</p><a className="botao" href="/painel">Abrir o painel</a></> : <p>Cada link serve para uma pessoa só. Peça outro a quem mandou.</p>}</>;
  if (estado === 'falhou') return <><h1>Não deu para abrir.</h1><p>Pode ser a conexão. Recarregue a página.</p></>;
  return <><h1>{c.quem} chamou você<Pt /></h1><p>Para cuidar juntos de <strong>{c.nome}</strong>. Vocês dois vão ver e mudar as mesmas contas.</p>
    <Formulario botao="Entrar na conta de vocês" enviar={async () => { location.href = await enviar(location.pathname); }} /></>;
}
