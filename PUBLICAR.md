# Publicar no Render

Nada foi publicado ainda. O arquivo `render.yaml` já descreve o servidor. Falta escolher o plano, criar o banco e preencher os valores abaixo no painel do Render. **Nenhum deles vai para o git, nem para uma conversa.**

## Passos, na ordem

1. **Resolver o que segura a publicação**, no fim desta página.
2. **Criar o banco:** no Render, um PostgreSQL na região Virginia, a mesma do site. Em "Database", o nome precisa começar com `casamento_`, por exemplo `casamento_site`.
3. **Copiar o endereço interno do banco** ("Internal Database URL") e separar as partes. Ele vem como `postgresql://USUARIO:SENHA@SERVIDOR/BANCO` e vira `Host=SERVIDOR;Port=5432;Database=BANCO;Username=USUARIO;Password=SENHA`.
4. **Criar o serviço pelo `render.yaml`** ("New", depois "Blueprint", e escolher o repositório). O Render pede os valores da tabela abaixo. Ao terminar de criar, ele pode já fazer a primeira publicação.
5. **Conferir `EnderecoPublico`** com o endereço que o Render deu ao site. Se o nome já estava em uso, ele vem com letras a mais: corrijam o valor.
6. **Publicar à mão:** "Manual Deploy", na página do serviço. É assim também nas próximas vezes, porque a publicação automática está desligada. O banco é preparado sozinho antes de o site abrir.
7. **Conferir:** abrir `/saude`, criar uma conta de teste, confirmar com o código que chega por e-mail, pedir outra senha, enviar uma foto e abrir o site do casal no celular.

## O que preencher

| Nome no Render | Formato | Se faltar |
|---|---|---|
| `ConnectionStrings__Banco` | `Host=...;Port=5432;Database=casamento_...;Username=...;Password=...` O endereço que começa com `postgres://` não serve. O nome do banco precisa começar com `casamento_` | O site não sobe |
| `EnderecoPublico` | `https://endereco-do-site`, sem barra no fim | O site não sobe |
| `Email__Remetente` | um e-mail já confirmado no Brevo | Nenhum e-mail sai: **ninguém consegue abrir conta nova** nem criar outra senha |
| `Brevo__ApiKey` | chave de API do Brevo, só deste projeto | Igual |
| `Cloudinary__Nuvem` | nome da nuvem | A foto não é guardada, e o casal é avisado |
| `Cloudinary__Chave` | só números | Igual |
| `Cloudinary__Segredo` | letras e números | Igual |

Sem as chaves de e-mail o site abre, mas o código de confirmação não chega e ninguém começa uma conta. Sem as de fotos, só as fotos param. O registro do servidor diz o que falta, sem mostrar valor nenhum.

Já vêm prontos no `render.yaml`: `AtrasDeProxy=true`, `Email__Provedor=brevo` e `Fotos__Provedor=cloudinary`.

## Cuidados

- **Plano:** o preparo do banco antes de cada publicação (`preDeployCommand`) só existe em plano pago. O `render.yaml` pede o menor deles, `0.5c-512mb`.
- **Porta:** o site escuta na 10000, o padrão do Render. Não mudem `PORT` no painel.
- **Fotos:** o disco do Render se apaga a cada publicação. Por isso as fotos ficam no Cloudinary.
- **Códigos por e-mail:** o site manda no máximo 200 códigos de confirmação por dia, e até 40 deles para a mesma rede. Os e-mails de senha têm limite próprio, de 40 pedidos por dia em cada rede (`Limites__SenhaPorRede`), mas não há um teto para o site todo. Por isso, muitas redes ao mesmo tempo ainda podem gastar a cota do Brevo: acompanhem o uso por lá. Com um plano maior, aumentem em `Limites__CodigosPorDia`.
- **Limite de tentativas:** é contado por rede, e o site não registra o endereço de quem visita. Para conferir, errem a senha de uma conta que não existe mais de 20 vezes em um minuto, até o site mandar esperar. No mesmo minuto, um celular fora do Wi-Fi ainda tem de conseguir entrar. Se ele também for barrado, o site está vendo todos como uma pessoa só: não divulguem antes de corrigir.

## O que segura a publicação

- **Decisões do dono:** o nome final e o plano pago do Render.

## O que ainda não foi testado

A montagem com Docker, o Render, o envio real de e-mail e o Cloudinary real. O site foi aberto em modo de produção neste computador, sem Docker.
