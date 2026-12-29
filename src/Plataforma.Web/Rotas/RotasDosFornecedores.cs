using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDaFesta;
using static Plataforma.Web.Rotas.RotasDeConta;
using static Plataforma.Web.Rotas.RotasDeEvento;

namespace Plataforma.Web.Rotas;

/// <summary>P é a pergunta, R a resposta, Minha diz que foi o casal que escreveu a pergunta.</summary>
public record RespostaDoFornecedor(string P, string R, bool Minha = false);

/// <summary>Antes é a resposta que a pessoa via quando começou a escrever. Serve para não apagar o que a outra escreveu nesse meio-tempo.</summary>
public record RespostaEnviada(string P, string R, bool Minha = false, string? Antes = null);

/// <summary>Quem o casal está avaliando para cada item da festa.</summary>
public static class RotasDosFornecedores
{
    private const int Maximo = 300, MaximoDeRespostas = 60;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    internal static List<RespostaDoFornecedor> Ler(string json) => JsonSerializer.Deserialize<List<RespostaDoFornecedor>>(json, Json) ?? [];

    /// <summary>Junta as respostas dos dois quando escreveram ao mesmo tempo. A mesma regra está em juntarRespostas, no site.</summary>
    internal static string Juntar(string guardada, string nova, string? antes)
    {
        if (antes is null || guardada == antes || guardada == "" || nova.Contains(guardada)) return nova;
        if (antes != "" && guardada.IndexOf(antes, StringComparison.Ordinal) is >= 0 and var onde) return (guardada[..onde] + nova + guardada[(onde + antes.Length)..]).Trim();
        return nova == "" ? guardada : $"{guardada}\n{nova}";
    }

    /// <summary>A proposta de quem foi escolhido vira o valor do item. Contrato assinado não muda; sem lista, o preço por pessoa não troca um total que já existe.</summary>
    private static async Task Aplicar(AppDb db, Fornecedor x, ItemOrcamento i)
    {
        if (i.Contratado is not null || x.Preco is not { } preco) return;
        if (!x.PorPessoa) (i.Previsto, i.PorPessoa, i.Fixo) = (preco + x.PorFora, null, 0);
        else if (i.PorPessoa is not null || await db.Convidados.AnyAsync(p => p.Resposta != Resposta.NaoVai))
            (i.PorPessoa, i.Fixo, i.Unidades) = (preco, x.PorFora, null);
    }

    /// <summary>Marca quem vai fazer: o escolhido antes volta para a conversa, e a proposta vira o valor do item.</summary>
    internal static async Task Escolher(AppDb db, Fornecedor x, ItemOrcamento i)
    {
        foreach (var outro in await db.Fornecedores.Where(y => y.ItemId == x.ItemId && y.Id != x.Id && y.Situacao == SituacaoDoFornecedor.Escolhido).ToListAsync())
            outro.Situacao = SituacaoDoFornecedor.Conversando;
        x.Situacao = SituacaoDoFornecedor.Escolhido;
        await Aplicar(db, x, i);
    }

    private static void Preencher(Formulario f, IFormCollection campos, Fornecedor x)
    {
        (x.Nome, x.Contato, x.Nota) = (f.Texto("nome", 120), f.TextoOpcional("contato", 120), f.TextoOpcional("nota", 2000));
        var tipo = Formulario.Limpo(campos, "tipo");
        x.Tipo = tipo.Length is > 0 and <= 20 && tipo.All(char.IsAsciiLetterLower) ? tipo : "outro";
        (x.Preco, x.PorPessoa, x.PorFora) = (f.ValorOpcional("preco"), campos["porPessoa"] == "sim", f.Valor("porFora", aceitaZero: true));
        x.ReuniaoDia = f.DataOpcional("reuniaoDia");
        var hora = Formulario.Limpo(campos, "reuniaoHora");
        if (hora == "") x.ReuniaoHora = null;
        else if (x.ReuniaoDia is null) f.Falhou("horasemdia");
        else if (TimeOnly.TryParseExact(hora, "HH:mm", out var h)) x.ReuniaoHora = h;
        else f.Falhou("hora");
        if (x.Preco + x.PorFora > Dinheiro.Maximo) f.Falhou("valor");   // a soma vira o valor do item, que tem o mesmo teto
        var cnpj = Formulario.Limpo(campos, "cnpj");
        x.Cnpj = cnpj == "" ? null : EmpresaPorCnpj.Limpar(cnpj);
        if (cnpj != "" && x.Cnpj is null) f.Falhou("cnpj");
    }

    public static void MapFornecedores(this WebApplication app)
    {
        var g = app.MapGroup("/e/{eventoId:guid}/fornecedores").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        static IResult Salvo(Guid eventoId) => Voltar($"/e/{eventoId}", "aviso", "salvo");
        static IResult Erro(Guid eventoId, string erro) => Voltar($"/e/{eventoId}", "erro", erro);

        // "item" é o item da festa; sem ele, "novoItem" põe um na lista, ainda sem valor.
        g.MapPost("", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var (f, id) = (new Formulario(campos), IdDoEnvio(campos));
            // O mesmo envio repetido corrige o que já entrou, em vez de criar outro.
            var ja = await db.Fornecedores.FirstOrDefaultAsync(x => x.Id == id);
            if (ja is null && await db.Fornecedores.CountAsync() >= Maximo) return Erro(eventoId, "muitos");
            var novo = ja ?? new Fornecedor { Id = id, Nome = "", Tipo = "" };
            Preencher(f, campos, novo);
            if (ja is null)
            {
                if (Guid.TryParse(campos["item"], out var itemId))
                {
                    if (!await db.Itens.AnyAsync(i => i.Id == itemId)) return Erro(eventoId, "mudouitem");
                    novo.ItemId = itemId;
                }
                else
                {
                    var item = new ItemOrcamento { Categoria = "Festa", Descricao = f.Texto("novoItem", 120), Ordem = (await db.Itens.MaxAsync(x => (int?)x.Ordem) ?? 0) + 1 };
                    db.Add(item);
                    novo.ItemId = item.Id;
                }
                db.Add(novo);
            }
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Fornecedores.Include(x => x.Item).FirstOrDefaultAsync(x => x.Id == id) is not { } x) return Results.NotFound();
            var (f, antes, gravado) = (new Formulario(campos), (x.Preco, x.PorPessoa, x.PorFora), Visto.De(x));
            var minha = Visto.SemResposta(campos).Any(y =>
            {
                var como = new Fornecedor { Nome = "", Tipo = "" };
                Preencher(new(y), y, como);
                return Visto.De(como) == gravado;
            });
            Preencher(f, campos, x);
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            if (!minha && Visto.Mudou(campos, gravado, Visto.De(x))) return Erro(eventoId, "mudouaqui");
            // Só uma proposta nova mexe na festa: corrigir o telefone não desfaz um valor que o casal mudou à mão.
            if (x.Situacao == SituacaoDoFornecedor.Escolhido && antes != (x.Preco, x.PorPessoa, x.PorFora)) await Aplicar(db, x, x.Item!);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Durante a reunião muda só o preço: o resto da ficha, que a outra pessoa pode estar corrigindo, fica como está.
        g.MapPost("/{id:guid}/proposta", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Fornecedores.Include(x => x.Item).FirstOrDefaultAsync(x => x.Id == id) is not { } x) return Results.NotFound();
            var (f, antes) = (new Formulario(campos), (x.Preco, x.PorFora));
            if (campos.ContainsKey("preco")) x.Preco = f.ValorOpcional("preco");
            if (campos.ContainsKey("porFora")) x.PorFora = f.Valor("porFora", aceitaZero: true);
            if (x.Preco + x.PorFora > Dinheiro.Maximo) f.Falhou("valor");
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            if ((Visto.Mudou(campos, "preco", antes.Preco, x.Preco) || Visto.Mudou(campos, "porFora", antes.PorFora, x.PorFora)) && !Visto.EhMeu(campos, antes.Preco, antes.PorFora)) return Erro(eventoId, "mudouproposta");
            if (x.Situacao == SituacaoDoFornecedor.Escolhido && antes != (x.Preco, x.PorFora)) await Aplicar(db, x, x.Item!);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/{id:guid}/situacao", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            if (await db.Fornecedores.FirstOrDefaultAsync(x => x.Id == id) is not { } x) return Results.NotFound();
            var f = new Formulario(campos);
            var para = f.Opcao<SituacaoDoFornecedor>("para");
            if (!f.Ok || para == SituacaoDoFornecedor.Escolhido) return Erro(eventoId, "texto");   // escolher mexe na festa: tem rota própria
            x.Situacao = para;
            await db.SaveChangesAsync();
            return Salvo(eventoId);
        });

        // Só vêm as perguntas que mudaram: o que a outra pessoa respondeu ao mesmo tempo continua.
        g.MapPost("/{id:guid}/respostas", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Fornecedores.FirstOrDefaultAsync(x => x.Id == id) is not { } x) return Results.NotFound();
            List<RespostaEnviada>? novas = null;
            var texto = campos["respostas"].ToString().Replace("\\u0000", "").Replace("\0", "");
            try { if (texto.Length <= 200_000) novas = JsonSerializer.Deserialize<List<RespostaEnviada>>(texto, Json); }
            catch (JsonException) { }
            if (novas is not { Count: > 0 and <= MaximoDeRespostas } || novas.Any(n => n is not { P.Length: > 0 and <= 200, R.Length: <= 2000, Antes: null or { Length: <= 2000 } })) return Erro(eventoId, "texto");
            var todas = Ler(x.Respostas);
            foreach (var n in novas)
            {
                var onde = todas.FindIndex(y => y.P == n.P);
                var junta = Juntar(onde >= 0 ? todas[onde].R : "", n.R.Trim(), n.Antes?.Trim());
                if (junta.Length > 2000) return Erro(eventoId, "texto");
                var r = new RespostaDoFornecedor(n.P, junta, n.Minha);
                if (r is { R: "", Minha: false }) { if (onde >= 0) todas.RemoveAt(onde); }
                else if (onde >= 0) todas[onde] = r;
                else todas.Add(r);
            }
            if (todas.Count > MaximoDeRespostas) return Erro(eventoId, "muitos");
            x.Respostas = JsonSerializer.Serialize(todas, Json);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // A proposta escolhida vira o valor do item na festa. Contrato assinado não muda. O nome e o contato escritos no item também não:
        // são do casal, e voltam a aparecer se a escolha se desfizer. Enquanto isso a tela mostra o escolhido por cima (quemFaz).
        g.MapPost("/{id:guid}/escolher", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Fornecedores.Include(x => x.Item).FirstOrDefaultAsync(x => x.Id == id) is not { } x) return Results.NotFound();
            await Escolher(db, x, x.Item!);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Fornecedores.FirstOrDefaultAsync(x => x.Id == id) is not { } x) return Results.NotFound();
            db.Remove(x);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}", "aviso", "excluido");
        });

        // Só lê e devolve: nada é gravado.
        g.MapPost("/cnpj", async (Guid eventoId, IFormCollection campos, EmpresaPorCnpj empresas, CancellationToken ct) =>
        {
            if (EmpresaPorCnpj.Limpar(Formulario.Limpo(campos, "cnpj")) is not { } cnpj) return Erro(eventoId, "cnpj");
            var (achou, empresa) = await empresas.Ler(cnpj, ct);
            return empresa is not null ? Results.Json(empresa) : Erro(eventoId, achou ? "cnpjfora" : "cnpjnao");
        }).RequireRateLimiting("link");

        g.MapGet("/{id:guid}/reuniao.ics", async (Guid eventoId, Guid id, HttpContext http, AppDb db, AcessoAoEvento acesso) =>
        {
            if (await db.Fornecedores.AsNoTracking().Include(x => x.Item).FirstOrDefaultAsync(x => x.Id == id && x.ReuniaoDia != null) is not { } x) return Results.NotFound();
            http.Response.Headers.CacheControl = "no-store";
            return Results.File(System.Text.Encoding.UTF8.GetBytes(Lembrete.DaReuniao(x, DateTime.UtcNow)), "text/calendar; charset=utf-8", "reuniao.ics");
        });
    }
}
