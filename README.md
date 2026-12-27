# Noivos em Dia

Plataforma para o casal organizar e pagar o casamento sem se endividar. Ela junta o dinheiro guardado, os contratos, os convidados e os presentes, e mostra o que já cabe no bolso.

> Projeto em desenvolvimento, com nome provisório. Ainda não está no ar. O casal, os convidados e os valores das telas são fictícios.

## Telas

| Página inicial | Painel do casal |
|---|---|
| ![Página inicial](prints/01-inicio.jpg) | ![Painel do casal, com dados fictícios](prints/05-painel.jpg) |

| Mapa de mesas em 3D | Podemos fechar? |
|---|---|
| ![Mapa de mesas em 3D](prints/09-mesas.jpg) | ![Teste de uma proposta antes de assinar](prints/08-podemos-fechar.jpg) |

## O que já funciona

* **Podemos fechar?** Antes de assinar um contrato, o casal testa a proposta e vê qual seria o mês mais apertado.
* **Dinheiro:** meta, valores guardados, estimativa de rendimento com taxas do Banco Central, parcelas e pagamentos.
* **Fornecedores:** propostas lado a lado, perguntas para a reunião e consulta de CNPJ.
* **Convidados:** um link por família, resposta sem criar conta e lista para o buffet.
* **Mesas:** salão em 3D, em que o casal arrasta pessoas e mesas, com versão em lista.
* **Presentes:** o convidado escolhe e paga por Pix direto na conta do casal, que confere e confirma.

Ainda não há planos pagos nem cobrança. O Pix não foi testado com dinheiro de verdade.

## Stack

**Backend:** C#, ASP.NET Core (.NET 10), Entity Framework Core, ASP.NET Core Identity<br>
**Frontend:** Astro, React, Three.js<br>
**Banco:** PostgreSQL<br>
**Testes:** xUnit e o executor de testes do Node.js

## Organização

| Pasta | O que tem |
|---|---|
| `src/Plataforma.Nucleo` | Regras e contas, sem depender da web |
| `src/Plataforma.Web` | Servidor, rotas, contas de usuário e banco |
| `web` | Páginas em Astro e partes interativas em React |
| `tests` | Testes do servidor, com PostgreSQL de verdade |

## Rodar no computador

Requer .NET 10, Node.js e PostgreSQL. Os comandos são para o PowerShell, na pasta do projeto. Troque os dados do banco pelos seus.

```powershell
dotnet user-secrets set "ConnectionStrings:Banco" "Host=localhost;Database=casamento_dev;Username=USUARIO;Password=SENHA" --project src/Plataforma.Web
npm --prefix web ci
npm --prefix web run build
dotnet run --project src/Plataforma.Web
```

O sistema abre em `http://localhost:5180`, e o banco é preparado na primeira vez. Os e-mails são gravados em arquivo; nada é enviado.

## Testes

```powershell
dotnet test tests/Plataforma.Testes
npm --prefix web test
```

## Fotos

As fotos são do Unsplash e do Pexels, com a autoria em [web/fotos/CREDITOS.md](web/fotos/CREDITOS.md).

---

Desenvolvido por [Leonardo Borda](https://github.com/bordaleo)
