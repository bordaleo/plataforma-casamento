using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>
/// Os planos e a compra deles, em ensaio: nenhum serviço de pagamento é chamado e nenhum dinheiro anda.
/// Tudo o que compra só responde com `Planos.Teste`, que nunca vale fora do computador de quem desenvolve.
/// O pagamento de verdade entra no lugar do `/ensaio`, usando a mesma `Aprovar`.
/// </summary>
public static class RotasDosPlanos
{
    /// <summary>Depois disso, a compra que ninguém pagou não vale mais: o preço pode ter mudado.</summary>
    public static readonly TimeSpan Validade = TimeSpan.FromHours(24);

    public static object Resumo(Planos p) => new { p.Ligados, p.Teste, p.Precos };

    /// <summary>A compra que espera pagamento e a última paga, se ainda dá para desistir dela. As duas podem existir juntas: uma subida aberta não esconde o direito de desistir.</summary>
    public static async Task<object?> Compra(AppDb db, Planos planos, DateOnly hoje, DateTime agora)
    {
        if (!planos.Ligados || !planos.Teste) return null;
        static object? Ver(Compra? c) => c is null ? null : new { c.Id, De = c.De.ToString(), Para = c.Para.ToString(), Valor = Painel.Centavos(c.Valor), c.DesisteAte };
        return new { Esperando = Ver(await Aberta(db, agora)), Paga = Ver(await UltimaPaga(db) is { } x && x.DesisteAte >= hoje ? x : null) };
    }

    private static Task<Compra?> Aberta(AppDb db, DateTime agora) => db.Compras.FirstOrDefaultAsync(c => c.Situacao == SituacaoDaCompra.Esperando && c.CriadaEm > agora - Validade);
    private static Task<Compra?> UltimaPaga(AppDb db) => db.Compras.Where(c => c.Situacao == SituacaoDaCompra.Paga).OrderByDescending(c => c.PagaEm).FirstOrDefaultAsync();

    /// <summary>Se o plano mudou depois que o preço foi mostrado, a diferença cobrada não seria mais a certa.</summary>
    private static bool DaParaPagar(Compra c, Evento e, DateTime agora) => c.Situacao == SituacaoDaCompra.Esperando && c.CriadaEm > agora - Validade && c.De == e.Plano;

    /// <summary>O pagamento chegou. O mesmo aviso repetido não faz nada de novo. Falso se esta compra não pode mais ser paga.</summary>
    private static bool Aprovar(Compra c, Evento e, DateOnly hoje, DateTime agora)
    {
        if (c.Situacao == SituacaoDaCompra.Paga) return true;
        if (!DaParaPagar(c, e, agora)) return false;
        (c.Situacao, c.PagaEm, c.DesisteAte, e.Plano) = (SituacaoDaCompra.Paga, agora, hoje.AddDays(7), c.Para);
        return true;
    }

    public static void MapPlanos(this WebApplication app)
    {
        app.MapGet("/api/planos", (Planos p, HttpContext http) =>
        {
            http.Response.Headers.CacheControl = "public, max-age=300";
            return Results.Json(new { p.Ligados, p.Precos });
        });

        var g = app.MapGroup("/e/{eventoId:guid}/plano").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        // Com a venda fechada não há compra de ninguém: as rotas de uma compra respondem como se não existissem.
        g.AddEndpointFilter(async (c, proximo) => c.HttpContext.RequestServices.GetRequiredService<Planos>() is { Ligados: true, Teste: true } ? await proximo(c)
            : c.HttpContext.GetRouteValue("id") is null ? Erro((Guid)c.Arguments[0]!, "semcompra") : Results.NotFound());

        // Troca direta, sem passar pela compra: serve aos testes e a quem desenvolve.
        g.MapPost("", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var f = new Formulario(campos);
            var plano = f.Opcao<Plano>("plano");
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            acesso.Evento!.Plano = plano;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/comprar", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos, TimeProvider tempo) =>
        {
            var f = new Formulario(campos);
            var para = f.Opcao<Plano>("plano");
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var (e, agora) = (acesso.Evento!, tempo.GetUtcNow().UtcDateTime);
            if (planos.QuantoPaga(e.Plano, para) is not { } valor) return Erro(eventoId, "compramudou");
            // A pessoa só compra pelo preço que leu.
            if (campos["valor"].ToString() != valor.ToString()) return Erro(eventoId, "precodoplano");
            if (await Aberta(db, agora) is { } ja && ja.De == e.Plano && ja.Para == para && ja.Valor == valor / 100m) return Salvo(eventoId);   // o mesmo toque, repetido
            await db.Compras.Where(c => c.Situacao == SituacaoDaCompra.Esperando).ExecuteUpdateAsync(s => s.SetProperty(c => c.Situacao, SituacaoDaCompra.Cancelada));
            db.ChangeTracker.Clear();
            db.Add(new Compra { De = e.Plano, Para = para, Valor = valor / 100m, CriadaEm = agora });
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Faz de conta que o serviço de pagamento respondeu.
        g.MapPost("/compras/{id:guid}/ensaio", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db, TimeProvider tempo, Relogio relogio, Correio correio, IOptions<Marca> marca) =>
        {
            if (campos["resposta"].ToString() is not ("pago" or "recusado") || campos["resposta"] is var resposta && resposta.Count != 1) return Erro(eventoId, "texto");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var e = acesso.Evento!;
            if (await db.Compras.FirstOrDefaultAsync(c => c.Id == id) is not { } c) return Results.NotFound();
            // Recusado não encerra a compra: dá para tentar outro cartão.
            if (resposta == "recusado") return Erro(eventoId, DaParaPagar(c, e, tempo.GetUtcNow().UtcDateTime) ? "pagamentorecusado" : "compramudou");
            var jaEra = c.Situacao == SituacaoDaCompra.Paga;
            if (!Aprovar(c, e, relogio.Hoje, tempo.GetUtcNow().UtcDateTime)) return Erro(eventoId, "compramudou");
            await db.SaveChangesAsync();
            await t.CommitAsync();
            if (!jaEra) correio.MandarATodos(e.Membros.Select(m => m.Usuario!.Email), "Ensaio de compra: o plano mudou", $"Oi.\n\nO plano de {e.Nome} agora é {Nome(c.Para)}. Foi um ensaio: nenhum dinheiro foi cobrado.\n\nDá para desistir até {c.DesisteAte:dd/MM/yyyy}, em Planos, no {marca.Value.Nome}.");
            return Salvo(eventoId);
        });

        g.MapPost("/compras/{id:guid}/cancelar", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Compras.FirstOrDefaultAsync(c => c.Id == id) is not { } c) return Results.NotFound();
            if (c.Situacao == SituacaoDaCompra.Cancelada) return Salvo(eventoId);
            if (c.Situacao != SituacaoDaCompra.Esperando) return Erro(eventoId, "compramudou");   // já foi paga: o caminho agora é desistir
            c.Situacao = SituacaoDaCompra.Cancelada;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Quem subiu de plano desiste primeiro da subida: a compra de antes só volta a ser a última depois disso.
        g.MapPost("/compras/{id:guid}/desistir", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db, TimeProvider tempo, Relogio relogio, Correio correio) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var e = acesso.Evento!;
            if (await db.Compras.FirstOrDefaultAsync(c => c.Id == id) is not { } c) return Results.NotFound();
            if (c.Situacao == SituacaoDaCompra.Devolvida) return e.Plano == c.De ? Salvo(eventoId) : Erro(eventoId, "compramudou");   // depois dela pode ter vindo outra compra
            if ((await UltimaPaga(db))?.Id != c.Id || c.Para != e.Plano) return Erro(eventoId, "compramudou");
            if (c.DesisteAte < relogio.Hoje) return Erro(eventoId, "passoudoprazo");
            (c.Situacao, c.DevolvidaEm, e.Plano) = (SituacaoDaCompra.Devolvida, tempo.GetUtcNow().UtcDateTime, c.De);
            // Uma subida que esperava pagamento foi calculada sobre o plano que acabou de sair.
            await db.Compras.Where(x => x.Situacao == SituacaoDaCompra.Esperando).ExecuteUpdateAsync(s => s.SetProperty(x => x.Situacao, SituacaoDaCompra.Cancelada));
            await db.SaveChangesAsync();
            await t.CommitAsync();
            correio.MandarATodos(e.Membros.Select(m => m.Usuario!.Email), "Ensaio de devolução: o plano voltou", $"Oi.\n\nVocês desistiram da compra, e o plano de {e.Nome} voltou a ser {Nome(c.De)}. Foi um ensaio: nenhum dinheiro tinha sido cobrado.\n\nNada do que vocês guardaram foi apagado.");
            return Salvo(eventoId);
        });
    }

    private static string Nome(Plano p) => p switch { Plano.Gratis => "Grátis", Plano.Cerimonia => "Cerimônia", _ => "Festa Completa" };
    private static IResult Erro(Guid evento, string codigo) => Voltar($"/e/{evento}", "erro", codigo);
    private static IResult Salvo(Guid evento) => Voltar($"/e/{evento}", "aviso", "salvo");
}
