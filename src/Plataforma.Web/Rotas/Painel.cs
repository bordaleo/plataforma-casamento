using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Web.Rotas;

/// <summary>Entrega o site e o painel (compilados em web/dist) e os dados em JSON que o painel usa.</summary>
public static class Painel
{
    internal static string Pasta(WebApplication app) => Path.GetFullPath(app.Configuration["Site:Pasta"] ?? "../../web/dist", app.Environment.ContentRootPath);

    /// <summary>
    /// Precisa vir antes de UseRouting. Páginas novas saem de web/dist. Um POST em /api/x usa a mesma rota de formulário x,
    /// com as mesmas validações, e recebe 204 com o cabeçalho X-Para no lugar do redirecionamento.
    /// </summary>
    public static void UsarSiteNovo(this WebApplication app)
    {
        var pasta = Pasta(app);
        if (!File.Exists(Path.Combine(pasta, "index.html")) && app.Environment.IsProduction())
            throw new InvalidOperationException($"O site não foi compilado: falta index.html em {pasta}.");
        if (Directory.Exists(pasta))
        {
            var arquivos = new PhysicalFileProvider(pasta);
            app.Use((http, proximo) =>
            {
                var p = http.Request.Path.Value!;
                if (!HttpMethods.IsGet(http.Request.Method) && !HttpMethods.IsHead(http.Request.Method)) return proximo();
                // Endereços da versão antiga levam ao painel novo.
                var partes = p.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (partes is ["eventos", ..] || partes is ["e", _, ..] && partes is not [_, _, "foto"] and not [_, _, "presentes" or "album", _, "foto"] and not [_, _, "fornecedores", _, "reuniao.ics"])
                {
                    var evento = partes is ["e", var g, ..] && Guid.TryParse(g, out var id) ? $"?e={id}" : "";
                    var entrou = evento != "" && http.Request.Query["aviso"] == "entrou" ? "&aviso=entrou" : "";
                    http.Response.Redirect("/painel" + evento + entrou);
                    return Task.CompletedTask;
                }
                if (p is "/casamento" or "/casamento.html") { http.Request.Path = "/casamento"; return proximo(); }   // o servidor preenche o título e a foto
                if (partes is ["convite", _]) p = "/convite";
                if (partes is ["buffet", _]) p = "/buffet";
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

    internal static long Centavos(decimal v) => decimal.ToInt64(v * 100);

    public static void MapPainel(this WebApplication app)
    {
        // Endereço que não existe e erro nosso têm página própria, no mesmo estilo do site. O status já vem definido.
        foreach (var (rota, arquivo) in new[] { ("/nao-encontrado", "404.html"), ("/erro", "erro.html") })
            app.Map(rota, async http =>
            {
                var pagina = Path.Combine(Pasta(app), arquivo);
                if (!File.Exists(pagina)) return;
                http.Response.Headers.ContentSecurityPolicy = "frame-ancestors 'none'";
                http.Response.ContentType = "text/html; charset=utf-8";
                await http.Response.SendFileAsync(pagina);
            }).DisableAntiforgery();

        app.MapGet("/api/eu", async (HttpContext http, IAntiforgery anti, AppDb db, UserManager<Usuario> usuarios) =>
        {
            var id = http.User.Id();
            var token = anti.GetAndStoreTokens(http).RequestToken;   // já manda "no-store"; pôr de novo enche o registro de avisos
            // Senha trocada em outro lugar: para esta tela, a pessoa saiu e precisa entrar de novo.
            if (id is null || await usuarios.Eu(http.User) is not { } eu) return Results.Json(new { token });
            var eventos = await db.Eventos.Where(e => e.Membros.Any(m => m.UsuarioId == id)).OrderBy(e => e.Data ?? DateOnly.MaxValue)
                .Select(e => new { e.Id, e.Nome, e.Data }).ToListAsync();
            return Results.Json(new { token, id, eu.Nome, eu.Email, Confirmado = eu.EmailConfirmed, eventos });
        });

        app.MapGet("/api/convite/{codigo}", async (string codigo, HttpContext http, AppDb db) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            var c = await db.Eventos.Where(e => e.CodigoConvite == codigo).Select(e => new { e.Nome, Quem = e.Membros.Select(m => m.Usuario!.Nome).FirstOrDefault() }).FirstOrDefaultAsync();
            return c is null ? Results.NotFound() : Results.Json(c);
        }).RequireAuthorization();

        app.MapGet("/api/e/{eventoId:guid}", async (HttpContext http, AcessoAoEvento acesso, AppDb db, Relogio relogio, Taxas taxas, PixDoCasal pix, Planos planos, TimeProvider tempo) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            var e = acesso.Evento!;
            var eu = e.Membros.First(m => m.UsuarioId == http.User.Id());
            var (vale, espera) = await pix.Ler();
            var jaTevePix = await db.ContasPix.AnyAsync();
            object? Pix(ChaveAberta? c) => c is null ? null : new { c.Conta.Id, c.Nome, Tipo = c.Conta.Tipo.ToString(), Chave = Plataforma.Nucleo.Pix.Mascara(c.Chave), c.Conta.ValeEm, Quem = e.Membros.FirstOrDefault(m => m.UsuarioId == c.Conta.PostaPor)?.Usuario!.Nome, Minha = c.Conta.PostaPor == http.User.Id() };
            var aportes = await db.Aportes.AsNoTracking().OrderByDescending(a => a.Data).ThenByDescending(a => a.Id).ToListAsync();
            var pecas = await RotasDoSalao.Pecas(db);
            var convites = await db.Convites.AsNoTracking().Include(c => c.Convidados).OrderBy(c => c.Ordem).ThenBy(c => c.Id).ToListAsync();
            var presentes = await db.Presentes.AsNoTracking().Include(p => p.Promessas).OrderBy(p => p.Ordem).ThenBy(p => p.Id).ToListAsync();
            // Quem disse que não vai sai da conta; quem ainda não respondeu continua, para o casal não ser pego de surpresa.
            string[] lista = [.. convites.SelectMany(c => c.Convidados.OrderBy(p => p.Ordem).ThenBy(p => p.Id)).Where(p => p.Resposta != Resposta.NaoVai).Select(p => p.Nome)];
            var dePresente = presentes.SelectMany(p => p.Promessas).Where(p => p.AporteId is not null).Select(p => p.AporteId!.Value).ToHashSet();
            var itens = await db.Itens.AsNoTracking().Include(i => i.Parcelas).OrderBy(i => i.Ordem).ThenBy(i => i.Id).ToListAsync();
            var fornecedores = await db.Fornecedores.AsNoTracking().OrderBy(f => f.CriadoEm).ThenBy(f => f.Id).ToListAsync();
            var versoes = await db.Versoes.AsNoTracking().OrderBy(v => v.CriadaEm).ThenBy(v => v.Id).ToListAsync();
            return Results.Json(new
            {
                relogio.Hoje,
                // As fotos e as versões aparecem aqui mesmo sem o plano: são do casal, e ele pode ver e tirar. O convite é que não as mostra.
                Album = await RotasDoAlbum.Fotos(db, f => f.Endereco),
                Versoes = versoes.Select(v => { var x = RotasDasVersoes.Ler(v.Desenho)!; return new { v.Id, v.Nome, v.Numero, x.Pecas, x.Lugares }; }),
                Buffet = RotasDoBuffet.Aberto(e, planos, relogio.Hoje) ? e.CodigoDoBuffet : null,
                Taxas = taxas.Atuais,
                Planos = RotasDosPlanos.Resumo(planos),
                Compra = await RotasDosPlanos.Compra(db, planos, relogio.Hoje, tempo.GetUtcNow().UtcDateTime),
                Evento = new { e.Id, e.Nome, e.Data, Meta = Centavos(e.Meta), PorMes = Centavos(e.PorMes), e.OndeGuarda, Rende = e.Rende.ToString(), e.PorcentoDoCdi, e.ConferidoEm, e.Foto, e.Endereco, e.Publicado, Hora = e.Hora?.ToString("HH:mm"), e.Local, e.EnderecoDoLocal, e.Traje, e.Recado, e.ComoPresentear, Visual = planos.Visual(e), Cara = planos.Cara(e), Plano = planos.De(e).ToString(), Assinatura = planos.Assina(e), e.NomeDoSalao, Pix = Pix(vale), PixNovo = Pix(espera), JaTevePix = jaTevePix, e.ConfirmarAte, e.EscolherLugar, e.MostrarNomes, Convite = e.CodigoConvite, Pessoas = e.Membros.OrderBy(m => m.Usuario!.Nome).ThenBy(m => m.UsuarioId).Select(m => m.Usuario!.Nome),
                    Membros = e.Membros.OrderBy(m => m.EntrouEm).ThenBy(m => m.UsuarioId).Select(m => new { Id = m.UsuarioId, m.Usuario!.Nome, Criou = m == e.QuemCriou(), PodeTirar = e.PodeTirar(eu, m), Eu = m == eu }) },
                Aportes = aportes.Select(a => new { a.Id, Tipo = a.Tipo.ToString(), a.Quem, Valor = Centavos(a.Valor), a.Data, a.Nota, Presente = dePresente.Contains(a.Id) }),
                Itens = itens.Select(i => new
                {
                    i.Id, Versao = Visto.De(i), Nome = i.Descricao, i.Categoria, i.Fornecedor, i.Contato, Previsto = Centavos(i.PorPessoa is { } cada ? lista.Length > 0 ? cada * lista.Length + i.Fixo : 0 : i.Previsto), PorPessoa = i.PorPessoa is { } pp ? Centavos(pp) : (long?)null, Fixo = Centavos(i.Fixo),
                    Contratado = i.Contratado is { } c ? Centavos(c) : (long?)null, Contratadas = i is { PorPessoa: not null, Contratado: not null } ? i.Unidades : null, Unidades = i.PorPessoa is null ? i.Unidades : lista.Length > 0 ? lista.Length : null, Minimo = i.MinimoDeUnidades, Forma = i.Forma?.ToString(), AVista = i.AVista is { } av ? Centavos(av) : (long?)null, Nomes = i.PorPessoa is null ? [.. i.Nomes] : lista,
                    Parcelas = i.Parcelas.OrderBy(p => p.Numero).Select(p => new { p.Id, p.Numero, Valor = Centavos(p.Valor), p.Vencimento, p.PagoEm, p.PorFora }),
                }),
                Fornecedores = fornecedores.Select(f => new { f.Id, Versao = Visto.De(f), f.ItemId, f.Tipo, f.Nome, f.Contato, f.Cnpj, Preco = f.Preco is { } preco ? Centavos(preco) : (long?)null, f.PorPessoa, PorFora = Centavos(f.PorFora), Situacao = f.Situacao.ToString(), f.ReuniaoDia, ReuniaoHora = f.ReuniaoHora?.ToString("HH:mm"), f.Nota, Respostas = RotasDosFornecedores.Ler(f.Respostas) }),
                Convites = convites.Select(c => new
                {
                    c.Id, c.Nome, c.Codigo, c.Recado, c.RespondidoEm,
                    Pessoas = c.Convidados.OrderBy(p => p.Ordem).ThenBy(p => p.Id).Select(p => new { p.Id, p.Nome, Resposta = p.Resposta.ToString(), p.Restricao, p.MesaId, p.Cadeira }),
                }),
                Salao = pecas,
                Presentes = presentes.Select(p => new
                {
                    p.Id, Versao = Visto.De(p), p.Nome, p.Descricao, Valor = Centavos(p.Valor), p.Partes, p.Foto, p.ValorLivre, p.Link, Loja = RotasDosPresentes.Loja(p),
                    Promessas = p.Promessas.OrderBy(x => x.Mes).ThenBy(x => x.Id).Select(x => new { x.Id, x.ConviteId, x.Partes, Valor = Centavos(x.Valor), x.Mes, x.Recado, x.Codigo, x.CriadaEm, x.AvisadaEm, x.NaoAchadaEm, x.RecebidaEm }),
                }),
            });
        }).RequireAuthorization().AddEndpointFilter<SomenteMembros>();
    }
}
