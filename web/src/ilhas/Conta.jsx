import { Pt } from './Marca.jsx';
import { useEffect, useState } from 'react';
import { enviar, pedir } from '../lib/api.js';
import { juntar } from '../lib/frases.js';
import { erros } from '../lib/erros.js';
import { conviteEsperando, depoisDeConfirmar, ehConvite, levarJunto } from '../lib/voltar.js';
import { Formulario } from './painel/Janela.jsx';

export function Esqueci() {
  const [foi, setFoi] = useState(false), [convite, setConvite] = useState(null);
  useEffect(() => { const para = new URLSearchParams(location.search).get('voltar'); if (para) levarJunto(para); if (ehConvite(para)) setConvite(para); }, []);
  if (foi) return <p className="aviso" role="status">Se este e-mail tiver conta, o link chega em instantes. Ele vale por 2 horas.{convite && ' Depois de trocar a senha neste aparelho, você volta para o convite. Em outro aparelho, abra de novo o link do convite.'}</p>;
  return <Formulario botao="Mandar o link" enviar={async (c) => { await enviar('/conta/esqueci', c); if (convite) conviteEsperando.por(convite); setFoi(true); }}>
    <label>E-mail<input name="email" type="email" maxLength="254" autoComplete="email" required /></label></Formulario>;
}

export function NovaSenha() {
  // O endereço só existe no navegador: a página já vem pronta do servidor.
  const [vencido, setVencido] = useState(false);
  useEffect(() => { const q = new URLSearchParams(location.search); if (!q.get('u') || !q.get('t')) setVencido(true); }, []);
  if (vencido) return <><p className="erro" role="alert">{erros.link}</p><p><a className="botao" href="/esqueci-a-senha">Pedir outro link</a></p></>;
  const mandar = async (c) => { const q = new URLSearchParams(location.search); try { location.href = await enviar('/conta/nova-senha', { ...c, u: q.get('u'), t: q.get('t') }); } catch (x) { if (x.codigo === 'link') setVencido(true); throw x; } };
  return <Formulario botao="Trocar a senha" enviar={mandar}>
    <label>Nova senha<input name="senha" type="password" minLength="10" autoComplete="new-password" required /><small>Pelo menos 10 letras ou números.</small></label></Formulario>;
}

/** Depois de criar a conta: o código que chegou por e-mail, e o conserto de quem digitou o endereço errado. */
export function ConfirmarEmail() {
  const [eu, setEu] = useState(null), [falhou, setFalhou] = useState(false), [trocando, setTrocando] = useState(false), [recado, setRecado] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), [mandou, setMandou] = useState(false), [porSenha, setPorSenha] = useState(false), [pedidos, setPedidos] = useState(0);
  const pedido = () => new URLSearchParams(location.search).get('voltar'), voltar = () => depoisDeConfirmar(pedido(), conviteEsperando.ler());
  // Quando o código não sai ou travou, o link da senha também confirma o e-mail.
  const socorro = (codigo) => setPorSenha(['semvaga', 'codigotravado'].includes(codigo));
  const abrir = async () => {
    try {
      const x = await pedir('/eu');
      if (!x.id) return location.replace('/entrar?' + new URLSearchParams({ voltar: voltar() }));
      if (x.confirmado) return location.replace(voltar());
      setEu(x); setFalhou(false);
      return x;
    } catch { setFalhou(true); }
  };
  useEffect(() => {
    // O aviso vale uma vez: quem recarrega a página amanhã não pode ler que o código acabou de sair.
    const q = new URLSearchParams(location.search), aviso = q.get('aviso');
    if (aviso === 'codigo') setMandou(true); else if (aviso === 'demais') setErro(erros.codigosdemais); else if (aviso === 'semvaga') { setErro(erros.semvaga); socorro(aviso); }
    if (aviso) { q.delete('aviso'); history.replaceState(null, '', location.pathname + '?' + q); }
    if (ehConvite(pedido())) conviteEsperando.por(pedido());   // quem fecha a aba para ler o e-mail ainda volta ao convite
    abrir();
  }, []);
  const pedirCodigo = async () => { setPedidos(pedidos + 1); setErro(''); setRecado(''); socorro(); setIndo(true); try { await enviar('/conta/codigo'); setRecado(mandou ? 'Mandamos de novo.' : ''); setMandou(true); } catch (x) { setErro(x.message); socorro(x.codigo); } setIndo(false); };
  const trocar = async (c) => {
    // Se a resposta de antes se perdeu, o e-mail já mudou: mostra o que está gravado.
    try { await enviar('/conta/email', c); } catch (x) { if (x.codigo !== 'mesmoemail' || eu.email.toLowerCase() === c.email.trim().toLowerCase()) throw x; }
    if (await abrir()) { setTrocando(false); setMandou(true); setErro(''); socorro(); setRecado('E-mail corrigido.'); }
  };
  const outraConta = () => <p><a className="elo" href={'/entrar?' + new URLSearchParams({ voltar: voltar() })}>Entrar com outra conta</a> ou <a className="elo" href="/apagar-conta">apagar esta</a></p>;
  if (falhou) return <><p>Não deu para abrir. Pode ser a conexão.</p><button type="button" className="botao" onClick={abrir}>Tentar de novo</button></>;
  if (!eu) return <p role="status">Abrindo</p>;
  if (trocando) return <><Formulario key="email" botao="Usar este e-mail" enviar={trocar}><label>E-mail certo<input name="email" type="email" maxLength="254" autoComplete="email" defaultValue={eu.email} required autoFocus /></label></Formulario><button type="button" className="quieto" onClick={() => setTrocando(false)}>Voltar</button>{outraConta()}</>;
  return <><p>{mandou ? 'Mandamos um código de 6 números para ' : 'Para continuar, confirme que este e-mail é seu: '}<strong className="endereco">{eu.email}</strong>.{mandou && ' Olhe também a caixa de spam.'}</p>
    {recado && <p className="aviso" role="status">{recado}</p>}
    <Formulario key="codigo" escolha={pedidos} botao="Confirmar" enviar={async (c) => { socorro(); try { location.href = await enviar('/conta/confirmar', { ...c, voltar: voltar() }); } catch (x) { socorro(x.codigo); throw x; } }}>
      <label>Código<input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength="12" required autoFocus /><small>O código vale por meia hora.</small></label></Formulario>
    {erro && <p className="erro" role="alert">{erro}</p>}
    {porSenha && <p><a className="elo" href={'/esqueci-a-senha?' + new URLSearchParams({ voltar: voltar() })}>Esqueci a senha</a></p>}
    <div className="outras-saidas"><button type="button" className="quieto" disabled={indo} onClick={pedirCodigo}>{indo ? 'Mandando' : mandou ? 'Mandar de novo' : 'Mandar o código'}</button><button type="button" className="quieto" onClick={() => { setErro(''); setRecado(''); setTrocando(true); }}>O e-mail está errado</button></div>{outraConta()}</>;
}

/** Quem recebeu o link do par. Sem login, passa por Entrar e volta para cá. */
export function Convite() {
  const [c, setC] = useState(null);
  const [estado, setEstado] = useState('abrindo'), [meus, setMeus] = useState([]);
  useEffect(() => {
    const codigo = location.pathname.split('/')[2];
    if (!codigo) return setEstado('incompleto');
    pedir(`/convite/${encodeURIComponent(codigo)}`).then(async (x) => {
      const eu = await pedir('/eu').catch(() => null);
      if (!eu) return setEstado('falhou');
      if (!eu.confirmado) return location.replace('/confirmar-email?' + new URLSearchParams({ voltar: location.pathname }));
      conviteEsperando.por(null); setC(x); setEstado('ok');
    }, async (x) => {
      if (x.status === 401) return location.replace('/entrar?' + new URLSearchParams({ voltar: location.pathname }));
      if (x.status !== 404) return setEstado('falhou');
      conviteEsperando.por(null);
      // Quem já entrou por este link e toca nele de novo não precisa de outro: precisa do painel.
      setMeus((await pedir('/eu').catch(() => null))?.eventos ?? []); setEstado('vencido');
    });
  }, []);
  if (estado === 'abrindo') return <p role="status">Abrindo o convite</p>;
  if (estado === 'vencido') return <><h1>Este link já foi usado ou trocado<Pt /></h1>{meus.length > 0 ? <><p>Você já cuida de {juntar(meus.map((e) => e.nome))}. Se foi você quem usou o link, está tudo certo.</p><a className="botao" href="/painel">Abrir o painel</a></> : <p>Cada link serve para uma pessoa só. Peça outro a quem mandou.</p>}</>;
  if (estado === 'incompleto') return <><h1>Este link veio incompleto<Pt /></h1><p>Copie o endereço inteiro ou peça de novo a quem mandou.</p></>;
  if (estado === 'falhou') return <><h1>Não deu para abrir.</h1><p>Pode ser a conexão. Recarregue a página.</p></>;
  return <><h1>{c.quem} chamou você<Pt /></h1><p>Para cuidar juntos de <strong>{c.nome}</strong>. Vocês dois vão ver e mudar as mesmas contas.</p>
    <Formulario botao="Entrar na conta de vocês" enviar={async () => { location.href = await enviar(location.pathname); }} /></>;
}
