using System.Globalization;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>O site do casal (/c/marina-e-davi) e o que cada convite pode responder, sem senha.</summary>
public static class RotasDoConvidado
{
    /// <summary>Abre o casamento pelo endereço. Fora do ar, só quem cuida dele enxerga.</summary>
    internal static async Task<Evento?> Abrir(AppDb db, HttpContext http, string endereco)
    {
        endereco = endereco.ToLowerInvariant();   // o celular põe maiúscula na primeira letra
        var (usuario, carimbo) = (http.User.Id(), http.User.FindFirstValue(new ClaimsIdentityOptions().SecurityStampClaimType));   // senha trocada fecha também esta porta
        var e = await db.Eventos.FirstOrDefaultAsync(x => (x.Endereco == endereco || x.EnderecosAntigos.Contains(endereco)) && (x.Publicado || x.Membros.Any(m => m.UsuarioId == usuario && m.Usuario!.SecurityStamp == carimbo)));
        if (e is not null) db.AbrirEvento(e.Id);
        return e;
    }

    private static Task<Convite?> Achar(AppDb db, string codigo) =>
        db.Convites.Include(c => c.Convidados).FirstOrDefaultAsync(c => c.Codigo == codigo);

    /// <summary>Depois do prazo ou da festa, a resposta fica só para leitura.</summary>
    private static bool Aberto(Evento e, DateOnly hoje) => e.Data is { } d && hoje <= (e.ConfirmarAte < d ? e.ConfirmarAte.Value : d);
    private static readonly HashSet<string> Tratamentos = new("vó vô avó avô tia tio titia titio seu dona dom don sr sra dr dra padre pastor pastora prima primo madrinha padrinho irmã irmão".Split(' '), StringComparer.OrdinalIgnoreCase);
    /// <summary>"Vó Dita" não vira só "Vó". Corta em qualquer espaço: nome colado de planilha vem com tab. É a mesma regra de festa.js.</summary>
    public static string PrimeiroNome(string nome) =>
        nome.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries) is [var t, var n, ..] && Tratamentos.Contains(t.TrimEnd('.')) ? $"{t} {n}" : nome.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "";

    private static DateOnly Mes(DateOnly d) => new(d.Year, d.Month, 1);

    private static string? Foto(Evento e) => e.Foto?.StartsWith("/e/") == true ? $"/c/{e.Endereco}/foto{e.Foto[e.Foto.IndexOf('?')..]}" : e.Foto;

    public static void MapConvidado(this WebApplication app)
    {
        var pasta = Painel.Pasta(app);

        async Task<IResult> Pagina(string endereco, HttpContext http, AppDb db, IConfiguration config)
        {
            var arquivo = Path.Combine(pasta, "casamento.html");
            if (!File.Exists(arquivo)) return Results.NotFound();
            var e = await Abrir(db, http, endereco);
            if (e is not null && e.Endereco != endereco) return Results.LocalRedirect($"/c/{e.Endereco}{new PathString(http.Request.Path.Value![("/c/" + endereco).Length..]).ToUriComponent()}");   // acento no código não pode ir cru no cabeçalho
            var pt = CultureInfo.GetCultureInfo("pt-BR");
            string[] detalhes = e is null ? [] : [.. new[] { e.Data?.ToString("d 'de' MMMM 'de' yyyy", pt), e.Local }.OfType<string>()];
            var foto = e is null ? null : Foto(e) ?? "/fotos/mesa-longa-1280.webp";
            return await Entregar(arquivo, e?.Nome ?? "Convite", e is null ? "Este site não está no ar." : string.Join(", ", detalhes), foto ?? "", http, config, e is null ? 404 : 200);
        }
        static async Task<IResult> Entregar(string arquivo, string titulo, string detalhes, string foto, HttpContext http, IConfiguration config, int status)
        {
            // A prévia do link no WhatsApp lê o HTML pronto, sem rodar script.
            var html = (await File.ReadAllTextAsync(arquivo))
                .Replace("TITULO_DO_CASAL", HtmlEncoder.Default.Encode(titulo))
                .Replace("DETALHES_DO_CASAL", HtmlEncoder.Default.Encode(detalhes))
                .Replace("IMAGEM_DO_CASAL", HtmlEncoder.Default.Encode(foto.StartsWith('/') ? Endereco(config, http.Request) + foto : foto));
            http.Response.Headers.ContentSecurityPolicy = "frame-ancestors 'none'";
            http.Response.Headers.CacheControl = "no-store";
            return Results.Content(html, "text/html; charset=utf-8", statusCode: status);
        }
        app.MapGet("/casamento", (HttpContext http, IConfiguration config) => Path.Combine(pasta, "casamento.html") is var a && File.Exists(a)
            ? Entregar(a, "Marina e Davi", "Convite de exemplo, com um casal inventado.", "/fotos/mirante-1280.webp", http, config, 200) : Task.FromResult(Results.NotFound()));
        app.MapGet("/c/{endereco}", Pagina);
        app.MapGet("/c/{endereco}/{codigo}", (string endereco, string codigo, HttpContext http, AppDb db, IConfiguration config) => Pagina(endereco, http, db, config));

        app.MapGet("/c/{endereco}/foto", async (string endereco, HttpContext http, AppDb db, IFotos fotos, CancellationToken ct) =>
        {
            if (await Abrir(db, http, endereco) is not { } e || fotos is not FotosEmPasta f || await f.Ler(e.Id, null, ct) is not { } bytes || Imagem.Tipo(bytes) is not { } tipo) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=3600";
            return Results.Bytes(bytes, tipo);
        });

        app.MapGet("/api/c/{endereco}/{codigo?}", async (string endereco, string? codigo, HttpContext http, AppDb db, Relogio relogio, PixDoCasal pix, Planos planos) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            if (await Abrir(db, http, endereco) is not { } e) return Results.NotFound();
            var convite = codigo is null ? null : await Achar(db, codigo);
            if (codigo is not null && convite is null) return Results.NotFound();
            var presentes = await db.Presentes.AsNoTracking().Include(p => p.Promessas).OrderBy(p => p.Ordem).ThenBy(p => p.Id).ToListAsync();
            var album = planos.TemAlbum(e) ? await RotasDoAlbum.Fotos(db, f => RotasDoAlbum.ParaOConvidado(f, e)) : [];
            var conta = convite is null ? null : (await pix.Ler()).Vale;   // a chave só sai para quem tem o link de um convite
            var pecas = convite is null || !planos.TemLugares(e) ? [] : await RotasDoSalao.Pecas(db);
            var ocupadas = pecas.Any(p => p.Lugares > 0) ? await db.Convidados.AsNoTracking().Where(p => p.ConviteId != convite!.Id && p.MesaId != null).ToListAsync() : null;
            return Results.Json(new
            {
                relogio.Hoje, Aberto = Aberto(e, relogio.Hoje),
                Casamento = new { e.Nome, e.Data, Hora = e.Hora?.ToString("HH:mm"), e.Local, e.EnderecoDoLocal, e.Traje, e.Recado, e.ConfirmarAte, Visual = planos.Visual(e), Assinatura = planos.Assina(e), Foto = Foto(e), Album = album.Select(f => new { f.Foto, f.Proporcao }), e.Publicado },
                Presentes = presentes.Select(p => new { p.Id, p.Nome, p.Descricao, Valor = Painel.Centavos(p.Valor), p.Partes, p.ValorLivre, Foto = p.Foto?.StartsWith("/e/") == true ? $"/c/{e.Endereco}/presentes/{p.Id}/foto{p.Foto[p.Foto.IndexOf('?')..]}" : p.Foto, Loja = RotasDosPresentes.Loja(p), Livres = p.Partes - p.Promessas.Sum(x => x.Partes) }),
                Convite = convite is null ? null : new
                {
                    convite.Nome, convite.Recado, ComoPresentear = conta is null ? e.ComoPresentear : null, Pix = conta is null ? null : new { conta.Nome }, Respondido = convite.RespondidoEm is not null,
                    Pessoas = convite.Convidados.OrderBy(p => p.Ordem).ThenBy(p => p.Id).Select(p => new { p.Id, p.Nome, Resposta = p.Resposta.ToString(), p.Restricao, p.MesaId, p.Cadeira }),
                    Promessas = presentes.SelectMany(p => p.Promessas.Where(x => x.ConviteId == convite.Id).Select(x => new { x.Id, Presente = p.Nome, Valor = Painel.Centavos(x.Valor), x.Mes, x.PresenteId, x.Codigo, Foto = p.Foto?.StartsWith("/e/") == true ? $"/c/{e.Endereco}/presentes/{p.Id}/foto{p.Foto[p.Foto.IndexOf('?')..]}" : p.Foto,
                        Avisada = x.AvisadaEm is not null, NaoAchada = x.AvisadaEm is null && x.NaoAchadaEm is not null, Recebida = x.RecebidaEm is not null, CopiaECola = conta is null || x.RecebidaEm is not null ? null : Plataforma.Nucleo.Pix.CopiaECola(conta.Chave, conta.Nome, x.Valor, x.Codigo) })),
                },
                Salao = ocupadas is null ? null : new
                {
                    Pecas = pecas, Escolher = e.EscolherLugar,
                    Ocupadas = ocupadas.Select(p => new { p.MesaId, p.Cadeira, Nome = e.MostrarNomes && p.Resposta == Resposta.Vai ? PrimeiroNome(p.Nome) : null, Confirmada = p.Resposta == Resposta.Vai }),
                },
            });
        });

        app.MapGet("/c/{endereco}/{codigo}/promessas/{id:guid}/lembrete.ics", async (string endereco, string codigo, Guid id, HttpContext http, AppDb db, Relogio relogio, IConfiguration config) =>
        {
            if (await Abrir(db, http, endereco) is not { } e || await Achar(db, codigo) is not { } c
                || await db.Promessas.AsNoTracking().Include(x => x.Presente).FirstOrDefaultAsync(x => x.Id == id && x.ConviteId == c.Id && x.RecebidaEm == null) is not { } p
                || Lembrete.Dia(p.Mes, relogio.Hoje, e.Data) is not { } dia) return Results.NotFound();
            http.Response.Headers.CacheControl = "no-store";
            var ics = Lembrete.Ics(p, e.Nome, $"{Endereco(config, http.Request)}/c/{e.Endereco}/{c.Codigo}#meus-presentes", dia, DateTime.UtcNow);
            return Results.File(System.Text.Encoding.UTF8.GetBytes(ics), "text/calendar; charset=utf-8", "presente.ics");
        }).RequireRateLimiting("convidado");

        var g = app.MapGroup("/c/{endereco}/{codigo}").RequireRateLimiting("convidado").AddEndpointFilter<TentarDeNovo>();

        g.MapPost("/presenca", async (string endereco, string codigo, IFormCollection campos, HttpContext http, AppDb db, Relogio relogio) =>
        {
            if (await Abrir(db, http, endereco) is not { } e) return Results.NotFound();
            await using var t = await db.Database.BeginTransactionAsync();
            await RotasDaFesta.TravarEvento(db, e.Id);
            if (await Achar(db, codigo) is not { } c) return Results.NotFound();
            var pagina = $"/c/{endereco}/{codigo}";
            if (!Aberto(e, relogio.Hoje)) return Voltar(pagina, "erro", "prazo");
            var f = new Formulario(campos);
            if (c.Convidados.Any(p => !campos.ContainsKey($"r_{p.Id}"))) return Voltar(pagina, "erro", "mudou");   // o casal pôs alguém no convite com a página aberta
            // Duas pessoas da família podem abrir o mesmo convite. Quem manda por último não apaga o que a outra escreveu: vê antes como ficou.
            var (outroMudou, meu) = (false, Visto.EhMeu(campos, c, doConvidado: true));
            foreach (var p in c.Convidados)
            {
                var r = f.Opcao<Resposta>($"r_{p.Id}");
                if (r == Resposta.Pendente) return Voltar(pagina, "erro", "resposta");
                outroMudou |= !meu(p) && Visto.Mudou(campos, $"r_{p.Id}", p.Resposta.ToString(), r.ToString());
                p.Responder(r);
                if (r != Resposta.Vai) p.Restricao = null;
                else if (campos.ContainsKey($"c_{p.Id}"))
                {
                    var restricao = f.TextoOpcional($"c_{p.Id}", 120);
                    outroMudou |= !meu(p) && Visto.Mudou(campos, $"c_{p.Id}", p.Restricao, restricao);
                    p.Restricao = restricao;
                }
            }
            if (campos.ContainsKey("recado"))
            {
                var recado = f.TextoOpcional("recado", 500);
                outroMudou |= !meu(null) && Visto.Mudou(campos, "recado", c.Recado, recado);
                c.Recado = recado;
            }
            c.RespondidoEm = DateTime.UtcNow;
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            if (outroMudou) return Voltar(pagina, "erro", "jarespondido");
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "respondido");
        });

        g.MapPost("/lugares", async (string endereco, string codigo, IFormCollection campos, HttpContext http, AppDb db, Relogio relogio, Planos planos) =>
        {
            if (await Abrir(db, http, endereco) is not { } e) return Results.NotFound();
            await using var t = await db.Database.BeginTransactionAsync();
            await RotasDaFesta.TravarEvento(db, e.Id);
            await db.Entry(e).ReloadAsync();   // o casal pode ter mudado a regra ou o prazo enquanto este pedido esperava a vez
            if (await Achar(db, codigo) is not { } c) return Results.NotFound();
            var pagina = $"/c/{endereco}/{codigo}";
            if (!Aberto(e, relogio.Hoje)) return Voltar(pagina, "erro", "prazo");
            if (!e.EscolherLugar || !planos.TemLugares(e)) return Voltar(pagina, "erro", "escolha");
            if (RotasDoSalao.LerLugares(campos) is not { } pedidos) return Voltar(pagina, "erro", "texto");
            var pessoas = c.Convidados.Where(p => pedidos.ContainsKey(p.Id)).ToList();
            if (pessoas.Count < pedidos.Count) return Results.NotFound();
            if (pessoas.Any(p => p.Resposta != Resposta.Vai && (p.MesaId ?? pedidos[p.Id]?.Mesa) is not null) || !await RotasDoSalao.Sentar(db, pessoas, pedidos)) return Voltar(pagina, "erro", "lugar");
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        g.MapPost("/presentes/{id:guid}", async (string endereco, string codigo, Guid id, IFormCollection campos, HttpContext http, AppDb db, Relogio relogio) =>
        {
            if (await Abrir(db, http, endereco) is not { } e || await Achar(db, codigo) is not { } c) return Results.NotFound();
            var pagina = $"/c/{endereco}/{codigo}";
            var f = new Formulario(campos);
            var (partes, envio) = (f.Inteiro("partes", 1, 500, "quantidade"), RotasDeEvento.IdDoEnvio(campos));
            if (!DateOnly.TryParseExact(campos["mes"] + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var mes)
                || e.Data is not { } festa || mes < Mes(relogio.Hoje) || mes > Mes(festa)) return Voltar(pagina, "erro", "mes");
            var recado = f.TextoOpcional("recado", 500);
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            await using var t = await db.Database.BeginTransactionAsync();
            await RotasDaFesta.Travar(db, id);
            var p = await db.Presentes.Include(x => x.Promessas).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            // O casal mudou o valor com a página aberta: ninguém promete nem paga um valor que não viu.
            if (campos.ContainsKey("valor") && campos["valor"] != Painel.Centavos(p.Valor).ToString(CultureInfo.InvariantCulture)) return Voltar(pagina, "erro", "precomudou");
            // Quem viu um presente de valor livre não pode acabar com o valor fixo de outro, nem o contrário.
            if (campos.ContainsKey("quanto") != p.ValorLivre) return Voltar(pagina, "erro", "precomudou");
            var valor = p.Valor * partes;
            if (p.ValorLivre)
            {
                (partes, valor) = (1, f.Valor("quanto"));
                if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
                if (valor < p.Valor || valor > RotasDosPresentes.MaximoNoLivre) return Voltar(pagina, "erro", "quantolivre");
            }
            // O mesmo envio repetido fica com o que está na tela agora, a menos que o casal já tenha recebido.
            var ja = p.Promessas.FirstOrDefault(x => x.Id == envio && x.ConviteId == c.Id);
            if (ja?.RecebidaEm is not null || ja?.AvisadaEm is not null) return Voltar(pagina, "aviso", "prometido");
            if (p.Promessas.Where(x => x != ja).Sum(x => x.Partes) + partes > p.Partes) return Voltar(pagina, "erro", "acabou");
            if (ja is not null) (ja.Partes, ja.Valor, ja.Mes, ja.Recado) = (partes, valor, mes, recado);
            else db.Add(new Promessa { Id = envio, PresenteId = id, ConviteId = c.Id, Partes = partes, Valor = valor, Mes = mes, Recado = recado });
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException x) when (!TentarDeNovo.Foi(x, Npgsql.PostgresErrorCodes.ForeignKeyViolation)) { return Results.Conflict(); }   // o que saiu enquanto isso é visto na nova tentativa
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "prometido");
        });

        g.MapPost("/promessas/{id:guid}/desistir", async (string endereco, string codigo, Guid id, IFormCollection _, HttpContext http, AppDb db) =>
        {
            if (await Abrir(db, http, endereco) is null || await Achar(db, codigo) is not { } c || !await db.Promessas.AnyAsync(p => p.Id == id && p.ConviteId == c.Id)) return Results.NotFound();
            // Quem disse que já pagou precisa desdizer antes: o casal pode estar procurando o valor no banco.
            if (await db.Promessas.Where(p => p.Id == id && p.RecebidaEm == null && p.AvisadaEm == null && p.NaoAchadaEm == null).ExecuteDeleteAsync() == 1) return Voltar($"/c/{endereco}/{codigo}", "aviso", "desfeito");
            return Voltar($"/c/{endereco}/{codigo}", "erro", await db.Promessas.AnyAsync(p => p.Id == id && p.RecebidaEm != null) ? "recebido" : "jaavisou");
        });

        // Aviso do convidado, nunca prova: o valor só entra na conta quando o casal confirma.
        g.MapPost("/promessas/{id:guid}/paguei", async (string endereco, string codigo, Guid id, IFormCollection campos, HttpContext http, AppDb db) =>
        {
            if (await Abrir(db, http, endereco) is null || await Achar(db, codigo) is not { } c || !await db.Promessas.AnyAsync(p => p.Id == id && p.ConviteId == c.Id)) return Results.NotFound();
            DateTime? quando = campos["paguei"] == "sim" ? DateTime.UtcNow : null;
            await db.Promessas.Where(p => p.Id == id && p.RecebidaEm == null && (quando == null || p.AvisadaEm == null)).ExecuteUpdateAsync(s => s.SetProperty(p => p.AvisadaEm, quando).SetProperty(p => p.NaoAchadaEm, p => quando == null ? null : p.NaoAchadaEm));
            return Voltar($"/c/{endereco}/{codigo}", "aviso", "avisado");
        });
    }
}
