import { useEffect, useRef, useState } from 'react';
import { Pt } from './Marca.jsx';
import { enviar, pedir } from '../lib/api.js';
import { juntar } from '../lib/frases.js';
import { Formulario } from './painel/Janela.jsx';

/** Cada pessoa apaga a própria conta. Antes, lê o que acontece com cada casamento. */
export default function ApagarConta() {
  const [d, setD] = useState(null), [estado, setEstado] = useState('abrindo');
  const abrir = () => pedir('/conta/apagar').then((x) => { setD(x); setEstado('ok'); }, (x) => (x.status === 401 ? entrar() : setEstado('falhou')));
  useEffect(() => { abrir(); }, []);
  // A tela inteira troca: o foco vai para o título novo, e o leitor de tela lê o que aconteceu.
  const fim = useRef(null), semResposta = useRef(false);
  useEffect(() => { fim.current?.focus(); }, [estado]);
  const apagar = async ({ senha }) => {
    let para;
    try { para = await enviar('/conta/apagar', { senha, retrato: d.retrato }); }
    catch (x) {
      // Saiu em outra aba, e a conta continua existindo. Mas, se um toque anterior ficou sem resposta, foi ele que pode ter apagado.
      if (x.status === 401) return semResposta.current ? setEstado('sumiu') : entrar();
      semResposta.current ||= !x.codigo;
      if (x.codigo === 'contamudou') await abrir();
      // A resposta pode ter se perdido depois de a conta sair: pergunta ao servidor antes de pedir para tentar de novo.
      else if (!x.codigo && !(await pedir('/eu').catch(() => ({ id: 1 }))).id) return setEstado('sumiu');
      throw x;
    }
    esquecer(); setEstado(para.includes('carta=nao') ? 'semcarta' : 'foi');
  };
  if (estado === 'abrindo') return <p role="status">Abrindo</p>;
  if (estado === 'falhou') return <><h1>Não deu para abrir.</h1><p>Pode ser a conexão. Recarregue a página.</p></>;
  if (estado === 'foi' || estado === 'semcarta') return <div><h1 ref={fim} tabIndex={-1}>A sua conta foi apagada<Pt /></h1><p>{estado === 'foi' ? 'Um último e-mail confirma isso.' : 'Esta tela é a confirmação: não vai e-mail desta vez.'}</p><p><a className="quieto" href="/">Ir para o site</a></p></div>;
  if (estado === 'sumiu') return <div><h1 ref={fim} tabIndex={-1}>Você saiu da conta<Pt /></h1><p>A conexão caiu no meio, e a conta não está mais aberta aqui. Para saber se ela foi apagada, tente entrar. Se ainda der, é só apagar de novo.</p><p><a className="quieto" href="/entrar">Entrar</a></p></div>;
  const some = d.casamentos.filter((c) => !c.outros.length), fica = d.casamentos.filter((c) => c.outros.length);
  return <><h1>Apagar a sua conta<Pt /></h1><p>A conta é a do e-mail <strong className="endereco">{d.email}</strong>.</p>
    {some.length > 0 && <section><h2>O que é apagado inteiro</h2><ul>{some.map((c) => <li key={c.id}><strong>{c.nome}</strong></li>)}</ul><p>Só você cuida {some.length > 1 ? 'destes casamentos' : 'deste casamento'}. Somem as contas, os contratos, os convidados e as respostas, os presentes, as mesas e as fotos. O convite sai do ar na hora.</p></section>}
    {fica.length > 0 && <section><h2>O que continua sem você</h2><ul>{fica.map((c) => <li key={c.id}><strong>{c.nome}</strong><span>Fica com {juntar(c.outros)}, com tudo o que vocês anotaram, até o seu nome onde ele aparece. O link do buffet e o de chamar alguém param de valer. Se a chave Pix dos presentes é sua, tire antes, e quem fica põe a dele. Uma troca que você pediu e ainda não vale é cancelada.</span></li>)}</ul></section>}
    {!d.casamentos.length && <p>Você não cuida de nenhum casamento aqui. Somem o seu nome, o e-mail e a senha.</p>}
    <p>Depois de apagar, não trazemos a conta de volta. Os dados ainda ficam nas nossas cópias de segurança, que só usamos se o site inteiro precisar ser recuperado. Cada cópia é apagada em até 30 dias ou, se o computador que a guarda ficar desligado nesse prazo, assim que ele ligar.</p>
    <Formulario botao="Apagar a minha conta" fazendo="Apagando" enviar={apagar}>
      <label className="marcar"><input type="checkbox" required /> Entendi que não dá para desfazer</label>
      <label>A sua senha<input name="senha" type="password" autoComplete="current-password" required /></label></Formulario>
    <p><a className="quieto" href="/painel">Ficar com a conta</a></p></>;
}

const entrar = () => location.replace('/entrar?' + new URLSearchParams({ voltar: '/apagar-conta' }));

/** Tudo o que este site guardou no aparelho era desta conta. */
const esquecer = () => { try { localStorage.clear(); sessionStorage.clear(); } catch { /* navegador sem armazenamento */ } };
