using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDaFesta;
using static Plataforma.Web.Rotas.RotasDeConta;
using static Plataforma.Web.Rotas.RotasDeEvento;

namespace Plataforma.Web.Rotas;

/// <summary>As fotos do convite, além da capa. Foto é o que mais pesa no custo: a quantidade tem limite, e o tamanho também.</summary>
public static class RotasDoAlbum
{
    public const int Maximo = 12;

    internal record NaTela(Guid Id, string Foto, int Proporcao);

    internal static async Task<NaTela[]> Fotos(AppDb db, Func<FotoDoAlbum, string> endereco) =>
        [.. (await db.Album.AsNoTracking().OrderBy(f => f.Ordem).ThenBy(f => f.Id).ToListAsync()).Select(f => new NaTela(f.Id, endereco(f), f.Proporcao))];

    /// <summary>A foto guardada neste computador tem outro caminho para quem não é do casal.</summary>
    internal static string ParaOConvidado(FotoDoAlbum f, Evento e) => f.Endereco.StartsWith("/e/") ? $"/c/{e.Endereco}/album/{f.Id}/foto{f.Endereco[f.Endereco.IndexOf('?')..]}" : f.Endereco;

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<(Guid Evento, Guid Foto), bool> Mexendo = new();

    /// <summary>Uma mudança por vez para cada foto, contando a faxina. `Feito` é falso se alguém já está mexendo nela.</summary>
    internal static async Task<(bool Feito, T? Valor)> UmaPorVez<T>(Guid eventoId, Guid? id, Func<Task<T>> f)
    {
        var chave = (eventoId, id ?? Guid.Empty);
        if (!Mexendo.TryAdd(chave, true)) return (false, default);
        try { return (true, await f()); }
        finally { Mexendo.TryRemove(chave, out _); }
    }

    public static void MapAlbum(this WebApplication app)
    {
        var g = app.MapGroup("/e/{eventoId:guid}/album").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        static IResult Salvo(Guid eventoId) => Voltar($"/e/{eventoId}", "aviso", "salvo");
        static IResult Erro(Guid eventoId, string erro) => Voltar($"/e/{eventoId}", "erro", erro);

        g.MapPost("", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos, IFotos fotos, FaxinaDeFotos faxina, TimeProvider tempo, ILogger<IFotos> registro, CancellationToken ct) =>
        {
            if (!planos.TemAlbum(acesso.Evento!)) return Erro(eventoId, "plano");
            var arquivo = campos.Files["foto"];
            if (arquivo is null or { Length: 0 or > Imagem.Maximo }) return Erro(eventoId, "foto");
            using var memoria = new MemoryStream();
            await arquivo.CopyToAsync(memoria, ct);
            var (bytes, id) = (memoria.ToArray(), IdDoEnvio(campos));
            if (Imagem.Tipo(bytes) is null) return Erro(eventoId, "foto");
            if (await db.Album.AnyAsync(f => f.Id == id, ct)) return Salvo(eventoId);   // o mesmo envio, repetido
            if (await db.Album.CountAsync(ct) >= Maximo) return Erro(eventoId, "muitasfotos");
            // Uma mudança por vez para cada foto: se este falhar e limpar o arquivo, não leva embora o que a repetição acabou de gravar.
            if (!Mexendo.TryAdd((eventoId, id), true)) return Erro(eventoId, "fotofora");
            try
            {
                if (await db.Album.AnyAsync(f => f.Id == id, ct)) return Salvo(eventoId);
                // A foto sobe antes de travar o casamento: o serviço de fora pode demorar, e os outros pedidos não esperam por ele.
                // Daqui em diante não depende mais do navegador: se a pessoa fechar a página, a foto termina de entrar e aparece no painel.
                if (await fotos.Tentar(eventoId, bytes, id, registro, CancellationToken.None, IFotos.Album) is not { } endereco)
                {
                    // Sem resposta, a foto pode ter chegado lá mesmo assim.
                    await Limpar();
                    return Erro(eventoId, "fotofora");
                }
                var sobra = "sumiu";
                await using (var t = await db.Database.BeginTransactionAsync(CancellationToken.None))
                    if (await acesso.EsperarAVez())
                    {
                        if (await db.Album.AnyAsync(f => f.Id == id)) return Salvo(eventoId);
                        sobra = !planos.TemAlbum(acesso.Evento!) ? "plano" : await db.Album.CountAsync() >= Maximo ? "muitasfotos" : "";
                        if (sobra == "")
                        {
                            db.Add(new FotoDoAlbum { Id = id, Endereco = endereco, Proporcao = int.TryParse(campos["proporcao"], out var p) ? Math.Clamp(p, 100, 10_000) : 1000, Ordem = (await db.Album.MaxAsync(f => (int?)f.Ordem) ?? 0) + 1 });
                            try { await db.SaveChangesAsync(CancellationToken.None); await t.CommitAsync(CancellationToken.None); return Salvo(eventoId); }
                            catch (DbUpdateException) { sobra = "fotofora"; }
                        }
                    }
                // Não entrou no convite: o arquivo que já subiu não pode ficar ocupando espaço.
                await Limpar();
                return sobra == "sumiu" ? Results.NotFound() : Erro(eventoId, sobra);
            }
            finally { Mexendo.TryRemove((eventoId, id), out _); }

            async Task Limpar()
            {
                if (await fotos.TentarApagar(eventoId, id, IFotos.Album, registro)) return;
                db.ChangeTracker.Clear();   // uma gravação que falhou não vai junto
                db.Add(new FotoPorApagar { EventoId = eventoId, FotoId = id, Grupo = IFotos.Album, Desde = tempo.GetUtcNow().UtcDateTime });
                await db.SaveChangesAsync(CancellationToken.None);
                faxina.Avisar();
            }
        }).WithMetadata(new RequestSizeLimitAttribute(Imagem.Maximo + 1024 * 1024));

        g.MapPost("/{id:guid}/mover", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var l = await db.Album.OrderBy(x => x.Ordem).ThenBy(x => x.Id).ToListAsync();
            if (l.Find(x => x.Id == id) is not { } f) return Results.NotFound();
            if (!int.TryParse(campos["para"], out var lugar)) return Erro(eventoId, "quantidade");
            l.Remove(f);
            l.Insert(Math.Clamp(lugar, 1, l.Count + 1) - 1, f);
            for (var n = 0; n < l.Count; n++) l[n].Ordem = n + 1;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Tirar vale em qualquer plano: a foto é do casal.
        g.MapPost("/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AppDb db, IFotos fotos, FaxinaDeFotos faxina, TimeProvider tempo, ILogger<IFotos> registro) =>
            // A mesma trava do envio: enquanto o arquivo é apagado, um envio repetido não grava outro no lugar.
            (await UmaPorVez(eventoId, id, async () =>
            {
                var falta = new FotoPorApagar { EventoId = eventoId, FotoId = id, Grupo = IFotos.Album, Desde = tempo.GetUtcNow().UtcDateTime };
                await using (var t = await db.Database.BeginTransactionAsync())
                {
                    if (await db.Album.Where(f => f.Id == id).ExecuteDeleteAsync() == 0) return Results.NotFound();
                    db.Add(falta);
                    await db.SaveChangesAsync();
                    await t.CommitAsync();
                }
                if (await fotos.TentarApagar(eventoId, id, IFotos.Album, registro)) { falta.Saiu = true; await db.SaveChangesAsync(); }   // some já; a faxina confere depois
                faxina.Avisar();
                return Salvo(eventoId);
            })).Valor ?? Erro(eventoId, "fotoocupada"));

        static async Task<IResult> Entregar(Guid id, HttpContext http, AppDb db, IFotos fotos, CancellationToken ct)
        {
            // A busca passa pelo filtro do evento: a foto de outro casal não existe aqui.
            if (await db.Album.Where(f => f.Id == id).Select(f => (Guid?)f.EventoId).FirstOrDefaultAsync(ct) is not { } dono || fotos is not FotosEmPasta pasta
                || await pasta.Ler(dono, id, ct, IFotos.Album) is not { } bytes || Imagem.Tipo(bytes) is not { } tipo) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=3600";
            return Results.Bytes(bytes, tipo);
        }
        g.MapGet("/{id:guid}/foto", (Guid eventoId, Guid id, HttpContext http, AppDb db, IFotos fotos, CancellationToken ct) => Entregar(id, http, db, fotos, ct));
        app.MapGet("/c/{endereco}/album/{id:guid}/foto", async (string endereco, Guid id, HttpContext http, AppDb db, Planos planos, IFotos fotos, CancellationToken ct) =>
            await RotasDoConvidado.Abrir(db, http, endereco) is { } e && planos.TemAlbum(e) ? await Entregar(id, http, db, fotos, ct) : Results.NotFound());
    }
}
