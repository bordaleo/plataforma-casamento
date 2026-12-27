using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Primitives;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDaFesta;
using static Plataforma.Web.Rotas.RotasDeConta;
using static Plataforma.Web.Rotas.RotasDeEvento;

namespace Plataforma.Web.Rotas;

/// <summary>A lista de presentes do casal, as fotos dela e a chave Pix que os recebe.</summary>
public static partial class RotasDosPresentes
{
    private const int Maximo = 200;
    /// <summary>Sem limite para quem dá; o número só existe para a conta de partes continuar a mesma.</summary>
    private const int PessoasNoLivre = 500;
    internal const decimal MaximoNoLivre = 50_000;

    [GeneratedRegex("^/presentes/[a-z0-9-]{1,40}\\.webp$")]
    private static partial Regex DoCatalogo();

    internal static object? Loja(Presente p) => p.LojaDe is { } de ? new { De = Painel.Centavos(de), Ate = Painel.Centavos(p.LojaAte!.Value), VistoEm = p.LojaVistoEm } : null;

    private static void Ler(Formulario f, IFormCollection campos, Presente p, DateOnly hoje)
    {
        (p.Nome, p.Descricao, p.Valor, p.Partes) = (f.Texto("nome", 120), f.TextoOpcional("descricao", 200), f.Valor("valor"), f.Inteiro("partes", 1, 500, "quantidade"));
        p.ValorLivre = campos["livre"] == "sim";
        if (p.ValorLivre) p.Partes = PessoasNoLivre;
        if (p.ValorLivre && p.Valor > MaximoNoLivre) f.Falhou("minimolivre");
        if (campos.ContainsKey("link")) p.Link = LojaPorLink.Link(campos["link"])?.AbsoluteUri is { Length: <= 1000 } link ? link : null;
        (p.LojaDe, p.LojaAte, var visto) = (f.ValorOpcional("lojaDe"), f.ValorOpcional("lojaAte"), f.DataOpcional("lojaVistoEm"));
        if (p.ValorLivre) (p.LojaDe, p.LojaAte) = (null, null);
        p.LojaDe ??= p.LojaAte;
        p.LojaAte ??= p.LojaDe;
        if (p.LojaAte < p.LojaDe) (p.LojaDe, p.LojaAte) = (p.LojaAte, p.LojaDe);
        p.LojaVistoEm = p.LojaDe is null ? null : visto < hoje ? visto : hoje;
        // Sem o campo, a foto fica como está. A que o casal mandou entra por outra rota.
        if (campos.ContainsKey("foto") && campos["foto"] != p.Foto) p.Foto = DoCatalogo().IsMatch(campos["foto"].ToString()) ? campos["foto"].ToString() : null;
    }

    public static void MapPresentes(this WebApplication app)
    {
        var g = app.MapGroup("/e/{eventoId:guid}").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        static IResult Salvo(Guid eventoId) => Voltar($"/e/{eventoId}", "aviso", "salvo");
        static IResult Erro(Guid eventoId, string erro) => Voltar($"/e/{eventoId}", "erro", erro);

        // Um presente ou a lista sugerida inteira. Cada um leva o próprio id: repetir o envio não duplica nada.
        async Task<IResult> Por(Guid eventoId, List<IFormCollection> novos, AppDb db, Relogio relogio)
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await TravarEvento(db, eventoId);
            var (ordem, quantos) = (await db.Presentes.MaxAsync(x => (int?)x.Ordem) ?? 0, await db.Presentes.CountAsync());
            foreach (var campos in novos)
            {
                var (f, id) = (new Formulario(campos), IdDoEnvio(campos));
                var p = await db.Presentes.Include(x => x.Promessas).FirstOrDefaultAsync(x => x.Id == id);
                if (p is null)
                {
                    if (++quantos > Maximo) return Erro(eventoId, "muitos");
                    db.Add(p = new Presente { Id = id, Nome = "", Ordem = ++ordem });
                }
                Ler(f, campos, p, relogio.Hoje);
                if (!f.Ok) return Erro(eventoId, f.Erro!);
                if (p.Partes < p.Promessas.Sum(x => x.Partes)) return Erro(eventoId, "partes");
            }
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Salvo(eventoId);
        }

        g.MapPost("/presentes", (Guid eventoId, IFormCollection campos, AppDb db, Relogio relogio) => Por(eventoId, [campos], db, relogio));

        // Lê a página que o casal colou. Nada é gravado aqui: volta para o formulário, e o casal confere antes de salvar.
        g.MapPost("/presentes/link", async (Guid eventoId, IFormCollection campos, LojaPorLink loja, CancellationToken ct) =>
        {
            if (LojaPorLink.Link(campos["link"]) is not { } link) return Erro(eventoId, "linkdaloja");
            if (await loja.Ler(link, ct) is not { } x) return Erro(eventoId, "lojafechada");
            return Results.Json(new { x.Nome, Preco = x.Preco is { } p ? Painel.Centavos(p) : (long?)null, Foto = x.Foto is null ? null : new { Tipo = Imagem.Tipo(x.Foto), Dados = Convert.ToBase64String(x.Foto) } });
        }).RequireRateLimiting("link");

        g.MapPost("/presentes/varios", (Guid eventoId, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            List<Dictionary<string, string>>? lista = null;
            try { lista = JsonSerializer.Deserialize<List<Dictionary<string, string>>>(campos["lista"].ToString()); }
            catch (JsonException) { }
            if (lista is not { Count: > 0 and <= Maximo } || lista.Any(x => x is null)) return Task.FromResult(Erro(eventoId, "texto"));
            return Por(eventoId, [.. lista.Select(x => new FormCollection(x.ToDictionary(y => y.Key, y => new StringValues(y.Value))))], db, relogio);
        });

        g.MapPost("/presentes/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await Travar(db, id);
            var p = await db.Presentes.Include(x => x.Promessas).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            var f = new Formulario(campos);
            Ler(f, campos, p, relogio.Hoje);
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            if (p.Partes < p.Promessas.Sum(x => x.Partes)) return Erro(eventoId, "partes");
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/presentes/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AppDb db) =>
        {
            var p = await db.Presentes.FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            if (await db.Promessas.AnyAsync(x => x.PresenteId == id)) return Erro(eventoId, "promessa");
            db.Remove(p);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Erro(eventoId, "promessa"); }
            return Salvo(eventoId);
        });

        g.MapPost("/presentes/{id:guid}/foto", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db, IFotos fotos, CancellationToken ct) =>
        {
            var p = await db.Presentes.FirstOrDefaultAsync(x => x.Id == id, ct);
            if (p is null) return Results.NotFound();
            var arquivo = campos.Files["foto"];
            if (arquivo is null or { Length: 0 or > Imagem.Maximo }) return Erro(eventoId, "foto");
            using var memoria = new MemoryStream();
            await arquivo.CopyToAsync(memoria, ct);
            var bytes = memoria.ToArray();
            if (Imagem.Tipo(bytes) is null) return Erro(eventoId, "foto");
            string foto;
            try { foto = await fotos.Guardar(eventoId, bytes, id, ct); }
            catch (HttpRequestException) { return Erro(eventoId, "foto"); }
            p.Foto = foto;
            await db.SaveChangesAsync(ct);
            return Salvo(eventoId);
        }).WithMetadata(new RequestSizeLimitAttribute(Imagem.Maximo + 1024 * 1024));

        static async Task<IResult> Entregar(Guid id, HttpContext http, AppDb db, IFotos fotos, CancellationToken ct)
        {
            // A busca passa pelo filtro do evento: a foto do presente de outro casal não existe aqui.
            if (await db.Presentes.Where(p => p.Id == id && p.Foto!.StartsWith("/e/")).Select(p => (Guid?)p.EventoId).FirstOrDefaultAsync(ct) is not { } dono || fotos is not FotosEmPasta pasta
                || await pasta.Ler(dono, id, ct) is not { } bytes || Imagem.Tipo(bytes) is not { } tipo) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=3600";
            return Results.Bytes(bytes, tipo);
        }
        g.MapGet("/presentes/{id:guid}/foto", (Guid eventoId, Guid id, HttpContext http, AppDb db, IFotos fotos, CancellationToken ct) => Entregar(id, http, db, fotos, ct));
        app.MapGet("/c/{endereco}/presentes/{id:guid}/foto", async (string endereco, Guid id, HttpContext http, AppDb db, IFotos fotos, CancellationToken ct) =>
            await RotasDoConvidado.Abrir(db, http, endereco) is null ? Results.NotFound() : await Entregar(id, http, db, fotos, ct));

        // Tudo o que pode desviar presente pede a senha de novo. Cancelar uma troca não pede: só devolve a chave que já valia.
        g.MapPost("/pix", async (Guid eventoId, IFormCollection campos, HttpContext http, AcessoAoEvento acesso, AppDb db, PixDoCasal pix, UserManager<Usuario> usuarios) =>
        {
            var (e, acao) = (acesso.Evento!, campos["acao"].ToString());
            var membro = e.Membros.First(m => m.UsuarioId == http.User.Id());
            var eu = membro.Usuario!;
            if (acao is not ("guardar" or "confirmar" or "tirar" or "cancelar")) return Erro(eventoId, "texto");
            if (acao != "cancelar")
            {
                if (await usuarios.IsLockedOutAsync(eu)) return Erro(eventoId, "senhatravada");
                if (!await usuarios.CheckPasswordAsync(eu, campos["senha"].ToString())) { await usuarios.AccessFailedAsync(eu); return Erro(eventoId, "senha"); }
                await usuarios.ResetAccessFailedCountAsync(eu);
            }
            var f = new Formulario(campos);
            await using var t = await db.Database.BeginTransactionAsync();
            await TravarEvento(db, eventoId);
            var (vale, espera) = await pix.Ler();
            // Confirmar ou cancelar vale para a troca que a pessoa está vendo, não para outra que chegou depois.
            if (acao is "confirmar" or "cancelar" && espera?.Conta.Id.ToString() != campos["conta"]) return Erro(eventoId, "trocamudou");
            string aviso;
            if (acao == "guardar")
            {
                var (tipo, nome) = (f.Opcao<TipoDeChave>("tipo"), f.Texto("nome", 80));
                if (!f.Ok) return Erro(eventoId, f.Erro!);
                if (Pix.Chave(tipo, campos["chave"].ToString()) is not { } chave) return Erro(eventoId, "chavepix");
                if (vale is not null && espera is null && vale.Chave == chave && vale.Nome == nome) return Salvo(eventoId);
                await pix.Guardar(tipo, chave, nome, eu.Id);
                aviso = (await pix.Ler()).Espera is null ? vale is null ? "A chave Pix dos presentes de vocês foi cadastrada e já vale." : "A chave Pix dos presentes de vocês foi trocada, e a nova já vale."
                    : "Alguém pediu para trocar a chave Pix dos presentes de vocês. A nova passa a valer em 24 horas, ou antes, se a outra pessoa do casal confirmar.";
            }
            else if (acao == "confirmar")
            {
                if (espera!.Conta.PostaPor == eu.Id) return Erro(eventoId, "outrapessoa");
                if (!pix.PodeConfirmar(membro)) return Erro(eventoId, "novato");
                await pix.Confirmar(espera.Conta);
                aviso = "A nova chave Pix dos presentes foi confirmada e já vale.";
            }
            else
            {
                await pix.Tirar(soAQueEspera: acao == "cancelar");
                aviso = acao == "tirar" ? "A chave Pix dos presentes foi tirada. Os convidados não veem mais o Pix." : "A troca da chave Pix dos presentes foi cancelada. Continua valendo a de antes.";
            }
            await t.CommitAsync();
            await pix.Avisar(e, aviso);
            return Salvo(eventoId);
        }).RequireRateLimiting("conta");
    }
}
