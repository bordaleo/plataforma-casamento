let token, dono;

export async function pedir(caminho) {
  const r = await fetch('/api' + caminho, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw Object.assign(new Error('pedido'), { status: r.status });
  const dados = await r.json();
  if (dados.token) { token = dados.token; dono = dados.id; }
  return dados;
}

const erros = {
  mudou: 'O casal mudou este convite agora há pouco. Confiram os nomes e mandem de novo.', prazodepois: 'O prazo para responder precisa ser até o dia da festa.',
  prazo: 'O prazo para responder terminou. Falem direto com o casal.', resposta: 'Falta dizer se cada pessoa vai ou não.', mes: 'Escolham um mês entre hoje e a festa.', acabou: 'Alguém escolheu este presente agora mesmo. Recarreguem para ver o que ainda está livre.',
  recebido: 'O casal já recebeu este presente, então ele não pode mais ser apagado.', promessa: 'Há um presente prometido aqui. Resolvam a promessa antes de tirar da lista.', pessoas: 'Cada linha é um convite, com 1 a 20 pessoas. Ponham cada família em uma linha.', muitos: 'A lista chegou ao limite.',
  endereco: 'Usem de 3 a 40 letras sem acento, números ou traços.', enderecousado: 'Outro casal já usa este endereço. Tentem outro.', hora: 'Confiram o horário.', semdata: 'O site no ar precisa de uma data. Para ficar sem data, tirem o site do ar primeiro.', partes: 'Já há mais partes prometidas do que isso.',
  valor: 'Confiram o valor. Vale 1500 ou 1.500,50.', data: 'Confiram a data.', texto: 'Preencham os campos obrigatórios.',
  futuro: 'Aqui só entra dinheiro que já chegou. Escolham uma data até hoje.', pago: 'Este contrato já tem parcela paga e não pode ser trocado nem apagado.',
  parcelas: 'Usem de 1 a 60 parcelas.', quantidade: 'Confiram a quantidade.', login: 'E-mail ou senha não conferem.',
  cadastro: 'Não deu para criar a conta com esses dados. Se você já tem conta, tente entrar.', link: 'Este link não vale mais.', foto: 'Usem uma foto JPG, PNG ou WebP de até 5 MB.',
};

/** Envia um formulário. Devolve para onde o servidor mandou ir ou lança um erro já em português. */
export async function enviar(caminho, campos = {}, repetindo = false) {
  if (!token) await pedir('/eu').catch(() => {});
  const corpo = Object.values(campos).some((v) => v instanceof File) ? new FormData() : new URLSearchParams();
  corpo.set('__RequestVerificationToken', token ?? '');
  for (const [k, v] of Object.entries(campos)) if (v != null) corpo.set(k, v);
  let r;
  try { r = await fetch('/api' + caminho, { method: 'POST', body: corpo }); }
  catch { throw new Error('A conexão falhou. Podem tocar de novo: nada entra duas vezes.'); }
  if (r.status === 401) throw new Error('A sessão terminou. Entrem de novo em outra aba e voltem aqui: o que está escrito continua.');
  if (r.status === 400 && !repetindo) {   // o código de segurança venceu: busca outro, se a conta ainda for a mesma
    const antes = dono;
    await pedir('/eu').catch(() => {});
    if (dono === antes) return enviar(caminho, campos, true);
  }
  if (r.status === 409) throw new Error('Outra pessoa mexeu nisto agora mesmo. Recarreguem a página e confiram.');
  if (r.status === 429) throw new Error('Muitas tentativas seguidas. Esperem um minuto.');
  if (!r.ok) throw new Error('Não deu para salvar. Tentem de novo.');
  const para = r.headers.get('X-Para') ?? '/', erro = new URL(para, location.origin).searchParams.get('erro');
  if (erro) throw Object.assign(new Error(erros[erro] ?? 'Não deu para salvar. Confiram os campos.'), { codigo: erro });
  return para;
}
