# O que foi feito

**Daqui ao Altar**: o casal guarda dinheiro, vê o que ele já paga e confere cada contrato antes de assinar.

Prints de 27/12/2026. Casal, convidados, fornecedores e valores são inventados.

## Como testar

1. Abra http://localhost:5180. Se não abrir, rode na pasta do projeto:

```powershell
.\abrir.ps1
```

2. Sem conta: use **Painel de exemplo** ou **Convite de exemplo**, na primeira tela. O painel inteiro funciona e nada é gravado.
3. Com conta: entre com `marina@exemplo.test` ou `davi@exemplo.test`. A senha está em [.local/login-de-teste.txt](.local/login-de-teste.txt) e vale para as duas.
4. Para começar do zero, crie uma conta com um e-mail inventado. Nenhum e-mail é enviado.

O login só existe neste computador. Pode mexer à vontade.

## Situação de cada parte

| Parte | Situação |
|---|---|
| Site, contas, convite para o par, nova senha | Funciona. Os e-mails ficam em arquivo, nada é enviado |
| Dinheiro guardado, meta, rendimento e contratos | Funciona. O dinheiro continua no banco do casal |
| Podemos fechar? | Funciona |
| Fornecedores, propostas e perguntas da reunião | Funciona. O sistema não indica empresas: ele diz qual tipo procurar primeiro e onde procurar |
| Convidados, convite por família e respostas | Funciona. O convidado não cria conta |
| Mapa de mesas em 3D | Funciona, com versão em lista |
| Presentes | Funciona. O convidado escolhe e paga por Pix direto na conta do casal, que confere no banco e confirma. Ainda não testado com dinheiro de verdade |
| Link de uma loja | Funciona nas lojas que deixam. Algumas, como a Amazon, recusam, e o casal preenche à mão |
| Planos pagos e Mercado Pago | Ainda não existem. O site diz que haverá mais de um plano e que hoje está tudo liberado |
| Publicação na internet | No ar para teste desde 28/12/2026, no plano grátis: https://daqui-ao-altar.onrender.com. Faltam o e-mail e as fotos |

## O site

Nada fica preso na rolagem. Na capa, o casal salta na frente das letras, sem a bola dourada e sem o cartão de valor. A segunda tela perdeu o fundo amarelo: colorido é o que o dinheiro já paga, cinza é o que vem até o dia.

- **Podemos fechar?** é um contrato no papel que se assina quando cabe.
- **Entrem e mexam em tudo** ficou só com A festa, Convidados e Presentes.
- **O final** é uma foto de festa em tela cheia, com um botão e um rodapé pequeno.

![Página inicial](prints/01-inicio.jpg)
![Quanto o dinheiro já paga](prints/02-quanto-ja-da.jpg)
![Mapa de mesas no site](prints/03-mesas-no-site.jpg)
![O convite no celular](prints/04-convite-no-site.jpg)
![Podemos fechar? no site](prints/17-podemos-fechar-no-site.jpg)
![Exemplos abertos](prints/18-exemplos.jpg)
![Final do site](prints/25-final.jpg)

## O sistema

### Início
A foto e o nome do casal, "Faltam 13 meses para o grande dia", uma única coisa para resolver e o caminho até a festa, com o que já tem data. Quando falta menos de um mês, a contagem vira dias.

![Início](prints/05-painel.jpg)

### Dinheiro
- Quem guardou, quanto e quando, com o caminho até a festa em um gráfico.
- Onde o dinheiro está e como rende. As taxas vêm do Banco Central, e o rendimento é sempre estimativa, já sem o imposto.
- **Conferir o saldo:** o casal digita o que aparece no banco e a tela ajuda a explicar a diferença.
- **A pagar:** a próxima parcela no alto, com o dia em que vence, e tudo o que vocês fecharam. Cada parcela é uma ficha: tocar diz que foi paga.
- **Registrar pagamento:** de uma vez ou parcelado; Pix, cartão, boleto ou dinheiro; quantas vezes, quando vence, entrada e juros. Com o preço à vista, a tela diz quanto sai a mais, em reais, no total e por mês. O que já foi pago não muda com o plano; corrigir é um botão à parte.
- Dá para dizer que uma parcela foi paga com **dinheiro de outro lugar**: ela conta como paga e não diminui o guardado.

![Dinheiro guardado](prints/06-dinheiro.jpg)
![A pagar](prints/22-a-pagar.jpg)
![Registrar um pagamento](prints/23-registrar-pagamento.jpg)

### Festa
Cada parte da festa tem foto e uma situação em uma palavra: **Falta fechar, Fechado, Falta pagar, Pagando, Parcela atrasada** ou **Pago**, com quantas parcelas já foram e quando vence a próxima. O que se registra aqui já aparece no Dinheiro. O preço se muda tocando nele, e a seta sobe o que importa mais. Em **Testar proposta**, o casal põe o valor antes de assinar e vê o mês mais apertado.

![A lista da festa](prints/07-festa.jpg)
![Podemos fechar?](prints/08-podemos-fechar.jpg)

### Fornecedores
- **Quem procurar primeiro:** pela antecedência com que cada tipo costuma ser fechado e pela data de vocês.
- **Onde procurar:** mapa, Instagram, Casamentos.com.br e um pedido de indicação para os amigos. A busca abre fora do sistema.
- **Cada um que vocês estão pensando:** proposta, o que cobra por fora, contato, dia da reunião e consulta do CNPJ.
- **Preparar a reunião:** perguntas prontas para cada tipo, com espaço para a resposta, que se salva sozinha. Se a conexão cair, a resposta fica guardada no aparelho.
- **Comparar** as propostas lado a lado e **escolher**: a conta diz antes o que muda na festa. Dá para desfazer a escolha.
- **O que a lei diz** antes de assinar, com a fonte de cada informação.

![Fornecedores](prints/19-fornecedores.jpg)
![Preparar a reunião](prints/20-reuniao.jpg)

### Convidados e mesas
- **Pôr gente na lista** e **Para avisar o buffet** ficam no alto, lado a lado. O recado do buffet se copia com um toque.
- A procura e os filtros ficam colados na lista. Convite por família, com um link só dela.
- **Sentar é arrastar:** o nome vai até a mesa na maquete, ou de um cartão de mesa para outro. Também dá para tocar no nome e depois na mesa, ou levar a família inteira de uma vez.
- **Arrumar o salão:** arrastar mesas novas para dentro, mudar de lugar, girar, copiar e pôr ou tirar lugares.
- Verde é quem confirmou. O casal decide se os convidados escolhem a própria cadeira, e a lista das mesas se imprime.

![Lista de convidados](prints/21-convidados.jpg)
![Mapa de mesas](prints/09-mesas.jpg)
![Arrumar o salão](prints/24-arrumar-o-salao.jpg)

### Presentes
- Montar a lista de uma vez, com fotos e a faixa de preço das lojas.
- **Colar o link de um produto:** o sistema busca nome, foto e preço.
- **Valor livre:** um presente em que cada pessoa escolhe quanto dar.
- **Presentes parados:** se o mês combinado passou e ninguém avisou que pagou, o casal pode lembrar ou soltar. Nada é solto sozinho.
- **Ver como o convidado vê:** abre o convite do casal sem gravar nada.

![Lista de presentes](prints/16-presentes.jpg)

### Convite
Continua com o visual que você aprovou. O convidado responde, vê a cadeira dele, dá um presente por Pix e pode pôr um lembrete na agenda se combinou para outro mês.

![Convite](prints/11-convite.jpg)

## No celular

| Site | Início | Mesas | Convite |
|---|---|---|---|
| ![Site](prints/12-inicio-celular.jpg) | ![Painel](prints/13-painel-celular.jpg) | ![Mesas](prints/14-mesas-celular.jpg) | ![Convite](prints/15-convite-celular.jpg) |

## O que ainda está fraco

- O mapa 3D nunca foi testado em um celular simples de verdade, só no computador imitando um. Sem placa de vídeo, a imagem fica lenta; por isso existe a versão em lista.
- As antecedências e perguntas dos fornecedores vêm de pesquisa em sites do setor e órgãos de defesa do consumidor. Vale um cerimonialista de verdade ler.
- O cadastro não confirma se o e-mail é mesmo da pessoa.
- Faltam termos de uso, contato e o botão de apagar a conta.
- Fotos e e-mails reais dependem de chaves próprias do Cloudinary e do Brevo.

As ideias, custos, pendências e dúvidas estão no [PLANO.md](PLANO.md). O resultado dos testes está em [testes-resultado.txt](testes-resultado.txt).
