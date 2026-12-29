using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;
using static Plataforma.Web.Rotas.RotasDeEvento;

namespace Plataforma.Web.Rotas;

/// <summary>
/// Outras versões do salão: "se chover", "com mais gente". O casal mexe nelas à vontade, e o convidado e o buffet continuam vendo a que vale.
/// Trocar guarda a que valia no lugar da que entrou: nenhuma se perde.
/// </summary>
public static class RotasDasVersoes
{
    /// <summary>Além da que vale.</summary>
    public const int Maximo = 3;
    private const int MaximoDoDesenho = 200_000;

    /// <summary>A peça tem um nome curto qualquer: só na hora de valer ela ganha um id do banco.</summary>
    internal record PecaDaVersao(string? Id, string? Tipo, string? Nome, int Lugares, decimal X, decimal Y, int Giro);
    /// <summary>Lugares: convidado e "peça:cadeira".</summary>
    internal record Desenho(List<PecaDaVersao?>? Pecas, Dictionary<Guid, string?>? Lugares);

    internal static Desenho? Ler(string json)
    {
        try { return json.Length > MaximoDoDesenho ? null : JsonSerializer.Deserialize<Desenho>(json, JsonSerializerOptions.Web); }
        catch (JsonException) { return null; }
    }
    private static string Escrever(Desenho d) => JsonSerializer.Serialize(d, JsonSerializerOptions.Web);

    private static (string Peca, int Cadeira)? Lugar(string? texto) => texto?.Split(':') is [var p, var c] && int.TryParse(c, System.Globalization.NumberStyles.None, null, out var n) ? (p, n) : null;

    /// <summary>As mesmas regras do salão que vale. Devolve o desenho arrumado, ou o código do primeiro erro.</summary>
    private static (Desenho? Certo, string? Erro) Conferir(Desenho? d, HashSet<Guid> pessoas, HashSet<string> nomesDeAntes)
    {
        if (d is not { Pecas: { Count: > 0 } pecas, Lugares: { } lugares }) return (null, "texto");
        if (pecas.Count > RotasDoSalao.MaximoDePecas) return (null, "muitos");
        var (certas, cabem, ocupadas) = (new List<PecaDaVersao?>(), new Dictionary<string, int>(), new HashSet<(string, int)>());
        foreach (var n in pecas)
        {
            if (n is not { Id: { Length: > 0 and <= 40 } id, Tipo: { } tipo } || id.Contains(':') || !Enum.GetNames<TipoDePeca>().Contains(tipo)) return (null, "texto");
            var p = new Peca { Tipo = Enum.Parse<TipoDePeca>(tipo), Nome = (n.Nome ?? "").Replace("\0", "").Trim(), Lugares = n.Lugares, X = n.X, Y = n.Y, Giro = n.Giro };
            if (RotasDoSalao.Conferir(p) is { } erro) return (null, erro);
            // Quando a versão passar a valer, o convidado lê. Um nome que já estava aqui antes desta regra não impede de mexer no resto.
            if (!nomesDeAntes.Contains(p.Nome) && Pix.EstaNoTexto(p.Nome)) return (null, "nomecomchave");
            if (!cabem.TryAdd(id, p.Lugares)) return (null, "texto");
            certas.Add(new(id, tipo, p.Nome, p.Lugares, p.X, p.Y, p.Giro));
        }
        var sentados = new Dictionary<Guid, string?>();
        foreach (var (quem, onde) in lugares)
        {
            if (Lugar(onde) is not { } l || l.Cadeira >= cabem.GetValueOrDefault(l.Peca) || !ocupadas.Add(l)) return (null, "lugar");
            if (pessoas.Contains(quem)) sentados[quem] = $"{l.Peca}:{l.Cadeira}";   // quem saiu da lista não fica guardado aqui
        }
        return (new(certas, sentados), null);
    }

    /// <summary>O salão que vale agora, no formato de uma versão.</summary>
    private static async Task<Desenho> OQueVale(AppDb db) => new(
        [.. (await RotasDoSalao.Pecas(db)).Select(p => new PecaDaVersao(p.Id.ToString(), p.Tipo, p.Nome, p.Lugares, p.X, p.Y, p.Giro))],
        (await db.Convidados.AsNoTracking().Where(p => p.MesaId != null).Select(p => new { p.Id, p.MesaId, p.Cadeira }).ToListAsync()).ToDictionary(p => p.Id, p => (string?)$"{p.MesaId}:{p.Cadeira}"));

    /// <summary>Quem confirmou e onde está, em um texto só. A tela monta o mesmo em lib/versoes.js.</summary>
    private static async Task<string> Confirmados(AppDb db) => string.Join(';',
        (await db.Convidados.AsNoTracking().Where(p => p.Resposta == Resposta.Vai && p.MesaId != null).Select(p => new { p.Id, p.MesaId, p.Cadeira }).ToListAsync())
        .Select(p => $"{p.Id}={p.MesaId}:{p.Cadeira}").Order(StringComparer.Ordinal));

    public static void MapVersoes(this WebApplication app)
    {
        var g = app.MapGroup("/e/{eventoId:guid}").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        static IResult Salvo(Guid eventoId) => Voltar($"/e/{eventoId}", "aviso", "salvo");
        static IResult Erro(Guid eventoId, string erro) => Voltar($"/e/{eventoId}", "erro", erro);
        static bool Nome(IFormCollection campos, out string nome) => (nome = Formulario.Limpo(campos, "nome")).Length is > 0 and <= 40;
        static bool Antiga(IFormCollection campos, VersaoDoSalao v) => campos["numero"] != v.Numero.ToString(System.Globalization.CultureInfo.InvariantCulture);

        // Nasce igual ao salão que vale: experimentar começa de onde o casal está.
        g.MapPost("/versoes", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            if (!Nome(campos, out var nome)) return Erro(eventoId, "texto");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (!planos.TemVersoes(acesso.Evento!)) return Erro(eventoId, "plano");
            var id = IdDoEnvio(campos);
            if (await db.Versoes.AnyAsync(v => v.Id == id)) return Salvo(eventoId);
            if (await db.Versoes.CountAsync() >= Maximo) return Erro(eventoId, "muitasversoes");
            var desenho = await OQueVale(db);
            if (desenho.Pecas!.All(p => p!.Lugares == 0)) return Erro(eventoId, "semsalao");
            db.Add(new VersaoDoSalao { Id = id, Nome = nome, Desenho = Escrever(desenho) });
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/salao/nome", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            if (!Nome(campos, out var nome)) return Erro(eventoId, "texto");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var e = acesso.Evento!;
            // O nome é do salão que a pessoa via: depois de uma troca, quem vale é outro.
            if (e.NomeDoSalao != nome && campos["antes"].ToString() != (e.NomeDoSalao ?? "")) return Erro(eventoId, "versao");
            e.NomeDoSalao = nome;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/versoes/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Versoes.FirstOrDefaultAsync(x => x.Id == id) is not { } v) return Results.NotFound();
            if (!planos.TemVersoes(acesso.Evento!)) return Erro(eventoId, "plano");
            if (campos.ContainsKey("nome"))
            {
                if (!Nome(campos, out var nome)) return Erro(eventoId, "texto");
                if (Antiga(campos, v)) return Erro(eventoId, "versao");   // depois de uma troca, este id guarda outro salão
                v.Nome = nome;
            }
            if (campos.ContainsKey("desenho"))
            {
                if (Antiga(campos, v)) return Erro(eventoId, "versao");
                var (certo, erro) = Conferir(Ler(campos["desenho"].ToString()), [.. await db.Convidados.Select(p => p.Id).ToListAsync()],
                    [.. Ler(v.Desenho)?.Pecas?.Select(p => p?.Nome).OfType<string>() ?? [], .. await db.Pecas.Select(p => p.Nome).ToListAsync()]);
                if (certo is null) return Erro(eventoId, erro!);
                // Gravado, um acento ocupa mais do que no envio: o que não daria para ler depois não entra.
                if (Escrever(certo) is not { Length: <= MaximoDoDesenho } texto) return Erro(eventoId, "muitos");
                (v.Desenho, v.Numero) = (texto, v.Numero + 1);
            }
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/versoes/{id:guid}/usar", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var e = acesso.Evento!;
            if (await db.Versoes.FirstOrDefaultAsync(x => x.Id == id) is not { } v) return Results.NotFound();
            if (!planos.TemVersoes(e)) return Erro(eventoId, "plano");
            if (Antiga(campos, v)) return Erro(eventoId, "versao");   // também é o mesmo toque, repetido: a troca já aconteceu
            // A tela disse quem perde o lugar. Se alguém confirmou ou mudou de cadeira depois disso, o casal confere de novo antes de trocar.
            if (campos.TryGetValue("confirmados", out var visto) && visto != await Confirmados(db)) return Erro(eventoId, "lugaresmudaram");
            var (novo, valia) = (Ler(v.Desenho)!, await OQueVale(db));

            await db.Convidados.ExecuteUpdateAsync(s => s.SetProperty(p => p.MesaId, (Guid?)null).SetProperty(p => p.Cadeira, (int?)null));
            await db.Pecas.ExecuteDeleteAsync();
            var ids = novo.Pecas!.ToDictionary(p => p!.Id!, _ => Guid.CreateVersion7());
            var ordem = 0;
            foreach (var p in novo.Pecas!) db.Add(new Peca { Id = ids[p!.Id!], Tipo = Enum.Parse<TipoDePeca>(p.Tipo!), Nome = p.Nome!, Lugares = p.Lugares, X = p.X, Y = p.Y, Giro = p.Giro, Ordem = ++ordem });
            await db.SaveChangesAsync();
            foreach (var p in await db.Convidados.Where(p => p.Resposta != Resposta.NaoVai).ToListAsync())
                if (Lugar(novo.Lugares!.GetValueOrDefault(p.Id)) is { } l) p.Sentar(ids[l.Peca], l.Cadeira);
            (v.Desenho, v.Numero, v.Nome, e.NomeDoSalao) = (Escrever(valia), v.Numero + 1, e.NomeDoSalao ?? "Salão de antes", v.Nome);
            // Sem nenhuma peça não há o que guardar: a versão não pode ficar vazia.
            if (valia.Pecas!.Count == 0) db.Remove(v);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Tirar vale em qualquer plano. O número confere que é mesmo o salão que a pessoa viu: a troca guarda o que valia neste mesmo id.
        g.MapPost("/versoes/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez() || await db.Versoes.FirstOrDefaultAsync(x => x.Id == id) is not { } v) return Results.NotFound();
            if (Antiga(campos, v)) return Erro(eventoId, "versao");
            db.Remove(v);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });
    }
}
