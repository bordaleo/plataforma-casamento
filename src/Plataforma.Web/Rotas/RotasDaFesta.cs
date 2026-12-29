using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;
using static Plataforma.Web.Rotas.RotasDeEvento;

namespace Plataforma.Web.Rotas;

/// <summary>O que o casal muda em Convidados, Nosso site e Presentes.</summary>
public static partial class RotasDaFesta
{
    private const int MaximoDeConvidados = 1000, MaximoDeEnderecos = 10;

    [GeneratedRegex("^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$")]
    private static partial Regex EnderecoAceito();

    private static string Cortar(string nome, int maximo) => nome.Length <= maximo ? nome : nome[..(char.IsHighSurrogate(nome[maximo - 1]) ? maximo - 1 : maximo)].TrimEnd();

    /// <summary>"Dita, Chico" vira um convite para "Dita e Chico".</summary>
    internal static string NomeDoConvite(string[] pessoas)
    {
        static string Juntar(string[] l) => l.Length < 2 ? l[0] : $"{string.Join(", ", l[..^1])} e {l[^1]}";
        // É o nome que o convidado lê em "Para ...". Se não couber, encurta cada um; ninguém some no meio da frase.
        if (Juntar(pessoas) is { Length: <= 80 } inteiro) return inteiro;
        string[] curtos = [.. pessoas.Select(RotasDoConvidado.PrimeiroNome)];
        for (var n = curtos.Length; n > 0; n--)
            if (Juntar(n == curtos.Length ? curtos : [.. curtos[..n], $"mais {curtos.Length - n}"]) is { Length: <= 80 } cabe) return cabe;
        return Cortar(pessoas[0], 80);
    }

    public static void MapFesta(this WebApplication app)
    {
        var g = app.MapGroup("/e/{eventoId:guid}").RequireAuthorization().AddEndpointFilter<SomenteMembros>();
        static IResult Salvo(Guid eventoId) => Voltar($"/e/{eventoId}", "aviso", "salvo");
        static IResult Erro(Guid eventoId, string erro) => Voltar($"/e/{eventoId}", "erro", erro);

        // Cada linha é um convite; vírgulas separam as pessoas do mesmo convite.
        g.MapPost("/convites", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            var f = new Formulario(campos);
            if (campos["lista"].ToString().Length > 60_000) return Erro(eventoId, "muitos");
            var linhas = f.Texto("lista", 60_000).Split('\n').Select(l => l.Split([',', ';'], StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
                .Select(n => Cortar(n, 80)).ToArray()).Where(l => l.Length > 0).ToList();
            if (!f.Ok || linhas.Count == 0) return Erro(eventoId, "texto");
            if (linhas.Any(l => l.Length > 20)) return Erro(eventoId, "pessoas");
            if (linhas.Any(l => l.Any(Pix.EstaNoTexto))) return Erro(eventoId, "nomecomchave");
            // Uma lista por vez: duas enviadas juntas não passam do limite.
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var id = IdDoEnvio(campos);
            if (await db.Convites.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id) is { } ja)
            {
                // Repetido igual, já está feito. Se a lista mudou depois da queda de conexão, o casal confere antes de pôr de novo.
                var entrou = await db.Convites.AsNoTracking().Include(c => c.Convidados).Where(c => c.Ordem >= ja.Ordem).OrderBy(c => c.Ordem).Take(linhas.Count).ToListAsync();
                return entrou.Count == linhas.Count && entrou.Zip(linhas).All(x => x.First.Convidados.OrderBy(p => p.Ordem).Select(p => p.Nome).SequenceEqual(x.Second)) ? Salvo(eventoId) : Erro(eventoId, "repetido");
            }
            if (await db.Convidados.CountAsync() + linhas.Sum(l => l.Length) > MaximoDeConvidados) return Erro(eventoId, "muitos");
            var ordem = await db.Convites.MaxAsync(c => (int?)c.Ordem) ?? 0;
            foreach (var pessoas in linhas)
            {
                var c = new Convite { Id = id, Nome = NomeDoConvite(pessoas), Codigo = NovoSegredo(), Ordem = ++ordem };
                c.Convidados.AddRange(pessoas.Select((n, i) => new Convidado { Nome = n, Ordem = i }));
                db.Add(c);
                id = Guid.CreateVersion7();
            }
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // p_{id} muda o nome (vazio tira a pessoa), r_{id} anota a resposta dada por telefone, c_{id} o que não come, "novas" acrescenta uma por linha.
        // Só vem o que o casal mudou. "de_" na frente de um campo é o que a tela mostrava: se já é outra coisa, o casal vê antes de trocar.
        g.MapPost("/convites/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var c = await db.Convites.Include(x => x.Convidados).FirstOrDefaultAsync(x => x.Id == id);
            if (c is null) return Results.NotFound();
            var f = new Formulario(campos);
            var (outroMudou, meu) = (false, Visto.EhMeu(campos, c, doConvidado: false));
            void Chave(string? antes, string novo) { if (novo != antes && Pix.EstaNoTexto(novo)) f.Falhou("nomecomchave"); }
            if (campos.ContainsKey("nome"))
            {
                var nome = f.Texto("nome", 80);
                Chave(c.Nome, nome);
                outroMudou |= !meu(null) && Visto.Mudou(campos, "nome", c.Nome, nome);
                c.Nome = nome;
            }
            foreach (var p in c.Convidados.ToList())
            {
                if (campos.ContainsKey($"p_{p.Id}"))
                {
                    var nome = f.TextoOpcional($"p_{p.Id}", 80);
                    outroMudou |= !meu(p) && Visto.Mudou(campos, $"p_{p.Id}", p.Nome, nome);
                    if (nome is null) { c.Convidados.Remove(p); db.Remove(p); continue; }
                    Chave(p.Nome, nome);
                    p.Nome = nome;
                }
                if (campos.ContainsKey($"r_{p.Id}"))
                {
                    var resposta = f.Opcao<Resposta>($"r_{p.Id}");
                    outroMudou |= !meu(p) && Visto.Mudou(campos, $"r_{p.Id}", p.Resposta.ToString(), resposta.ToString());
                    p.Responder(resposta);
                }
                if (campos.ContainsKey($"c_{p.Id}"))
                {
                    var restricao = f.TextoOpcional($"c_{p.Id}", 120);
                    outroMudou |= !meu(p) && Visto.Mudou(campos, $"c_{p.Id}", p.Restricao, restricao);
                    p.Restricao = restricao;
                }
            }
            var ordem = c.Convidados.Select(p => p.Ordem).DefaultIfEmpty(-1).Max();
            var novas = (f.TextoOpcional("novas", 2000) ?? "").Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
            var idDaNova = IdDoEnvio(campos);   // o mesmo envio repetido não põe a pessoa duas vezes
            if (novas.Length > 0 && await db.Convidados.AsNoTracking().FirstOrDefaultAsync(p => p.Id == idDaNova) is { } ja)
            {
                var entrou = c.Convidados.Where(p => p.Ordem >= ja.Ordem).OrderBy(p => p.Ordem).Select(p => p.Nome).ToList();
                if (!entrou.SequenceEqual(novas.Select(n => Cortar(n, 80)))) return Erro(eventoId, "repetido");
                novas = [];
            }
            if (novas.Any(Pix.EstaNoTexto)) f.Falhou("nomecomchave");
            foreach (var n in novas) { var nova = new Convidado { Id = idDaNova, EventoId = eventoId, Nome = Cortar(n, 80), Ordem = ++ordem, ConviteId = id }; db.Add(nova); idDaNova = Guid.CreateVersion7(); }
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            if (outroMudou) return Erro(eventoId, "mudouconvite");
            if (c.Convidados.Count is 0 or > 20) return Erro(eventoId, "pessoas");
            if (novas.Length > 0 && await db.Convidados.CountAsync() + novas.Length > MaximoDeConvidados) return Erro(eventoId, "muitos");
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // O link caiu em mãos erradas: nasce outro, e o antigo para na hora. A resposta e os presentes deste convite continuam.
        g.MapPost("/convites/{id:guid}/link", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Convites.FirstOrDefaultAsync(x => x.Id == id) is not { } c) return Results.NotFound();
            // O mesmo toque repetido, ou o da outra pessoa ao mesmo tempo, não troca duas vezes: o link que ela já mandou continua valendo.
            if (campos["codigo"] == c.Codigo) c.Codigo = NovoSegredo();
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/convites/{id:guid}/mover", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var l = await db.Convites.OrderBy(x => x.Ordem).ThenBy(x => x.Id).ToListAsync();
            var de = l.FindIndex(x => x.Id == id);
            if (de < 0) return Results.NotFound();
            var c = l[de];
            l.RemoveAt(de);
            l.Insert(int.TryParse(campos["para"], out var lugar) ? Math.Clamp(lugar, 1, l.Count + 1) - 1 : Math.Max(0, de - 1), c);
            for (var n = 0; n < l.Count; n++) l[n].Ordem = n + 1;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/convites/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var c = await db.Convites.FirstOrDefaultAsync(x => x.Id == id);
            if (c is null) return Results.NotFound();
            if (await db.Promessas.AnyAsync(p => p.ConviteId == id)) return Erro(eventoId, "promessa");
            db.Remove(c);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Erro(eventoId, "promessa"); }   // o convidado prometeu neste instante
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        g.MapPost("/site", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var (f, e) = (new Formulario(campos), acesso.Evento!);
            var antigo = e.Publicado ? e.Endereco : null;
            // Só muda o campo que veio: uma tela aberta há tempo não desfaz o que a outra pessoa salvou.
            bool Veio(string nome) => campos.ContainsKey(nome);
            string? Visto(string nome, int maximo, string? antes) { var novo = f.TextoOpcional(nome, maximo); SemChave(f, antes, novo); return novo; }
            // O endereço que a tela sugeriu, e ninguém digitou, não troca o que já está gravado: a outra pessoa pode ter escolhido um nesse meio-tempo.
            var comEndereco = Veio("endereco") && !(campos["sugerido"] == "sim" && e.Endereco is { Length: > 0 });
            if (comEndereco) e.Endereco = Formulario.Limpo(campos, "endereco").ToLowerInvariant();
            if (Veio("hora"))
            {
                var hora = Formulario.Limpo(campos, "hora");
                e.Hora = TimeOnly.TryParseExact(hora, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var h) ? h : null;
                if (hora != "" && e.Hora is null) f.Falhou("hora");
            }
            // Tudo isto aparece para os convidados: chave Pix aqui escaparia da senha e do prazo de troca.
            if (Veio("local")) e.Local = Visto("local", 120, e.Local);
            if (Veio("enderecoDoLocal")) e.EnderecoDoLocal = Visto("enderecoDoLocal", 200, e.EnderecoDoLocal);
            if (Veio("traje")) e.Traje = Visto("traje", 80, e.Traje);
            if (Veio("recado")) e.Recado = Visto("recado", 1000, e.Recado);
            if (Veio("comoPresentear")) e.ComoPresentear = Visto("comoPresentear", 300, e.ComoPresentear);
            if (Veio("confirmarAte")) e.ConfirmarAte = f.DataOpcional("confirmarAte");
            if (Veio("visual"))
            {
                var visual = Formulario.Limpo(campos, "visual");
                if (!Aparencia.Juntar(e.Visual, visual, out var junto)) f.Falhou("visual");
                // Quem perdeu o plano não vê o modelo que guardou. Só outro visual, do plano dele, toma o lugar: ajuste solto ou vazio não mexe no guardado, e o resto dos campos é salvo.
                else if (!planos.TemVisual(e, e.Visual) && !visual.Contains("visual=")) { }
                else if (!planos.TemVisual(e, junto)) f.Falhou("plano");
                else e.Visual = junto;
            }
            if (Veio("publicado")) e.Publicado = campos["publicado"] == "sim";
            if ((comEndereco || e.Publicado) && !EnderecoAceito().IsMatch(e.Endereco ?? "")) return Erro(eventoId, "endereco");
            if (!f.Ok) return Erro(eventoId, f.Erro!);
            if (e.Publicado && e.Data is null) return Erro(eventoId, "semdata");
            if (e.ConfirmarAte > e.Data) return Erro(eventoId, "prazodepois");
            // Cada endereço que esteve no ar fica reservado para sempre. Voltar a um que já é do casal continua valendo.
            string?[] deles = [.. e.EnderecosAntigos.Append(antigo).Where(x => x is not null).Distinct()];
            if ((e.Publicado || antigo is not null) && !deles.Contains(e.Endereco) && deles.Length >= MaximoDeEnderecos) return Erro(eventoId, "muitosenderecos");
            if (await db.Eventos.AnyAsync(x => x.Id != e.Id && x.EnderecosAntigos.Contains(e.Endereco!))) return Erro(eventoId, "enderecousado");
            // Endereço que já esteve no ar fica do casal para sempre, mesmo que o site saia do ar antes da troca.
            if (antigo is not null) e.EnderecosAntigos = [.. e.EnderecosAntigos.Append(antigo).Distinct()];
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException x) when (x.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Erro(eventoId, "enderecousado"); }
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Só aqui a promessa vira dinheiro guardado. Desfazer tira o aporte criado por ela.
        g.MapPost("/promessas/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Promessas\" where \"Id\" = {id} for update");
            var p = await db.Promessas.Include(x => x.Presente).Include(x => x.Convite).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            if (campos["recebido"] == "sim" && p.RecebidaEm is null)
            {
                var a = new Aporte { Quem = p.Convite!.Nome, Valor = p.Valor, Data = relogio.Hoje, Nota = $"Presente: {p.Presente!.Nome}" };
                db.Add(a);
                (p.RecebidaEm, p.AporteId) = (relogio.Hoje, a.Id);
            }
            else if (campos["recebido"] == "nao" && p.RecebidaEm is not null)
            {
                if (await db.Aportes.FirstOrDefaultAsync(a => a.Id == p.AporteId) is { } a) db.Remove(a);
                (p.RecebidaEm, p.AporteId) = (null, null);
            }
            else if (campos["recebido"] == "procurar" && p.RecebidaEm is null)
            {
                if (p.AvisadaEm is not null) p.NaoAchadaEm = DateTime.UtcNow;
                p.AvisadaEm = null;   // o casal olhou no banco e não achou: volta a esperar
            }
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict(); }   // o aporte foi apagado neste instante
            await t.CommitAsync();
            return Salvo(eventoId);
        });

        // Soltar é para quem escolheu e não pagou. Se a pessoa avisou que pagou neste meio-tempo, nada é solto.
        g.MapPost("/promessas/{id:guid}/soltar", async (Guid eventoId, Guid id, IFormCollection _, AppDb db) =>
        {
            if (!await db.Promessas.AnyAsync(x => x.Id == id)) return Results.NotFound();
            return await db.Promessas.Where(p => p.Id == id && p.RecebidaEm == null && p.AvisadaEm == null && p.NaoAchadaEm == null).ExecuteDeleteAsync() == 1 ? Salvo(eventoId) : Erro(eventoId, "avisou");
        });

        g.MapPost("/promessas/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AppDb db) =>
        {
            // Quem avisou que pagou não some da lista: o casal olha no banco antes. Se não achou, já pode apagar.
            if (!await db.Promessas.AnyAsync(x => x.Id == id)) return Results.NotFound();
            if (await db.Promessas.Where(p => p.Id == id && p.RecebidaEm == null && p.AvisadaEm == null).ExecuteDeleteAsync() == 1) return Salvo(eventoId);
            return Erro(eventoId, await db.Promessas.AnyAsync(p => p.Id == id && p.RecebidaEm != null) ? "recebido" : "avisou");
        });
    }

    /// <summary>Chave Pix em um texto que o convidado lê não teria senha, espera nem aviso. O texto que o casal já tinha continua.</summary>
    internal static void SemChave(Formulario f, string? antes, string? novo)
    {
        if (novo is not null && novo != antes && Pix.EstaNoTexto(novo)) f.Falhou("pixnotexto");
    }

    /// <summary>Uma pessoa por vez mexe nas partes de um presente: duas promessas ao mesmo tempo não passam do total.</summary>
    internal static Task Travar(AppDb db, Guid presenteId) =>
        db.Database.ExecuteSqlAsync($"select 1 from \"Presentes\" where \"Id\" = {presenteId} for update");

    /// <summary>
    /// Respostas e lugares de um casamento mudam um de cada vez, venham do casal ou do convidado.
    /// "no key" deixa passar quem só grava algo ligado ao evento, como uma promessa.
    /// </summary>
    internal static Task TravarEvento(AppDb db, Guid eventoId) =>
        db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {eventoId} for no key update");
}
