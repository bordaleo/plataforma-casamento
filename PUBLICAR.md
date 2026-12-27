# Publicar no Render

Nada foi publicado ainda. O arquivo `render.yaml` já descreve o servidor. Falta escolher o plano, criar o banco e preencher os valores abaixo no painel do Render. **Nenhum deles vai para o git, nem para uma conversa.**

## O que preencher

| Nome no Render | Formato | Se faltar |
|---|---|---|
| `ConnectionStrings__Banco` | `Host=...;Port=5432;Database=casamento_...;Username=...;Password=...` O endereço que começa com `postgres://` não serve. O nome do banco precisa começar com `casamento_` | O site não sobe |
| `EnderecoPublico` | `https://endereco-do-site`, sem barra no fim | O site não sobe |
| `Email__Remetente` | um e-mail já confirmado no Brevo | Nenhum e-mail sai, nem o de criar outra senha |
| `Brevo__ApiKey` | chave de API do Brevo, só deste projeto | Nenhum e-mail sai |
| `Cloudinary__Nuvem` | nome da nuvem | A foto não é guardada, e o casal é avisado |
| `Cloudinary__Chave` | só números | Igual |
| `Cloudinary__Segredo` | letras e números | Igual |

Sem as chaves de e-mail e de fotos o site abre e funciona. O registro do servidor diz o que falta, sem mostrar valor nenhum.

Já vêm prontos no `render.yaml`: `AtrasDeProxy=true`, `Email__Provedor=brevo` e `Fotos__Provedor=cloudinary`.

## Cuidados

- **Plano:** o preparo do banco antes de cada publicação (`preDeployCommand`) só existe em plano pago. O `render.yaml` pede o menor deles, `0.5c-512mb`.
- **Porta:** o site escuta na 10000, o padrão do Render. Não mudem `PORT` no painel.
- **Fotos:** o disco do Render se apaga a cada publicação. Por isso as fotos ficam no Cloudinary.
- **Primeira visita:** conferir no registro se o endereço de quem visita aparece certo. O limite de tentativas por minuto depende disso.

## O que ainda não foi testado

A montagem com Docker, o Render, o envio real de e-mail e o Cloudinary real. O site foi aberto em modo de produção neste computador, sem Docker.
