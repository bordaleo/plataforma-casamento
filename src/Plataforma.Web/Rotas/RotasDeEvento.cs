using System.Security.Cryptography;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

public static class RotasDeEvento
{
    public static string NovoSegredo() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(24));

    /// <summary>O formulário manda um id próprio: se a conexão cair e a pessoa tocar de novo, nada entra duas vezes.</summary>
    internal static Guid IdDoEnvio(IFormCollection campos) => Guid.TryParse(campos["id"], out var id) && id != Guid.Empty ? id : Guid.CreateVersion7();

    private static void LerUnidades(Formulario f, ItemOrcamento i)
    {
        i.Unidades = f.InteiroOpcional("unidades", 1, 5000);
        i.PorPessoa = f.ValorOpcional("porPessoa");
        i.MinimoDeUnidades = f.InteiroOpcional("minimo", 1, 5000) ?? 1;
        i.Nomes = [.. (f.TextoOpcional("nomes", 20_000) ?? "").Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Select(n => n.Length > 80 ? n[..(char.IsHighSurrogate(n[79]) ? 79 : 80)] : n).Take(5000)];   // quem passa do número de lugares fica na espera, e não some
    }

    public static void MapEvento(this WebApplication app)
    {
        app.MapPost("/eventos", async (IFormCollection campos, HttpContext http, AppDb db) =>
        {
            var f = new Formulario(campos);
            var evento = new Evento
            {
                Nome = f.Texto("nome", 120), Tipo = f.Opcao<TipoEvento>("tipo"),
                Data = f.DataOpcional("data"), Meta = f.Valor("meta", aceitaZero: true), CodigoConvite = NovoSegredo(),
            };
            if (!f.Ok) return Voltar("/eventos/novo", "erro", f.Erro!);
            evento.Membros.Add(new() { UsuarioId = http.User.Id()!, Papel = Papel.Casal });
            db.Eventos.Add(evento);
            await db.SaveChangesAsync();
            return Results.LocalRedirect($"/e/{evento.Id}");
        }).RequireAuthorization();

        app.MapPost("/convite/{codigo}", async (string codigo, IFormCollection _, HttpContext http, AppDb db) =>
        {
            var usuarioId = http.User.Id()!;
            await using var t = await db.Database.BeginTransactionAsync();
            // Gasta o código no próprio banco: dois cliques ao mesmo tempo não colocam duas pessoas.
            var evento = await db.Eventos.FirstOrDefaultAsync(e => e.CodigoConvite == codigo);
            if (evento is null) return Voltar("/eventos", "erro", "link");
            if (await db.Membros.AnyAsync(m => m.EventoId == evento.Id && m.UsuarioId == usuarioId))
                return Results.LocalRedirect($"/e/{evento.Id}");
            var gastou = await db.Eventos.Where(e => e.Id == evento.Id && e.CodigoConvite == codigo)
                .ExecuteUpdateAsync(s => s.SetProperty(e => e.CodigoConvite, (string?)null));
            if (gastou == 0) return Voltar("/eventos", "erro", "link");
            db.Membros.Add(new() { EventoId = evento.Id, UsuarioId = usuarioId, Papel = Papel.Casal });
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{evento.Id}", "aviso", "entrou");
        }).RequireAuthorization().RequireRateLimiting("conta");

        var g = app.MapGroup("/e/{eventoId:guid}").RequireAuthorization().AddEndpointFilter<SomenteMembros>();

        g.MapPost("/ajustes", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            var f = new Formulario(campos);
            var (nome, data, meta) = (f.Texto("nome", 120), f.DataOpcional("data"), f.Valor("meta", aceitaZero: true));
            if (!f.Ok) return Voltar($"/e/{eventoId}/ajustes", "erro", f.Erro!);
            if (acesso.Evento!.Publicado && data is null) return Voltar($"/e/{eventoId}/ajustes", "erro", "semdata");
            if (acesso.Evento.ConfirmarAte > data) acesso.Evento.ConfirmarAte = data;   // a festa foi adiantada: o prazo não pode passar dela
            (acesso.Evento!.Nome, acesso.Evento.Data, acesso.Evento.Meta) = (nome, data, meta);
            await db.SaveChangesAsync();
            return Voltar($"/e/{eventoId}/ajustes", "aviso", "salvo");
        });

        g.MapPost("/foto", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, IFotos fotos, CancellationToken ct) =>
        {
            var arquivo = campos.Files["foto"];
            if (arquivo is null or { Length: 0 or > Imagem.Maximo }) return Voltar($"/e/{eventoId}/ajustes", "erro", "foto");
            using var memoria = new MemoryStream();
            await arquivo.CopyToAsync(memoria, ct);
            var bytes = memoria.ToArray();
            if (Imagem.Tipo(bytes) is null) return Voltar($"/e/{eventoId}/ajustes", "erro", "foto");
            try { acesso.Evento!.Foto = await fotos.Guardar(eventoId, bytes, ct); }
            catch (HttpRequestException) { return Voltar($"/e/{eventoId}/ajustes", "erro", "foto"); }
            await db.SaveChangesAsync(ct);
            return Voltar($"/e/{eventoId}/ajustes", "aviso", "salvo");
        }).WithMetadata(new RequestSizeLimitAttribute(Imagem.Maximo + 1024 * 1024));

        g.MapGet("/foto", async (Guid eventoId, HttpContext http, IFotos fotos, CancellationToken ct) =>
        {
            if (fotos is not FotosEmPasta pasta || await pasta.Ler(eventoId, ct) is not { } bytes || Imagem.Tipo(bytes) is not { } tipo) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=3600";
            return Results.Bytes(bytes, tipo);
        });

        g.MapPost("/convite/novo", async (Guid eventoId, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            acesso.Evento!.CodigoConvite = NovoSegredo();
            await db.SaveChangesAsync();
            return Voltar($"/e/{eventoId}/ajustes", "aviso", "salvo");
        });

        g.MapPost("/aportes", async (Guid eventoId, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            var f = new Formulario(campos);
            var a = new Aporte { Id = IdDoEnvio(campos), Quem = f.Texto("quem", 80), Valor = f.Valor("valor"), Data = f.Data("data"), Nota = f.TextoOpcional("nota", 200) };
            if (!f.Ok) return Voltar($"/e/{eventoId}/aportes", "erro", f.Erro!);
            if (a.Data > relogio.Hoje) return Voltar($"/e/{eventoId}/aportes", "erro", "futuro"); // promessa não é dinheiro guardado
            if (!await db.Aportes.AnyAsync(x => x.Id == a.Id))
            {
                db.Add(a);
                try { await db.SaveChangesAsync(); }
                catch (DbUpdateException) { return Results.Conflict(); }
            }
            return Results.LocalRedirect($"/e/{eventoId}?novo={a.Id}");
        });

        g.MapPost("/aportes/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AppDb db) =>
        {
            var a = await db.Aportes.FirstOrDefaultAsync(x => x.Id == id);
            if (a is null) return Results.NotFound();
            // Se o dinheiro veio de um presente, a promessa volta a ficar em aberto.
            if (await db.Promessas.FirstOrDefaultAsync(p => p.AporteId == id) is { } promessa) (promessa.AporteId, promessa.RecebidaEm) = (null, null);
            db.Remove(a);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict(); }
            return Voltar($"/e/{eventoId}/aportes", "aviso", "excluido");
        });

        g.MapPost("/orcamento", async (Guid eventoId, IFormCollection campos, AppDb db) =>
        {
            var f = new Formulario(campos);
            var i = new ItemOrcamento
            {
                Id = IdDoEnvio(campos), Categoria = f.Texto("categoria", 60), Descricao = f.Texto("descricao", 120),
                Fornecedor = f.TextoOpcional("fornecedor", 120), Previsto = f.Valor("previsto", aceitaZero: true),
                Ordem = (await db.Itens.MaxAsync(x => (int?)x.Ordem) ?? 0) + 1,
            };
            LerUnidades(f, i);
            if (!f.Ok) return Voltar($"/e/{eventoId}/orcamento", "erro", f.Erro!);
            if (!await db.Itens.AnyAsync(x => x.Id == i.Id))
            {
                db.Add(i);
                try { await db.SaveChangesAsync(); }
                catch (DbUpdateException) { return Results.Conflict(); }
            }
            return Voltar($"/e/{eventoId}/orcamento/{i.Id}", "aviso", "salvo");
        });

        g.MapPost("/orcamento/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            var i = await db.Itens.FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound();
            var f = new Formulario(campos);
            (i.Categoria, i.Descricao, i.Fornecedor, i.Contato, i.Previsto) = (f.Texto("categoria", 60), f.Texto("descricao", 120),
                f.TextoOpcional("fornecedor", 120), f.TextoOpcional("contato", 120), f.Valor("previsto", aceitaZero: true));
            LerUnidades(f, i);
            var pagina = $"/e/{eventoId}/orcamento/{id}";
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            await db.SaveChangesAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        g.MapPost("/orcamento/{id:guid}/contrato", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            var pagina = $"/e/{eventoId}/orcamento/{id}";
            await using var t = await db.Database.BeginTransactionAsync();
            // Trava o item: um pagamento marcado ao mesmo tempo não pode ser apagado pela troca do contrato.
            await db.Database.ExecuteSqlAsync($"select 1 from \"Itens\" where \"Id\" = {id} for update");
            var i = await db.Itens.Include(x => x.Parcelas).FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound();
            var f = new Formulario(campos);
            var (valor, entrada, vezes, primeira) = (f.Valor("valor"), f.Valor("entrada", aceitaZero: true),
                f.Inteiro("parcelas", 1, 60, "parcelas"), f.Data("primeira"));
            if (entrada > valor) return Voltar(pagina, "erro", "valor");
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            if (i.Parcelas.Any(p => p.PagoEm is not null)) return Voltar(pagina, "erro", "pago");
            db.RemoveRange(i.Parcelas);
            await db.SaveChangesAsync();
            i.Contratado = valor;
            db.AddRange(Contrato.Pagamentos(valor, entrada, vezes, primeira)
                .Select((p, n) => new Parcela { ItemId = id, Numero = n + 1, Valor = p.Valor, Vencimento = p.Vencimento }));
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        g.MapPost("/orcamento/{id:guid}/mover", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            var itens = await db.Itens.OrderBy(x => x.Ordem).ThenBy(x => x.Id).ToListAsync();
            var de = itens.FindIndex(x => x.Id == id);
            if (de < 0) return Results.NotFound();
            var para = Math.Clamp(de + (campos["para"] == "cima" ? -1 : 1), 0, itens.Count - 1);
            (itens[de], itens[para]) = (itens[para], itens[de]);
            for (var n = 0; n < itens.Count; n++) itens[n].Ordem = n + 1;
            await db.SaveChangesAsync();
            return Results.LocalRedirect($"/e/{eventoId}/orcamento#i-{id}");
        });

        g.MapPost("/orcamento/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Itens\" where \"Id\" = {id} for update");
            var i = await db.Itens.Include(x => x.Parcelas).FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound();
            if (i.Parcelas.Any(p => p.PagoEm is not null)) return Voltar($"/e/{eventoId}/orcamento/{id}", "erro", "pago");
            db.Remove(i);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}/orcamento", "aviso", "excluido");
        });

        g.MapPost("/parcelas/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            var itemId = await db.Parcelas.Where(x => x.Id == id).Select(x => (Guid?)x.ItemId).FirstOrDefaultAsync();
            if (itemId is null) return Results.NotFound();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Itens\" where \"Id\" = {itemId} for update");
            var p = await db.Parcelas.FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            p.PagoEm = campos["pago"] == "sim" ? p.PagoEm ?? relogio.Hoje : null;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(Destino(campos["voltar"]), "aviso", "salvo");
        });
    }
}
