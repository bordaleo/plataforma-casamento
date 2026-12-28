import '../estilos/salao.css';
import { useMemo, useState } from 'react';
import { painelDeExemplo } from '../lib/painel-exemplo.js';
import { mesasAcesas } from '../lib/festa.js';
import { chaveDe, ocupacao, temLugares } from '../lib/salao.js';
import { situacao } from '../lib/contas.js';
import { Pt } from './Marca.jsx';
import { usarPlanos } from './usarPlanos.js';
import Mapa from './salao/Mapa.jsx';

/** A maquete na página inicial: quem visita escolhe uma cadeira e ela fica verde. */
export default function SalaoDoSite() {
  const planos = usarPlanos(), noConvite = !planos ? 'A cadeira fica verde quando a pessoa confirma.' : `${planos.ligados ? 'Na Festa Completa' : 'No convite'}, cada pessoa que confirma faz isso pelo celular, e a cadeira fica verde para o casal.`;
  const d = useMemo(painelDeExemplo, []), ocupadas = useMemo(() => ocupacao(d.convites, d.salao), [d]), acesas = useMemo(() => mesasAcesas(d, situacao(d), ocupadas), [d]);
  const [foco, setFoco] = useState(null), [meu, setMeu] = useState(null), [cheia, setCheia] = useState(false);
  const estados = useMemo(() => { const m = new Map([...ocupadas].map(([k, o]) => [k, o.estado])); if (meu) m.set(meu, 'escolhida'); return m; }, [meu]);
  const nomes = useMemo(() => { const m = new Map([...ocupadas].map(([k, o]) => [k, o.pessoa.nome])); if (meu) m.set(meu, 'Você'); return m; }, [meu]);
  const mesa = meu && d.salao.find((m) => m.id === meu.split(':')[0]);
  return (
    <section className="mesas no-vinho" id="mesas">
      <div className="mesas-texto"><h2>Escolham quem senta com quem<Pt /></h2>
        <p className="chamada" role="status">{mesa ? `Pronto: vocês estão na ${mesa.nome}. ${noConvite}` : cheia ? 'Esta cadeira já tem dono. Tentem uma clara.' : 'Toquem em uma mesa para chegar perto e em uma cadeira livre para sentar. Dourado é lugar guardado, verde é quem confirmou.'}</p></div>
      <Mapa pecas={d.salao} estados={estados} acesas={acesas} nomes={nomes} foco={foco} aoFocar={setFoco} noite
        aoCadeira={(m, c) => { const k = chaveDe(m, c), tem = ocupadas.has(k); setCheia(tem); if (!tem) { setMeu(k === meu ? null : k); setFoco(m); } }}
        cartao={(id) => { const m = d.salao.find((x) => x.id === id), g = [...ocupadas].filter(([k]) => k.startsWith(id + ':')).map(([, o]) => o); return <><strong>{m.nome}</strong>{temLugares(m) && <span>{g.length ? g.map((o) => o.pessoa.nome).slice(0, 3).join(', ') + (g.length > 3 ? ` e mais ${g.length - 3}` : '') : 'ainda vazia'}</span>}</>; }} />
      <p className="miudo">A vela acende quando o dinheiro guardado já paga aquela mesa. Exemplo com um casal inventado.</p>
    </section>
  );
}
