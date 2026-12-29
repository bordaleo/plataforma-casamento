using System.Globalization;
using System.Numerics;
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

/// <summary>O mapa de mesas: o casal monta o salão e diz quem senta onde.</summary>
public static class RotasDoSalao
{
    internal const int MaximoDePecas = 80;

    internal record PecaNaTela(Guid Id, string Tipo, string Nome, int Lugares, decimal X, decimal Y, int Giro);
    private record PecaNova(string? Tipo, string? Nome, int Lugares, decimal X, decimal Y, int Giro);

    internal static async Task<PecaNaTela[]> Pecas(AppDb db) =>
        [.. (await db.Pecas.AsNoTracking().OrderBy(p => p.Ordem).ThenBy(p => p.Id).ToListAsync()).Select(p => new PecaNaTela(p.Id, p.Tipo.ToString(), p.Nome, p.Lugares, p.X, p.Y, p.Giro))];

    internal static bool TemLugares(TipoDePeca tipo) => tipo is TipoDePeca.Redonda or TipoDePeca.Retangular;

    /// <summary>Arruma o que dá para arrumar e devolve o código do primeiro erro.</summary>
    internal static string? Conferir(Peca p)
    {
        (p.X, p.Y) = (Math.Round(p.X, 2), Math.Round(p.Y, 2));
        if (!TemLugares(p.Tipo)) p.Lugares = 0;
        return p.Nome.Length is 0 or > 40 ? "texto"
            : p.X is < -14 or > 14 || p.Y is < -10 or > 10 || p.Giro is < 0 or > 359 || TemLugares(p.Tipo) && p.Lugares is < 1 or > 20 ? "quantidade" : null;
    }

    /// <summary>O navegador manda ponto decimal em qualquer idioma. O que não é número vira 999, que nenhum limite aceita.</summary>
    private static T Numero<T>(IFormCollection campos, string nome, T atual) where T : INumber<T> => !campos.ContainsKey(nome) ? atual
        : T.TryParse(campos[nome].ToString(), NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var n) ? n : T.CreateChecked(999);

    private static List<PecaNova?>? LerPecas(string json)
    {
        try { return json.Length > 60_000 ? null : JsonSerializer.Deserialize<List<PecaNova?>>(json, JsonSerializerOptions.Web); }
        catch (JsonException) { return null; }
    }

    /// <summary>Campos l_{convidado} com "mesa:cadeira", ou vazio para levantar. Nulo se algum não der para entender.</summary>
    internal static Dictionary<Guid, (Guid Mesa, int Cadeira)?>? LerLugares(IFormCollection campos)
    {
        var pedidos = new Dictionary<Guid, (Guid, int)?>();
        foreach (var (campo, valor) in campos.Where(c => c.Key.StartsWith("l_")))
        {
            (Guid, int)? lugar = null;
            if (valor.ToString() is { Length: > 0 } texto)
            {
                if (texto.Split(':') is not [var m, var c] || !Guid.TryParse(m, out var mesa) || !int.TryParse(c, NumberStyles.None, CultureInfo.InvariantCulture, out var cadeira)) return null;
                lugar = (mesa, cadeira);
            }
            if (!Guid.TryParse(campo[2..], out var id) || !pedidos.TryAdd(id, lugar)) return null;
        }
        return pedidos.Count == 0 ? null : pedidos;
    }

    /// <summary>O campo de_{convidado} diz onde a tela mostrava a pessoa. Se ela já saiu dali, quem pediu estava vendo um salão antigo.</summary>
    internal static bool Desatualizado(IFormCollection campos, List<Convidado> pessoas, Dictionary<Guid, (Guid Mesa, int Cadeira)?> pedidos) =>
        // Quem já está no lugar pedido não conta: é o mesmo toque chegando duas vezes.
        pessoas.Where(p => pedidos[p.Id] is { } l ? (p.MesaId, p.Cadeira) != (l.Mesa, l.Cadeira) : p.MesaId is not null).Any(p =>
            campos["emPe"] == "sim" && p.MesaId is not null
            || campos.TryGetValue($"de_{p.Id}", out var de) && !string.Equals(de, p.MesaId is null ? "" : $"{p.MesaId}:{p.Cadeira}", StringComparison.OrdinalIgnoreCase));

    /// <summary>Tudo ou nada, com o evento já travado e a transação aberta por quem chama. Falso: alguma cadeira não existe ou já é de outra pessoa.</summary>
    internal static async Task<bool> Sentar(AppDb db, List<Convidado> pessoas, Dictionary<Guid, (Guid Mesa, int Cadeira)?> pedidos)
    {
        var ids = pessoas.Select(p => p.Id).ToList();
        var mesas = await db.Pecas.ToDictionaryAsync(p => p.Id, p => p.Lugares);
        var ocupadas = (await db.Convidados.Where(p => p.MesaId != null && !ids.Contains(p.Id)).Select(p => new { p.MesaId, p.Cadeira }).ToListAsync())
            .Select(p => (p.MesaId!.Value, p.Cadeira!.Value)).ToHashSet();
        foreach (var p in pessoas)
            if (pedidos[p.Id] is { } l && (p.Resposta == Resposta.NaoVai || l.Cadeira >= mesas.GetValueOrDefault(l.Mesa) || !ocupadas.Add(l))) return false;
        // Todos levantam antes de alguém sentar: numa troca, o índice único veria duas pessoas na mesma cadeira.
        foreach (var p in pessoas) p.Levantar();
        await db.SaveChangesAsync();
        foreach (var p in pessoas) if (pedidos[p.Id] is { } l) p.Sentar(l.Mesa, l.Cadeira);
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException) { return false; }
        return true;
    }

    private static Task LevantarDaMesa(AppDb db, Guid mesaId, int aPartirDe) =>
        db.Convidados.Where(p => p.MesaId == mesaId && p.Cadeira >= aPartirDe)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.MesaId, (Guid?)null).SetProperty(p => p.Cadeira, (int?)null));

    public static void MapSalao(this WebApplication app)
    {
        var g = app.MapGroup("/e/{eventoId:guid}").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        static IResult Salvo(Guid eventoId) => Voltar($"/e/{eventoId}", "aviso", "salvo");
        static IResult Erro(Guid eventoId, string erro) => Voltar($"/e/{eventoId}", "erro", erro);

        g.MapPost("/salao", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            if (LerPecas(campos["pecas"].ToString()) is not { Count: > 0 } novas) return Erro(eventoId, "texto");
            if (novas.Count > MaximoDePecas) return Erro(eventoId, "muitos");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var id = IdDoEnvio(campos);   // vai na primeira peça: o mesmo envio repetido é reconhecido por ela
            if (await db.Pecas.AnyAsync(p => p.Id == id)) return Salvo(eventoId);
            // Dois toques em "Montar o salão", ou um em cada celular, montam um salão só.
            if (campos["inicio"] == "sim" && await db.Pecas.AnyAsync(p => p.Lugares > 0)) return Salvo(eventoId);
            if (await db.Pecas.CountAsync() + novas.Count > MaximoDePecas) return Erro(eventoId, "muitos");
            var ordem = await db.Pecas.MaxAsync(p => (int?)p.Ordem) ?? 0;
            foreach (var n in novas)
            {
                if (n?.Tipo is null || !Enum.GetNames<TipoDePeca>().Contains(n.Tipo)) return Erro(eventoId, "texto");
                var p = new Peca { Id = id, Tipo = Enum.Parse<TipoDePeca>(n.Tipo), Nome = (n.Nome ?? "").Replace("\0", "").Trim(), Lugares = n.Lugares, X = n.X, Y = n.Y, Giro = n.Giro, Ordem = ++ordem };
                if (Conferir(p) is { } erro) return Erro(eventoId, erro);
                if (Pix.EstaNoTexto(p.Nome)) return Erro(eventoId, "nomecomchave");   // o convidado lê o nome da mesa
                db.Add(p);
                id = Guid.CreateVersion7();
            }
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/salao/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var p = await db.Pecas.FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            var nome = p.Nome;
            if (campos.ContainsKey("nome")) p.Nome = Formulario.Limpo(campos, "nome");
            (p.Lugares, p.X, p.Y, p.Giro) = (Numero(campos, "lugares", p.Lugares), Numero(campos, "x", p.X), Numero(campos, "y", p.Y), Numero(campos, "giro", p.Giro));
            if (Conferir(p) is { } erro) return Erro(eventoId, erro);
            if (p.Nome != nome && Pix.EstaNoTexto(p.Nome)) return Erro(eventoId, "nomecomchave");
            // Mesa menor: quem estava nas últimas cadeiras passa para uma livre da mesma mesa. Só levanta quem não couber.
            var sentados = await db.Convidados.Where(x => x.MesaId == id).OrderBy(x => x.Cadeira).ToListAsync();
            var livres = new Queue<int>(Enumerable.Range(0, p.Lugares).Where(c => sentados.All(x => x.Cadeira != c)));
            foreach (var x in sentados.Where(x => x.Cadeira >= p.Lugares)) if (livres.TryDequeue(out var vaga)) x.Sentar(id, vaga);
            await db.SaveChangesAsync();
            await LevantarDaMesa(db, id, p.Lugares);
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/salao/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var p = await db.Pecas.FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            await LevantarDaMesa(db, id, 0);
            db.Remove(p);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/salao/regras", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            var e = acesso.Evento!;
            if (new[] { "escolher", "nomes" }.Any(c => campos.ContainsKey(c) && campos[c] != "sim" && campos[c] != "nao")) return Erro(eventoId, "texto");
            if ((campos["escolher"] == "sim" || campos["nomes"] == "sim") && !planos.TemLugares(e)) return Erro(eventoId, "plano");
            if (campos.ContainsKey("escolher")) e.EscolherLugar = campos["escolher"] == "sim";
            if (campos.ContainsKey("nomes")) e.MostrarNomes = campos["nomes"] == "sim";
            await db.SaveChangesAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/lugares", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            if (LerLugares(campos) is not { } pedidos) return Erro(eventoId, "texto");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var pessoas = await db.Convidados.Where(p => pedidos.Keys.Contains(p.Id)).ToListAsync();
            if (pessoas.Count < pedidos.Count) return Results.NotFound();
            if (Desatualizado(campos, pessoas, pedidos) || !await Sentar(db, pessoas, pedidos)) return Erro(eventoId, "lugar");
            await t.CommitAsync();
            return Salvo(eventoId);
        });
    }
}
