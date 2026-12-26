using Microsoft.AspNetCore.Antiforgery;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Web.Rotas;

/// <summary>Entrega o site e o painel (compilados em web/dist) e os dados em JSON que o painel usa.</summary>
public static class Painel
{
    /// <summary>
    /// Precisa vir antes de UseRouting. Páginas novas saem de web/dist. Um POST em /api/x usa a mesma rota de formulário x,
    /// com as mesmas validações, e recebe {"para": "..."} no lugar do redirecionamento.
    /// </summary>
    public static void UsarSiteNovo(this WebApplication app)
    {
        var pasta = Path.GetFullPath(app.Configuration["Site:Pasta"] ?? "../../web/dist", app.Environment.ContentRootPath);
        if (Directory.Exists(pasta))
        {
            var arquivos = new PhysicalFileProvider(pasta);
            app.Use((http, proximo) =>
            {
                var p = http.Request.Path.Value!;
                if (!HttpMethods.IsGet(http.Request.Method) && !HttpMethods.IsHead(http.Request.Method)) return proximo();
                var pagina = p == "/" ? "/index.html" : p + ".html";
                if (!Path.HasExtension(p) && arquivos.GetFileInfo(pagina).Exists)
                {
                    http.Request.Path = pagina;
                    // A página já traz a própria política de scripts, com as assinaturas geradas na compilação.
                    http.Response.Headers.ContentSecurityPolicy = "frame-ancestors 'none'";
                }
                return proximo();
            });
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = arquivos,
                OnPrepareResponse = c => c.Context.Response.Headers.CacheControl =
                    c.Context.Request.Path.StartsWithSegments("/_astro") ? "public, max-age=31536000, immutable" : "no-cache",
            });
        }
        app.Use(async (http, proximo) =>
        {
            if (!HttpMethods.IsPost(http.Request.Method) || !http.Request.Path.StartsWithSegments("/api", out var rota)) { await proximo(); return; }
            http.Request.Path = rota;
            http.Items["api"] = true;
            http.Response.OnStarting(() =>
            {
                if (http.Response.StatusCode == 302)
                {
                    http.Response.StatusCode = 204;
                    http.Response.Headers["X-Para"] = http.Response.Headers.Location;
                    http.Response.Headers.Remove("Location");
                }
                return Task.CompletedTask;
            });
            await proximo();
        });
    }

    private static long Centavos(decimal v) => decimal.ToInt64(v * 100);

    public static void MapPainel(this WebApplication app)
    {
        app.MapGet("/api/eu", async (HttpContext http, IAntiforgery anti, AppDb db) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            var id = http.User.Id();
            var token = anti.GetAndStoreTokens(http).RequestToken;
            if (id is null) return Results.Json(new { token });
            var nome = await db.Users.Where(u => u.Id == id).Select(u => u.Nome).FirstOrDefaultAsync();
            var eventos = await db.Eventos.Where(e => e.Membros.Any(m => m.UsuarioId == id)).OrderBy(e => e.Data ?? DateOnly.MaxValue)
                .Select(e => new { e.Id, e.Nome, e.Data }).ToListAsync();
            return Results.Json(new { token, nome, eventos });
        });

        app.MapGet("/api/e/{eventoId:guid}", async (HttpContext http, AcessoAoEvento acesso, AppDb db, Relogio relogio) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            var e = acesso.Evento!;
            var aportes = await db.Aportes.AsNoTracking().OrderByDescending(a => a.Data).ThenByDescending(a => a.Id).ToListAsync();
            var itens = await db.Itens.AsNoTracking().Include(i => i.Parcelas).OrderBy(i => i.Ordem).ThenBy(i => i.Id).ToListAsync();
            return Results.Json(new
            {
                relogio.Hoje,
                Evento = new { e.Id, e.Nome, e.Data, Meta = Centavos(e.Meta), e.Foto, Convite = e.CodigoConvite, Pessoas = e.Membros.Select(m => m.Usuario!.Nome) },
                Aportes = aportes.Select(a => new { a.Id, a.Quem, Valor = Centavos(a.Valor), a.Data, a.Nota }),
                Itens = itens.Select(i => new
                {
                    i.Id, Nome = i.Descricao, i.Categoria, i.Fornecedor, i.Contato, Previsto = Centavos(i.Previsto),
                    Contratado = i.Contratado is { } c ? Centavos(c) : (long?)null, i.Unidades, Minimo = i.MinimoDeUnidades, i.Nomes,
                    Parcelas = i.Parcelas.OrderBy(p => p.Numero).Select(p => new { p.Id, p.Numero, Valor = Centavos(p.Valor), p.Vencimento, p.PagoEm }),
                }),
            });
        }).RequireAuthorization().AddEndpointFilter<SomenteMembros>();
    }
}
