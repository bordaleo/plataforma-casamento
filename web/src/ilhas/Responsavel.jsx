import { useEffect, useState } from 'react';
import { marca } from '../lib/marca.js';
import { pedir } from '../lib/api.js';

/** Quem responde pelo site. O nome vem da configuração do servidor: não fica escrito no código, que é público. */
export default function Responsavel({ dados }) {
  const [nome, setNome] = useState(null);
  useEffect(() => { pedir('/contato').then((x) => setNome(x.responsavel), () => setNome(false)); }, []);
  if (nome === false) return <p className="chamada">Não deu para mostrar quem responde pelo site. Pode ser a conexão. Recarregue a página.</p>;
  return nome && <p className="chamada">Quem responde pelo {marca.nome}{dados && ' e decide como os seus dados são usados'} é <strong>{nome}</strong>, em nome próprio. Para falar, use a <a className="elo" href="/contato">página de contato</a>.</p>;
}
