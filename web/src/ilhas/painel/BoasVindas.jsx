import { useEffect, useState } from 'react';
import { modeloDoSite, mudancasDoModelo, oQuePodem, viuBoasVindas } from '../../lib/boas-vindas.js';
import { Janela } from './Janela.jsx';
import { provarNoConvite } from './NossoSite.jsx';

/** Aparece no primeiro acesso do casal, junto com o painel, e nunca depois: abrir mais tarde tiraria o teclado de quem já começou a escrever. `recado` é o aviso que a janela cobriria. O foco vai para o texto, e não para um botão: um Enter que sobrou da tela anterior não escolhe nada.
 *  conta que o convite e o painel mudam de cara, e só promete o que o plano tem. */
export default function BoasVindas({ d, recado, ir, fechar }) {
  const e = d.evento, pode = oQuePodem(d), [modelo] = useState(modeloDoSite);
  // Conta como visto assim que aparece: fechar a aba no meio não faz o aviso voltar.
  useEffect(() => viuBoasVindas(e.id), [e.id]);
  const vai = (tela) => { fechar(); ir(tela); }, usar = () => { provarNoConvite(e.id, mudancasDoModelo(modelo, e.visual)); vai('site'); };
  return (
    <Janela titulo="Deixem do jeito de vocês" fechar={fechar}>
      <div className="boas-vindas" tabIndex="-1" data-foco="">
        {recado && <p className="aviso" role="status">{recado}</p>}
        <ul aria-hidden="true">{['classico', pode.tudo ? 'cor' : 'azulejo', 'cartaz'].map((x) => <li key={x}><img src={`/telas/visual-${x}.webp`} width="240" height="380" alt="" /></li>)}</ul>
        <p>{pode.tudo ? 'O convite pode ter as cores, a letra e a montagem que vocês quiserem. Este painel também muda de cor.' : `Vocês podem escolher entre ${pode.quantos} visuais de convite, e trocar quando quiserem.`}</p>
        {modelo && <p className="aviso">O modelo que vocês montaram no site está guardado.{!pode.tudo && ' Dá para ver como fica. Para o convidado ver assim, ele pede o plano Festa Completa.'}</p>}
        <div className="boas-vindas-acoes">
          <button type="button" className="botao" onClick={modelo ? usar : () => vai('site')}>{modelo ? 'Ver o nosso modelo' : pode.tudo ? 'Montar o convite' : 'Escolher o visual'}</button>
          {pode.tudo && <button type="button" className="quieto" onClick={() => vai('aparencia')}>Mudar as cores do painel</button>}
          <button type="button" className="quieto" onClick={fechar}>Agora não</button></div>
        <p className="miudo">{pode.tudo ? 'Fica tudo em Convite e em Ajustes, para quando quiserem.' : <>Fica em Convite, para quando quiserem. Montar o próprio modelo e mudar as cores do painel é da Festa Completa. <a className="elo" href="#planos" onClick={fechar}>Ver os planos</a></>}</p>
      </div>
    </Janela>
  );
}
