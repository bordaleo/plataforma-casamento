using System.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>
/// Cada pessoa apaga a própria conta. O casamento que tem mais alguém continua com quem fica; o que só tinha ela é apagado inteiro, com as fotos.
/// </summary>
public static class RotasDeApagarConta
{
    private record Meu(Guid Id, string Nome, string[] Outros);

    private static async Task<List<Meu>> Meus(AppDb db, string eu) =>
        [.. (await db.Eventos.AsNoTracking().Where(e => e.Membros.Any(m => m.UsuarioId == eu)).OrderBy(e => e.Id)
            .Select(e => new { e.Id, e.Nome, Outros = e.Membros.Where(m => m.UsuarioId != eu).OrderBy(m => m.EntrouEm).Select(m => m.Usuario!.Nome).ToArray() }).ToListAsync())
            .Select(e => new Meu(e.Id, e.Nome, e.Outros))];

    /// <summary>
    /// De quem era a tela e o que ela mostrou. Se mudou até o envio, nada é apagado: ninguém perde um casamento sem ter lido isso, nem a conta porque outra pessoa entrou em outra aba.
    /// </summary>
    private static string Retrato(Usuario eu, IEnumerable<Meu> l) => $"{eu.Id}:" + string.Join(';', l.OrderBy(e => e.Id).Select(e => $"{e.Id}={(e.Outros.Length == 0 ? "apaga" : "fica")}"));

    public static void MapApagarConta(this WebApplication app)
    {
        app.MapGet("/api/conta/apagar", async (HttpContext http, AppDb db, UserManager<Usuario> usuarios) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            if (await usuarios.Eu(http.User) is not { } eu) return Results.Unauthorized();
            var l = await Meus(db, eu.Id);
            return Results.Json(new { eu.Email, casamentos = l, retrato = Retrato(eu, l) });
        }).RequireAuthorization();

        app.MapPost("/conta/apagar", async (IFormCollection campos, HttpContext http, AppDb db, UserManager<Usuario> usuarios, SignInManager<Usuario> login,
            LimiteDaConfirmacao limite, LimiteDeContaApagada cartas, Correio correio, FaxinaDeFotos faxina, TimeProvider tempo, IOptions<Marca> marca, ILogger<Usuario> registro) =>
        {
            const string pagina = "/apagar-conta";
            if (await usuarios.Eu(http.User) is not { } eu) return Results.Unauthorized();
            if (await ErroDaSenha(usuarios, limite, eu, campos) is { } erro) return Voltar(pagina, "erro", erro);
            var agora = tempo.GetUtcNow().UtcDateTime;
            var avisos = new List<(string?[] Para, string Texto)>();
            Guid[] apagados = [];
            for (var vez = 1; ; vez++)
                try { if (await Apagar() is { } recusa) return Voltar(pagina, "erro", recusa); break; }
                // Um convidado escolhendo um presente no mesmo instante segura a linha que esta apaga. O banco solta um dos dois, e aqui basta tentar de novo.
                catch (Exception x) when (vez < 4 && TentarDeNovo.Foi(x, PostgresErrorCodes.DeadlockDetected)) { await TentarDeNovo.Folga(vez); }

            async Task<string?> Apagar()
            {
                db.ChangeTracker.Clear(); avisos.Clear();
                await using var t = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted);
                // Primeiro os casamentos, sempre na mesma ordem, e depois a pessoa: ninguém entra, sai ou cria outro no meio.
                foreach (var id in (await Meus(db, eu.Id)).Select(e => e.Id)) await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {id} for update");
                await db.Database.ExecuteSqlAsync($"select 1 from \"AspNetUsers\" where \"Id\" = {eu.Id} for update");
                var meus = await Meus(db, eu.Id);
                if (campos["retrato"].ToString() != Retrato(eu, meus)) return "contamudou";

                var sos = meus.Where(e => e.Outros.Length == 0).Select(e => e.Id).ToArray();
                apagados = sos;
                // Toda foto que pode existir lá, mesmo sem estar anotada aqui: um envio pode ter chegado ao serviço e não ter voltado.
                db.AddRange(sos.Select(e => Foto(e, null, IFotos.Presentes)));
                db.AddRange((await db.Presentes.IgnoreQueryFilters().Where(p => sos.Contains(p.EventoId)).Select(p => new { p.EventoId, p.Id }).ToListAsync()).Select(p => Foto(p.EventoId, p.Id, IFotos.Presentes)));
                db.AddRange((await db.Album.IgnoreQueryFilters().Where(f => sos.Contains(f.EventoId)).Select(f => new { f.EventoId, f.Id }).ToListAsync()).Select(f => Foto(f.EventoId, f.Id, IFotos.Album)));
                await db.SaveChangesAsync();
                await db.Promessas.IgnoreQueryFilters().Where(p => sos.Contains(p.EventoId)).ExecuteDeleteAsync();   // elas seguram o presente e o convite
                await db.Eventos.Where(e => sos.Contains(e.Id)).ExecuteDeleteAsync();   // o resto do casamento vai junto

                foreach (var e in meus.Where(e => e.Outros.Length > 0))
                {
                    // O mesmo cuidado de quem é tirado da conta: a pessoa podia ter guardado os links e deixado uma troca de Pix esperando.
                    var tinhaBuffet = await db.Eventos.AnyAsync(x => x.Id == e.Id && x.CodigoDoBuffet != null);
                    await db.Eventos.Where(x => x.Id == e.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.CodigoConvite, (string?)null).SetProperty(x => x.CodigoDoBuffet, (string?)null));
                    var chaves = db.ContasPix.IgnoreQueryFilters().Where(c => c.EventoId == e.Id && c.SaiuEm == null);
                    var trocaParou = await chaves.Where(c => c.PostaPor == eu.Id && c.ValeEm > agora).ExecuteUpdateAsync(s => s.SetProperty(c => c.SaiuEm, agora)) > 0;
                    var vale = await chaves.Where(c => c.ValeEm <= agora).OrderByDescending(c => c.ValeEm).Select(c => new { c.PostaPor }).FirstOrDefaultAsync();
                    var pixDela = vale?.PostaPor == eu.Id;
                    var para = await db.Membros.Where(m => m.EventoId == e.Id && m.UsuarioId != eu.Id).Select(m => m.Usuario!.Email).ToArrayAsync();
                    avisos.Add((para, $"Oi.\n\n{eu.Nome} apagou a própria conta e não faz mais parte de {e.Nome}. Tudo o que vocês anotaram continua aí."
                        + (pixDela ? $"\n\nAtenção: a chave Pix que recebe os presentes agora foi posta por essa pessoa. Abra o {marca.Value.Nome}, confira a chave em Presentes e, se não for mais para usar, tire." : "")
                        + (trocaParou ? "\n\nA troca da chave Pix que essa pessoa pediu foi cancelada. " + (vale is null ? "Agora não há nenhuma chave valendo, e os convidados não veem o Pix. Ponha a de vocês em Presentes." : "Continua valendo a que estava antes dela.") : "")
                        + (tinhaBuffet ? "\n\nO link do buffet foi desligado, porque essa pessoa podia ter guardado. Crie outro em Mesas e mande ao buffet." : "")
                        + "\n\nO link para chamar alguém também não vale mais. Em Ajustes dá para criar outro."));
                }
                await db.Membros.Where(m => m.UsuarioId == eu.Id).ExecuteDeleteAsync();
                await db.Users.Where(u => u.Id == eu.Id).ExecuteDeleteAsync();
                await t.CommitAsync();
                return null;
            }
            FotoPorApagar Foto(Guid evento, Guid? id, string grupo) => new() { EventoId = evento, FotoId = id, Grupo = grupo, Desde = agora };

            if (apagados.Length > 0) faxina.Avisar();
            await login.SignOutAsync();
            foreach (var (para, texto) in avisos) correio.MandarATodos(para, "Uma pessoa saiu da conta de vocês", texto);
            // Só o número da conta: serve para apagar de novo, se um dia uma cópia antiga do banco precisar voltar.
            registro.LogInformation("Conta apagada: {Pessoa}. Casamentos apagados: {Casamentos}", eu.Id, apagados.Length);
            // Um endereço que ninguém confirmou pode ser de um estranho. A tela diz se a carta foi ou não.
            if (!eu.EmailConfirmed || !cartas.Pode(LimitePorConta.Caixa(eu.Email!))) return Results.LocalRedirect("/?carta=nao");
            correio.Mandar(new(eu.Email!, $"A sua conta no {marca.Value.Nome} foi apagada", "Oi.\n\nA sua conta foi apagada, como pedido no site. Este é o último e-mail que mandamos para você.\n\nSe não foi você, alguém sabia a sua senha. Troque-a nos outros lugares em que usa a mesma."));
            return Results.LocalRedirect("/");
        }).RequireAuthorization().RequireRateLimiting("conta");
    }
}
