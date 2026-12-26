# O que foi feito

Plataforma de casamento com nome provisório **Já Cabe**. A ideia: o casal vê qual festa já cabe no dinheiro guardado e confere cada contrato antes de assinar, para não se endividar.

Prints tirados em 26/12/2026. Casal, convidados, fornecedores e valores são inventados.

## Como testar

1. Abra http://localhost:5180/entrar. Se não abrir, rode na pasta do projeto:

```powershell
.\abrir.ps1
```

2. Entre com `marina@exemplo.test` ou `davi@exemplo.test`. A senha está em [.local/login-de-teste.txt](.local/login-de-teste.txt) e é a mesma para as duas contas.
3. Para começar do zero, use **Criar conta** com um e-mail inventado. Nenhum e-mail é enviado.

O login só existe neste computador. Pode mexer à vontade.

## Resumo

| Parte | Situação |
|---|---|
| Conta, entrada, nova senha e convite para o parceiro | Funciona. Os e-mails ficam em arquivo, nada é enviado |
| Se fosse hoje (a festa que já cabe) | Funciona |
| Dinheiro guardado, orçamento, contratos e parcelas | Funciona |
| Podemos fechar? | Funciona |
| Foto do evento | Funciona, guardada neste computador |
| Convidado confirma e dá presente | **Demonstração**: nada é salvo nem cobrado |
| Publicação na internet | Configuração escrita, nunca testada |
| Mesas, planos pagos, Mercado Pago, lista e site reais de convidados | Ainda não existem |

Na última rodada, os 68 testes automáticos passaram. Eles conferem as contas de dinheiro e que um casal não vê nem altera os dados de outro.

## Os 3 estilos

São três visuais com as mesmas telas e os mesmos números. Os prints desta parte são os **desenhos de comparação**, por isso aparecem com "Nome provisório" e com pequenas diferenças do sistema. O sistema usa hoje o **C**.

### A: Cartaz de rua
Azul, amarelo e vermelho, com letras enormes. É o mais popular e chamativo. Ponto fraco: nomes longos apertam a capa.

![Estilo A, painel do casal no computador](prints/estilo-a-painel-computador.png)
![Estilo A, site do convidado no computador](prints/estilo-a-convidado-computador.png)

### B: Caderneta
Verde-garrafa, com cara de livro de contas. É o mais claro para ler dinheiro. Ponto fraco: é o menos festivo.

![Estilo B, painel do casal no computador](prints/estilo-b-painel-computador.png)
![Estilo B, site do convidado no computador](prints/estilo-b-convidado-computador.png)

### C: Mesa posta (recomendado)
As mesas, vistas de cima, se enchem conforme o casal guarda dinheiro. É o único em que o desenho explica a ideia do produto. Ponto fraco: roxo com laranja pode lembrar banco digital.

![Estilo C, painel do casal no computador](prints/estilo-c-painel-computador.png)
![Estilo C, site do convidado no computador](prints/estilo-c-convidado-computador.png)

### Os três no celular

| | A: Cartaz de rua | B: Caderneta | C: Mesa posta |
|---|---|---|---|
| Painel | ![A, painel](prints/estilo-a-painel-celular.png) | ![B, painel](prints/estilo-b-painel-celular.png) | ![C, painel](prints/estilo-c-painel-celular.png) |
| Convidado | ![A, convidado](prints/estilo-a-convidado-celular.png) | ![B, convidado](prints/estilo-b-convidado-celular.png) | ![C, convidado](prints/estilo-c-convidado-celular.png) |

Para usar outro no sistema, troque `"Estilo": "c"` por `"a"` ou `"b"` em [appsettings.json](src/Plataforma.Web/appsettings.json) e abra o sistema de novo.

## As telas do sistema

Daqui em diante, os prints são do sistema funcionando.

### 1. Página inicial
Explica a ideia e leva para o cadastro ou para a demonstração do convidado.

![Página inicial](prints/01-inicio.png)

### 2. Conta e convite para o parceiro
- Criar conta, entrar, sair e trocar a senha esquecida.
- Convidar o parceiro para cuidar do mesmo casamento.
- Uma pessoa pode participar de vários eventos.

![Criar conta](prints/02-criar-conta.png)

### 3. Painel: "Se fosse hoje"
- Mostra o que o dinheiro guardado já cobre, na ordem escolhida pelo casal.
- As mesas se enchem lugar por lugar, e a tela diz quanto falta para a próxima pessoa.
- Mostra quanto guardar por mês, o progresso da meta e os próximos pagamentos.

![Painel do casal](prints/03-painel.png)

### 4. Dinheiro guardado
O casal anota quanto guardou, quem guardou e quando. O dinheiro continua na conta deles: a plataforma não recebe nada.

![Dinheiro guardado](prints/04-dinheiro-guardado.png)

### 5. Orçamento
- Cada item mostra o previsto, o contratado e o pago.
- As setas mudam a ordem de importância, e isso muda o que cabe no painel.
- Há um total por categoria, e um item pode ser contado por lugar ou por hora.

![Orçamento](prints/05-orcamento.png)

### 6. Contrato e parcelas
Dentro de cada item ficam o fornecedor, o valor fechado e as parcelas, que podem ser marcadas como pagas.

![Item com contrato e parcelas](prints/06-item.png)

### 7. Podemos fechar?
O casal digita um contrato antes de assinar e vê o efeito mês a mês. A resposta muda enquanto digita, e nada é salvo.

Exemplo de R$ 4.000 em 6 parcelas, que cabe:

![Contrato que cabe](prints/07-podemos-fechar.png)

Exemplo de R$ 60.000 em 6 parcelas, que não cabe. A tela mostra o mês em que falta dinheiro:

![Contrato que não cabe](prints/07-nao-cabe.png)

### 8. Ajustes
Nome, data, meta, foto e quem cuida do casamento.

![Ajustes](prints/08-ajustes.png)

### 9. O que o convidado vê (demonstração)
O convidado confirma presença e, se quiser, escolhe quanto dar e em que mês.

![Convite](prints/09-convite.png)

Depois de responder, ele vê o que mudou para o casal e um exemplo da lembrança que chegaria após a festa.

![Resposta do convidado](prints/10-resposta-do-convidado.png)

### No celular

| Painel | Orçamento | Podemos fechar? | Convite | Resposta |
|---|---|---|---|---|
| ![Painel](prints/03-painel-celular.png) | ![Orçamento](prints/05-orcamento-celular.png) | ![Podemos fechar?](prints/07-podemos-fechar-celular.png) | ![Convite](prints/09-convite-celular.png) | ![Resposta](prints/10-resposta-do-convidado-celular.png) |

## O que ainda está fraco

- No celular, a tabela "Por categoria" do orçamento não cabe inteira: é preciso arrastar para o lado para ver o valor pago.
- No painel do computador, o valor "Guardado menos o já pago" quebra em duas linhas.
- O cadastro ainda não confirma se o e-mail é mesmo da pessoa.
- Fotos e e-mails reais dependem de chaves próprias do Cloudinary e do Brevo.

A lista completa de pendências, as ideias e os custos estão no [PLANO.md](PLANO.md).
