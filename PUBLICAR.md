# Publicar no Render

No ar para teste desde 28/12/2026, em https://daqui-ao-altar.onrender.com, no caminho **grátis**: o site no Render e o banco no Neon. O serviço e o banco já existem; faltam as chaves de e-mail e de fotos. Os passos abaixo ficam para refazer do zero. Os valores são preenchidos no painel do Render: **nenhum deles vai para o git, nem para uma conversa.**

## Passos, na ordem

1. **Resolver o que segura a publicação**, no fim desta página.
2. **Criar o banco no Neon**, em um projeto só deste site, na região AWS US East (N. Virginia), perto do Render. O nome do banco precisa começar com `casamento_`, por exemplo `casamento_site`. O banco grátis do Render não serve: ele vence em 30 dias.
3. **Copiar o endereço do banco** com "Connection pooling" desligado: o servidor não pode ter `-pooler` no nome, porque o preparo do banco pede conexão direta. Copiem o endereço inteiro, que começa com `postgresql://`, só a partir daí: sem `psql` nem aspas. Ele tem a senha dentro: vai direto para o painel do Render e para nenhum outro lugar.
4. **Criar o serviço pelo `render.yaml`** ("New", depois "Blueprint", e escolher o repositório). Usem um **workspace do Render só para este site**: as 750 horas grátis do mês são somadas por workspace, e quando acabam o Render suspende todos os serviços grátis dele até o mês seguinte. O Render pede os valores da tabela abaixo. Em `EnderecoPublico`, ponham `https://daqui-ao-altar.onrender.com`: vazio, o site não abre. Ao terminar de criar, ele pode já fazer a primeira publicação. Depois, nas configurações do Blueprint, ponham "Auto Sync" em "No": ligado, uma mudança no `render.yaml` pode publicar sozinha.
5. **Conferir `EnderecoPublico`** com o endereço que o Render deu ao site. Se o nome já estava em uso, ele vem com letras a mais: corrijam o valor.
6. **Se a lista de pacotes mudou** (`web/package-lock.json`), testar antes, na pasta `web`, com uma versão nova do npm: `npx --yes npm@11.21.3 ci --ignore-scripts --dry-run`. O npm do servidor pode ser mais novo que o do computador e recusar uma lista que aqui passa.
7. **Publicar à mão:** "Manual Deploy", na página do serviço. É assim também nas próximas vezes, porque a publicação automática está desligada. O banco é preparado sozinho enquanto o site abre (`MigrarAoAbrir`). Se o preparo falhar, o site novo não abre e o motivo aparece no registro.
8. **Conferir:** abrir `/saude`, criar uma conta de teste, confirmar com o código que chega por e-mail (se não chegar, vejam "Brevo" em Cuidados), pedir outra senha, enviar uma foto e abrir o site do casal no celular.

## O que preencher

| Nome no Render | Formato | Se faltar |
|---|---|---|
| `ConnectionStrings__Banco` | o endereço inteiro do Neon, `postgresql://...`. Também serve no formato `Host=...;Port=5432;Database=casamento_...;Username=...;Password=...`. O nome do banco precisa começar com `casamento_` | O site não sobe |
| `EnderecoPublico` | `https://endereco-do-site`, sem barra no fim | O site não sobe |
| `Email__Remetente` | um e-mail já confirmado no Brevo | Nenhum e-mail sai: **ninguém consegue abrir conta nova** nem criar outra senha |
| `Brevo__ApiKey` | chave de API do Brevo, só deste projeto | Igual |
| `Contato__Email` | o e-mail que recebe as mensagens da página de contato; não aparece no site | Igual |
| `Contato__Responsavel` | o nome completo de quem responde pelo site; aparece nos termos e na privacidade | As duas páginas não dizem quem responde |
| `Cloudinary__Nuvem` | nome da nuvem | A foto não é guardada, e o casal é avisado |
| `Cloudinary__Chave` | só números | Igual |
| `Cloudinary__Segredo` | letras e números | Igual |

Sem as chaves de e-mail o site abre, mas o código de confirmação não chega e ninguém começa uma conta. Sem as de fotos, só as fotos param. O registro do servidor diz o que falta, sem mostrar valor nenhum.

Já vêm prontos no `render.yaml`: `MigrarAoAbrir=true`, `AtrasDeProxy=true`, `SaltosDoProxy=3`, `Email__Provedor=brevo` e `Fotos__Provedor=cloudinary`.

**Planos:** sem mexer em nada, todos usam tudo. `Planos__Ligados=true` liga os três planos e os bloqueios, e `Planos__PrecoCerimonia` e `Planos__PrecoFestaCompleta` dão os preços (só o número, com ponto nos centavos: `10.50`). **Não ligar antes de existir a compra:** o casal veria o plano sem ter como comprar.

## Limites do caminho grátis

Conferidos nas páginas do Render e do Neon em 27/12/2026.

- **O site dorme** depois de 15 minutos sem visita. A primeira visita seguinte espera cerca de 1 minuto. Para testar serve; para convidados de verdade, não.
- **Ao dormir, os limites guardados na memória voltam a zero:** as tentativas de senha por minuto e os códigos e pedidos de senha do dia. O bloqueio de uma conta após 5 senhas erradas fica no banco e continua valendo.
- **O banco também dorme**, depois de 5 minutos parado, e acorda em menos de um segundo. O site solta as conexões paradas em cerca de 2 minutos e espera até 30 segundos por uma nova.
- **O Render pergunta por `/vivo`, que não toca no banco.** `/saude` toca: serve para conferir à mão. Não ponham um vigia automático nele, porque ele gastaria as horas do banco.
- **O banco grátis tem** 1 GB, 100 CU-horas (a medida de uso do Neon) e 5 GB de tráfego por mês. Se as CU-horas ou o tráfego acabam, ele para até o mês seguinte. Nada é apagado.
- **O Render também limita o tráfego:** as fotos e páginas saem dele, e o plano Hobby inclui 5 GB por mês. Sem cartão cadastrado, passar disso suspende os serviços grátis até o mês seguinte; com cartão, o excedente pode ser cobrado. Acompanhem em "Billing".
- **Cópia do banco: o Neon grátis só volta até 6 horas atrás.** Quem guarda mais é o `copias.ps1`, no computador do dono. Preparar uma vez: `powershell -ExecutionPolicy Bypass -File .\copias.ps1 -Preparar`, e colar o endereço do banco. Daí em diante, uma tarefa do Windows roda todo dia: faz uma cópia por semana e apaga as que passam de 21 dias, porque a página de privacidade promete **no máximo 30**. Com o computador desligado, ela roda quando ele ligar; as cópias velhas esperam até lá, e a página diz isso. Antes de cada publicação, rodem com `-Agora`. As cópias têm dados de pessoas: não levem para a nuvem nem para outra pasta.
- **Para voltar uma cópia**, em um banco novo e vazio: `pg_restore -W --no-owner -d "host=SERVIDOR dbname=BANCO user=USUARIO sslmode=require" banco-DATA.dump`.
- **Depois de voltar, apaguem de novo quem já tinha saído, antes de abrir o site.** Na pasta das cópias há listas `contas-DATA-HORA.txt`. Usem a última **de antes do problema**: quem está no banco que voltou e não está nela apagou a conta depois da cópia. Se faltar gente demais, parem: a lista já saiu do banco estragado, usem uma anterior. Para cada número: `psql -W "host=SERVIDOR dbname=BANCO user=USUARIO sslmode=require" -v pessoa=NUMERO -f src/Plataforma.Web/Dados/apagar-de-novo.sql`. Quem saiu depois da lista escolhida aparece nos registros do Render como "Conta apagada".
- **Por último,** troquem `ConnectionStrings__Banco` no Render e rodem `copias.ps1 -Preparar` com o endereço do banco novo. Sem isso, a rotina continua copiando o banco antigo.

**Para sair do grátis:** trocar `plan` no `render.yaml` e tocar em "Manual sync", na página do Blueprint. No plano pago, o preparo do banco pode voltar para antes da publicação: tirem `MigrarAoAbrir` e usem `preDeployCommand: dotnet Plataforma.Web.dll --migrar`.

## Cuidados

- **Brevo:** ele pode recusar a chave certa quando o pedido vem de um endereço de internet que ele não conhece. Isso pode começar semanas depois, com tudo funcionando no início. Se o código não chegar e o registro mostrar erro 401, vejam os IPs autorizados na parte de segurança do Brevo.
- **Porta:** o site escuta na 10000, o padrão do Render. Não mudem `PORT` no painel.
- **Fotos:** o disco do Render se apaga a cada publicação. Por isso as fotos ficam no Cloudinary.
- **Códigos por e-mail:** o site manda no máximo 200 códigos de confirmação por dia, e até 40 deles para a mesma rede. Os e-mails de senha têm limite próprio, de 40 pedidos por dia em cada rede (`Limites__SenhaPorRede`), mas não há um teto para o site todo. Por isso, muitas redes ao mesmo tempo ainda podem gastar a cota do Brevo: acompanhem o uso por lá. Com um plano maior, aumentem em `Limites__CodigosPorDia`.
- **Limite de tentativas:** é contado por rede, e o site não registra o endereço de quem visita. Para conferir, errem a senha de uma conta que não existe mais de 20 vezes em um minuto, até o site mandar esperar. No mesmo minuto, um celular fora do Wi-Fi ainda tem de conseguir entrar. Há dois sinais de erro, e em qualquer um deles **não abram para convidados** antes de corrigir:
  - **O celular também é barrado:** o site está vendo pessoas diferentes como uma só.
  - **O site nunca manda esperar**, mesmo com bem mais de 20 tentativas em um minuto: cada tentativa parece vir de outro lugar, e o limite não vale.

  O conserto é no painel, em `SaltosDoProxy`, sem mudar o código. É quantos endereços o site conta, do fim para o começo, na lista que o Render manda: com `visitante, Cloudflare, rede interna`, são 3. O Render não documenta esse número. Foi medido aqui em 28/12/2026: com 3, passam 20 tentativas por minuto, e forjar o endereço não escapa. Falta a prova do celular em outra rede. Não ponham um número maior do que o medido: aí passa a valer um endereço que o próprio visitante escreve, e ele escapa do limite.

## O que segura a publicação

- **Antes de abrir para qualquer pessoa:** o dono precisa aprovar os textos de `/termos` e `/privacidade` e `Contato__Email` e `Contato__Responsavel` precisam estar preenchidos. Até lá, o endereço é só para teste, com poucos convidados avisados.
- **Chaves:** as do Brevo e do Cloudinary, criadas pelo dono. Sem a do Brevo, ninguém consegue abrir conta nova.

## O que ainda não foi testado

O envio real de e-mail, o Cloudinary real e o limite de tentativas com duas pessoas em redes diferentes. A montagem com Docker, o Render, o Neon e o preparo do banco ao abrir já funcionaram no serviço real.
