using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;
using static Plataforma.Web.Rotas.RotasDeEvento;

namespace Plataforma.Web.Rotas;

/// <summary>
/// Um link só de leitura para o buffet: mesa, nome e o que cada pessoa não come. Mais nada sai daqui.
/// O que alguém não come pode revelar saúde ou religião: o link só existe quando o casal quer, some quando ele desliga e acaba sozinho depois da festa.
/// </summary>
public static class RotasDoBuffet
{
    public const int DiasDepoisDaFesta = 7;

    /// <summary>Sem data não há como saber quando acabar: o link espera fechado até ela voltar.</summary>
    private static bool Passou(Evento e, DateOnly hoje) => e.Data is not { } d || hoje > d.AddDays(DiasDepoisDaFesta);
    internal static bool Aberto(Evento e, Planos planos, DateOnly hoje) => e.CodigoDoBuffet is not null && planos.TemBuffet(e) && !Passou(e, hoje);

    public static void MapBuffet(this WebApplication app)
    {
        app.MapPost("/e/{eventoId:guid}/buffet", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos, Relogio relogio) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var e = acesso.Evento!;
            if (campos["link"] == "nao") e.CodigoDoBuffet = null;   // desligar vale em qualquer plano
            else if (campos["link"] != "sim" && campos["link"] != "novo") return Voltar($"/e/{eventoId}", "erro", "texto");
            else if (!planos.TemBuffet(e)) return Voltar($"/e/{eventoId}", "erro", "plano");
            else if (e.Data is null) return Voltar($"/e/{eventoId}", "erro", "buffetsemdata");
            else if (Passou(e, relogio.Hoje)) return Voltar($"/e/{eventoId}", "erro", "buffetfim");
            // Dois toques em "Criar", ou um em cada celular, ficam com o mesmo link: o primeiro pode já ter sido mandado.
            else if (campos["link"] == "novo" || e.CodigoDoBuffet is null) e.CodigoDoBuffet = NovoSegredo();
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}", "aviso", "salvo");
        }).RequireAuthorization().AddEndpointFilter<SomenteMembros>();

        app.MapGet("/api/buffet/{codigo}", async (string codigo, HttpContext http, AppDb db, Planos planos, Relogio relogio) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            if (await db.Eventos.AsNoTracking().FirstOrDefaultAsync(x => x.CodigoDoBuffet == codigo) is not { } e || !Aberto(e, planos, relogio.Hoje)) return Results.NotFound();
            db.AbrirEvento(e.Id);
            var pecas = (await RotasDoSalao.Pecas(db)).Where(p => p.Lugares > 0).ToList();
            var pessoas = await db.Convites.AsNoTracking().OrderBy(c => c.Ordem).ThenBy(c => c.Id)
                .SelectMany(c => c.Convidados.Where(p => p.Resposta != Resposta.NaoVai).OrderBy(p => p.Ordem).ThenBy(p => p.Id)).ToListAsync();
            static object Uma(Convidado p) => new { p.Nome, p.Restricao, Confirmada = p.Resposta == Resposta.Vai };
            return Results.Json(new
            {
                relogio.Hoje, e.Nome, e.Data, Hora = e.Hora?.ToString("HH:mm"), e.Local,
                Mesas = pecas.Select(m => new { m.Nome, Pessoas = pessoas.Where(p => p.MesaId == m.Id).OrderBy(p => p.Cadeira).Select(Uma) }),
                SemMesa = pessoas.Where(p => p.MesaId is null).Select(Uma),
            });
        }).RequireRateLimiting("convidado");
    }
}
