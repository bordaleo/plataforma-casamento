import '../../estilos/salao.css';
import { useEffect, useMemo, useState } from 'react';
import { juntar } from '../../lib/frases.js';
import { chaveDe } from '../../lib/salao.js';
import Mapa from '../salao/Mapa.jsx';

/** Depois de confirmar, cada pessoa do convite vê ou escolhe a própria cadeira. */
export default function Lugares({ d, agir, avisar }) {
  const { salao, convite } = d, vao = convite.pessoas.filter((p) => p.resposta === 'Vai'), sozinha = vao.length === 1, pode = salao.escolher && d.aberto;
  const emPe = vao.filter((p) => !p.mesaId), semLugar = emPe[0], primeira = vao.find((p) => p.mesaId)?.mesaId, [foco, setFoco] = useState(null), [quem, setQuem] = useState(null), escolhendo = pode ? quem ?? semLugar?.id ?? (sozinha ? vao[0].id : null) : null;
  // Quem já tem mesa cai direto nela, também logo depois de responder. Quem ainda vai escolher vê o salão inteiro.
  useEffect(() => { if (primeira && !(pode && semLugar)) setFoco((f) => f ?? primeira); }, [primeira, pode, semLugar?.id]);
  // A cadeira de quem está no convite e ainda não disse que vai também tem dono.
  const outros = useMemo(() => new Map([...salao.ocupadas, ...convite.pessoas.filter((p) => p.mesaId && p.resposta === 'Pendente').map((p) => ({ mesaId: p.mesaId, cadeira: p.cadeira, nome: p.nome }))].map((o) => [chaveDe(o.mesaId, o.cadeira), o])), [d]);
  const estados = useMemo(() => new Map([...[...outros].map(([k, o]) => [k, o.confirmada ? 'confirmada' : 'reservada']), ...vao.filter((p) => p.mesaId).map((p) => [chaveDe(p.mesaId, p.cadeira), 'escolhida'])]), [d]);
  const nomes = useMemo(() => new Map([...[...outros].filter(([, o]) => o.nome).map(([k, o]) => [k, o.nome]), ...vao.filter((p) => p.mesaId).map((p) => [chaveDe(p.mesaId, p.cadeira), p.nome])]), [d]);
  if (!vao.length || (!pode && !primeira)) return null;
  const nomeDaMesa = (id) => salao.pecas.find((m) => m.id === id)?.nome;
  const sentar = async (mesaId, cadeira) => {
    if (!pode) return setFoco(mesaId);
    if (outros.has(chaveDe(mesaId, cadeira))) return avisar('Esta cadeira já é de outra pessoa.');
    const p = vao.find((x) => x.id === escolhendo), meu = vao.find((x) => x.mesaId === mesaId && x.cadeira === cadeira);
    if (!p && meu) return setQuem(meu.id);
    if (!p) return avisar('Toque primeiro no nome de quem vai trocar.');
    if (meu === p) return setQuem(null);
    try { await agir('/lugares', { [`l_${p.id}`]: chaveDe(mesaId, cadeira), ...(meu && { [`l_${meu.id}`]: p.mesaId ? chaveDe(p.mesaId, p.cadeira) : '' }) }, 'Lugar guardado.'); setQuem(null); } catch (x) { avisar(x.message); }
  };
  return (
    <section className="lugares" id="lugares">
      <h2>{sozinha ? 'O seu' : 'O'} <em>lugar{sozinha ? '' : ' de vocês'}</em></h2>
      <p className="dar-explica">{!pode ? semLugar ? `Toque em um nome para ver a mesa. O casal ainda vai marcar o lugar de ${juntar(emPe.map((p) => p.nome))}.` : `É aqui que ${sozinha ? 'você vai sentar' : 'vocês vão sentar'}. No dia da festa, é só abrir este convite para achar a mesa.` : semLugar ? 'Escolha uma cadeira livre no salão. Ela fica verde e é sua.' : `Está guardado. Para trocar até o fim do prazo, toque ${sozinha ? 'em outra cadeira livre' : 'no nome e depois em outra cadeira'}.`}</p>
      <ul className="quem-senta">{vao.map((p) => <li key={p.id}><button type="button" aria-pressed={escolhendo === p.id} disabled={!pode && !p.mesaId} onClick={() => { if (pode) setQuem(p.id); if (p.mesaId) setFoco(p.mesaId); }}><strong>{p.nome}</strong><span>{p.mesaId ? nomeDaMesa(p.mesaId) : escolhendo === p.id ? 'toque em uma cadeira' : 'sem lugar ainda'}</span></button></li>)}</ul>
      <Mapa pecas={salao.pecas} estados={estados} nomes={nomes} foco={foco} aoFocar={setFoco} aoCadeira={sentar} sentando={escolhendo}
        cartao={(id) => { const m = salao.pecas.find((x) => x.id === id), livres = m.lugares - [...estados.keys()].filter((k) => k.startsWith(id + ':')).length; return <><strong>{m.nome}</strong>{m.lugares > 0 && <span>{livres ? `${livres} ${livres === 1 ? 'livre' : 'livres'}` : 'cheia'}</span>}</>; }} />
    </section>
  );
}
