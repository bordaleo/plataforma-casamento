using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>Os planos. Ainda não há cobrança: a única troca possível é a de teste, no computador de quem desenvolve.</summary>
public static class RotasDosPlanos
{
    public static object Resumo(Planos p) => new { p.Ligados, p.Teste, p.Precos };

    public static void MapPlanos(this WebApplication app)
    {
        app.MapGet("/api/planos", (Planos p, HttpContext http) =>
        {
            http.Response.Headers.CacheControl = "public, max-age=300";
            return Results.Json(new { p.Ligados, p.Precos });
        });

        app.MapPost("/e/{eventoId:guid}/plano", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            if (!planos.Ligados || !planos.Teste) return Voltar($"/e/{eventoId}", "erro", "semcompra");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var f = new Formulario(campos);
            var plano = f.Opcao<Plano>("plano");
            if (!f.Ok) return Voltar($"/e/{eventoId}", "erro", f.Erro!);
            acesso.Evento!.Plano = plano;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}", "aviso", "salvo");
        }).RequireAuthorization().AddEndpointFilter<SomenteMembros>();
    }
}
