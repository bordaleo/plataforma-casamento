using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>Uma parcela como a tela manda: valor em centavos, vencimento em "aaaa-mm-dd" e, quando ela já existia, o id. <c>PagoEm</c> é o dia do pagamento.</summary>
public record ParcelaEnviada(Guid? Id, long Centavos, string? Vence, bool Pago, bool PorFora, string? PagoEm = null);

public static class RotasDeEvento
{
    /// <summary>De 1 a 60 parcelas, todas com valor e data. Nulo se alguma não der para entender.</summary>
    private static List<(Guid? Id, decimal Valor, DateOnly Vence, bool Pago, bool PorFora, DateOnly? PagoEm)>? LerParcelas(string json)
    {
        List<ParcelaEnviada?>? lidas;
        try { lidas = json.Length > 20_000 ? null : JsonSerializer.Deserialize<List<ParcelaEnviada?>>(json, JsonSerializerOptions.Web); }
        catch (JsonException) { return null; }
        if (lidas is not { Count: >= 1 and <= 60 }) return null;
        var lista = new List<(Guid?, decimal, DateOnly, bool, bool, DateOnly?)>();
        foreach (var p in lidas)
        {
            if (p is null || p.Centavos <= 0 || p.Centavos > Dinheiro.Maximo * 100 || !Datas.Ler(p.Vence, out var vence)) return null;
            lista.Add((p.Id, p.Centavos / 100m, vence, p.Pago, p.PorFora, p.Pago && Datas.Ler(p.PagoEm, out var quando) ? quando : null));
        }
        return lista.Sum(p => p.Item2) <= Dinheiro.Maximo ? lista : null;
    }

    /// <summary>
    /// O pagamento inteiro em uma linha: total, forma, à vista, pessoas e cada parcela com valor, vencimento, dia pago e origem. Vazio sem contrato.
    /// A janela manda o que estava vendo; se não for igual ao que está gravado, a outra pessoa mexeu. A mesma linha é montada em `retratoDe`, no pagamento.js.
    /// </summary>
    private static string RetratoDe(ItemOrcamento i) => i.Contratado is not { } total ? "" : string.Join(';',
    [
        $"{Painel.Centavos(total)}|{i.Forma}|{(i.AVista is { } v ? Painel.Centavos(v) : "")}|{(i.PorPessoa is null ? null : i.Unidades)}",
        .. i.Parcelas.OrderBy(p => p.Numero).Select(p => $"{Painel.Centavos(p.Valor)},{p.Vencimento:yyyy-MM-dd},{p.PagoEm:yyyy-MM-dd},{(p.PagoEm is not null && p.PorFora ? "fora" : "")}"),
    ]);

    public static string NovoSegredo() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(24));

    /// <summary>O formulário manda um id próprio: se a conexão cair e a pessoa tocar de novo, nada entra duas vezes.</summary>
    internal static Guid IdDoEnvio(IFormCollection campos) => Guid.TryParse(campos["id"], out var id) && id != Guid.Empty ? id : Guid.CreateVersion7();

    /// <summary>A conta trazida do site só completa o que não chegou: o que já está aqui pode ter sido mudado pelo casal.</summary>
    private static bool SoSeFaltar(IFormCollection campos) => campos["soSeFaltar"] == "sim";

    private const int MaximoDeCasamentos = 20;

    private static void Preencher(Formulario f, ItemOrcamento i)
    {
        (i.Categoria, i.Descricao, i.Fornecedor, i.Contato, i.Previsto) = (f.Texto("categoria", 60), f.Texto("descricao", 120),
            f.TextoOpcional("fornecedor", 120), f.TextoOpcional("contato", 120), f.Valor("previsto", aceitaZero: true));
        LerUnidades(f, i);
    }

    private static void LerUnidades(Formulario f, ItemOrcamento i)
    {
        var (unidades, porPessoa) = (f.InteiroOpcional("unidades", 1, 5000), f.ValorOpcional("porPessoa"));
        // No contrato por pessoa, a quantidade é a que foi contratada: só um contrato novo muda.
        i.Unidades = porPessoa is null || i.Contratado is null ? unidades : i.PorPessoa is null ? null : i.Unidades;
        i.PorPessoa = porPessoa;
        i.Fixo = porPessoa is null ? 0 : f.Valor("fixo", aceitaZero: true);
        i.MinimoDeUnidades = f.InteiroOpcional("minimo", 1, 5000) ?? 1;
        i.Nomes = [.. (f.TextoOpcional("nomes", 20_000) ?? "").Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Select(n => n.Length > 80 ? n[..(char.IsHighSurrogate(n[79]) ? 79 : 80)] : n).Take(5000)];   // quem passa do número de lugares fica na espera, e não some
    }

    public static void MapEvento(this WebApplication app)
    {
        app.MapPost("/eventos", async (IFormCollection campos, HttpContext http, AppDb db, UserManager<Usuario> usuarios, Planos planos) =>
        {
            if (await usuarios.FaltaConfirmar(http.User) is { } falta) return falta;
            var f = new Formulario(campos);
            var (id, quem) = (IdDoEnvio(campos), http.User.Id()!);
            var evento = new Evento
            {
                Id = id, Nome = f.Texto("nome", 120), Tipo = f.Opcao<TipoEvento>("tipo"),
                Data = f.DataOpcional("data"), Meta = f.Valor("meta", aceitaZero: true), CodigoConvite = NovoSegredo(), Plano = planos.DeQuemChega,
            };
            RotasDaFesta.SemChave(f, null, evento.Nome);
            if (!f.Ok) return Voltar("/eventos/novo", "erro", f.Erro!);
            // O mesmo envio repetido depois de uma queda de conexão abre o casamento que já nasceu, com o que a pessoa corrigiu nesse meio-tempo.
            if (await db.Eventos.FirstOrDefaultAsync(e => e.Id == id && e.Membros.Any(m => m.UsuarioId == quem)) is { } nascido)
            {
                (nascido.Nome, nascido.Data, nascido.Meta) = (evento.Nome, evento.Data, evento.Meta);
                await db.SaveChangesAsync();
                return Results.LocalRedirect($"/e/{id}");
            }
            if (await db.Membros.CountAsync(m => m.UsuarioId == quem) >= MaximoDeCasamentos) return Voltar("/eventos/novo", "erro", "muitoscasamentos");
            evento.Membros.Add(new() { UsuarioId = quem, Papel = Papel.Casal });
            db.Eventos.Add(evento);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            return Results.LocalRedirect($"/e/{evento.Id}");
        }).RequireAuthorization();

        app.MapPost("/convite/{codigo}", async (string codigo, IFormCollection _, HttpContext http, AppDb db, Correio correio, IOptions<Marca> marca, UserManager<Usuario> usuarios, LimiteDeEntradas entradas) =>
        {
            var usuarioId = http.User.Id()!;
            if (await usuarios.FaltaConfirmar(http.User) is { } falta) return falta;
            await using var t = await db.Database.BeginTransactionAsync();
            // Gasta o código no próprio banco: dois cliques ao mesmo tempo não colocam duas pessoas.
            var evento = await db.Eventos.FirstOrDefaultAsync(e => e.CodigoConvite == codigo);
            if (evento is null) return Voltar("/eventos", "erro", "link");
            if (await db.Membros.AnyAsync(m => m.EventoId == evento.Id && m.UsuarioId == usuarioId))
                return Results.LocalRedirect($"/e/{evento.Id}");
            // Cada entrada e cada saída manda e-mail. Entrar e sair sem parar gastaria a cota do site inteiro.
            if (!entradas.Pode(evento.Id.ToString())) return Voltar("/eventos", "erro", "muitasentradas");
            if (!entradas.Pode(usuarioId)) { entradas.Devolver(evento.Id.ToString()); return Voltar("/eventos", "erro", "muitasentradassuas"); }
            var gastou = await db.Eventos.Where(e => e.Id == evento.Id && e.CodigoConvite == codigo)
                .ExecuteUpdateAsync(s => s.SetProperty(e => e.CodigoConvite, (string?)null));
            if (gastou == 0)   // outra pessoa usou o link neste instante: quem não entrou não gasta a vez
            {
                entradas.Devolver(evento.Id.ToString());
                entradas.Devolver(usuarioId);
                return Voltar("/eventos", "erro", "link");
            }
            db.Membros.Add(new() { EventoId = evento.Id, UsuarioId = usuarioId, Papel = Papel.Casal });
            await db.SaveChangesAsync();
            await t.CommitAsync();
            // Quem entra cuida do dinheiro e do Pix: as outras pessoas precisam saber, para estranhar a tempo.
            var quem = await db.Users.Where(u => u.Id == usuarioId).Select(u => u.Nome).FirstAsync();
            await db.Entry(evento).Collection(e => e.Membros).Query().Include(m => m.Usuario).LoadAsync();
            correio.MandarATodos(evento.Membros.Where(m => m.UsuarioId != usuarioId).Select(m => m.Usuario!.Email), "Alguém entrou na conta de vocês", $"Oi.\n\n{quem} entrou agora na conta do casamento pelo link de convite e pode ver e mudar tudo.\n\nSe não era para entrar, abram o {marca.Value.Nome}, vão em Ajustes e tirem essa pessoa. Quem pode fazer isso é {evento.QuemTira()}. Depois confiram a chave Pix em Presentes. Trocar a senha só resolve se alguém entrou com a conta de um de vocês.");
            return Voltar($"/e/{evento.Id}", "aviso", "entrou");
        }).RequireAuthorization().RequireRateLimiting("conta").AddEndpointFilter<TentarDeNovo>();

        var g = app.MapGroup("/e/{eventoId:guid}").RequireAuthorization().AddEndpointFilter<SomenteMembros>();

        g.MapPost("/ajustes", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Planos planos) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var (f, e) = (new Formulario(campos), acesso.Evento!);
            // Só muda o campo que veio: uma janela aberta há tempo não desfaz o que a outra pessoa salvou.
            if (campos.ContainsKey("nome"))
            {
                var antes = e.Nome;
                RotasDaFesta.SemChave(f, antes, e.Nome = f.Texto("nome", 120));
            }
            if (campos.ContainsKey("cara"))
            {
                if (!Aparencia.Juntar(e.CaraDoPainel, Formulario.Limpo(campos, "cara"), out var junto)) f.Falhou("cara");
                else if (junto is not null && !planos.TemCara(e)) f.Falhou("plano");
                else if (planos.TemCara(e)) e.CaraDoPainel = junto;   // sem o plano, limpar não apaga o que está guardado
            }
            if (campos.ContainsKey("meta")) e.Meta = f.Valor("meta", aceitaZero: true);
            if (campos.ContainsKey("data"))
            {
                e.Data = f.DataOpcional("data");
                if (f.Ok && e.Publicado && e.Data is null) f.Falhou("semdata");
                if (e.ConfirmarAte > e.Data) e.ConfirmarAte = e.Data;   // a festa foi adiantada: o prazo não pode passar dela
            }
            if (!f.Ok) return Voltar($"/e/{eventoId}/ajustes", "erro", f.Erro!);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}/ajustes", "aviso", "salvo");
        });

        g.MapPost("/foto", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db, IFotos fotos, FaxinaDeFotos faxina, ILogger<IFotos> registro, CancellationToken ct) =>
        {
            var arquivo = campos.Files["foto"];
            if (arquivo is null or { Length: 0 or > Imagem.Maximo }) return Voltar($"/e/{eventoId}/ajustes", "erro", "foto");
            using var memoria = new MemoryStream();
            await arquivo.CopyToAsync(memoria, ct);
            var bytes = memoria.ToArray();
            if (Imagem.Tipo(bytes) is null) return Voltar($"/e/{eventoId}/ajustes", "erro", "foto");
            if (await fotos.Tentar(eventoId, bytes, null, registro, ct) is not { } foto) return Voltar($"/e/{eventoId}/ajustes", "erro", "fotofora");
            acesso.Evento!.Foto = foto;
            try { await db.SaveChangesAsync(CancellationToken.None); }
            catch (DbUpdateConcurrencyException) { await faxina.Limpar(db, fotos, eventoId, null, IFotos.Presentes); return Results.NotFound(); }   // o casamento foi apagado enquanto a foto subia
            return Voltar($"/e/{eventoId}/ajustes", "aviso", "salvo");
        }).WithMetadata(new RequestSizeLimitAttribute(Imagem.Maximo + 1024 * 1024));

        g.MapGet("/foto", async (Guid eventoId, HttpContext http, IFotos fotos, CancellationToken ct) =>
        {
            if (fotos is not FotosEmPasta pasta || await pasta.Ler(eventoId, null, ct) is not { } bytes || Imagem.Tipo(bytes) is not { } tipo) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=3600";
            return Results.Bytes(bytes, tipo);
        });

        g.MapPost("/convite/novo", async (Guid eventoId, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            acesso.Evento!.CodigoConvite = NovoSegredo();
            await db.SaveChangesAsync();
            return Voltar($"/e/{eventoId}/ajustes", "aviso", "salvo");
        });

        // Quem entrou depois sai por aqui. O contrário não: um estranho com o link não pode expulsar quem já estava.
        g.MapPost("/pessoas/{usuarioId}/tirar", async (Guid eventoId, string usuarioId, IFormCollection campos, HttpContext http, AcessoAoEvento acesso, AppDb db, PixDoCasal pix, UserManager<Usuario> usuarios, LimiteDaConfirmacao limite, Correio correio, IOptions<Marca> marca) =>
        {
            var pagina = $"/e/{eventoId}/ajustes";
            var e = acesso.Evento!;
            var eu = e.Membros.First(m => m.UsuarioId == http.User.Id());
            var outro = e.Membros.FirstOrDefault(m => m.UsuarioId == usuarioId);   // nulo quando já saiu
            if (outro == eu || !e.EDosPrimeiros(eu)) return Voltar(pagina, "erro", "naopode");
            if (outro is not null && !e.PodeTirar(eu, outro)) return Voltar(pagina, "erro", "semcriador");
            if (await ErroDaSenha(usuarios, limite, eu.Usuario!, campos) is { } erro) return Voltar(pagina, "erro", erro);
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            if (await db.Membros.Where(m => m.EventoId == eventoId && m.UsuarioId == usuarioId).ExecuteDeleteAsync() == 0) return Voltar(pagina, "aviso", "salvo");   // o mesmo pedido, repetido
            var tinhaBuffet = acesso.Evento!.CodigoDoBuffet is not null;
            await db.Eventos.Where(x => x.Id == eventoId).ExecuteUpdateAsync(s => s.SetProperty(x => x.CodigoConvite, (string?)null).SetProperty(x => x.CodigoDoBuffet, (string?)null));   // a pessoa podia ter guardado os links
            var pixDela = await pix.SoltarDe(usuarioId);
            await t.CommitAsync();
            var quem = outro?.Usuario!.Nome ?? "Uma pessoa";
            correio.MandarATodos(e.Membros.Where(m => m.UsuarioId != usuarioId).Select(m => m.Usuario!.Email), "Uma pessoa saiu da conta de vocês",
                $"Oi.\n\n{quem} não faz mais parte da conta do casamento e não vê nem muda mais nada."
                + (pixDela ? $"\n\nAtenção: a chave Pix que recebe os presentes agora foi posta por essa pessoa. Abram o {marca.Value.Nome}, confiram a chave em Presentes e, se não for de vocês, tirem." : "")
                + (tinhaBuffet ? "\n\nO link do buffet também foi desligado, porque essa pessoa podia ter guardado. Criem outro em Mesas e mandem ao buffet." : "")
                + "\n\nO link de convite antigo não vale mais. Para chamar outra pessoa, criem um novo em Ajustes."
                + "\n\nOs links que vocês mandaram aos convidados continuam valendo. Se essa pessoa guardou algum, abram o convite em Convidados e toquem em Trocar o link.");
            return Voltar(pagina, "aviso", "salvo");
        }).RequireRateLimiting("conta");

        g.MapPost("/aportes", async (Guid eventoId, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            var f = new Formulario(campos);
            var a = new Aporte { Id = IdDoEnvio(campos), Tipo = campos["tipo"] == nameof(TipoAporte.Inicial) ? TipoAporte.Inicial : TipoAporte.Guardado, Quem = f.Texto("quem", 80), Valor = f.Valor("valor"), Data = f.Data("data"), Nota = f.TextoOpcional("nota", 200) };
            if (!f.Ok) return Voltar($"/e/{eventoId}/aportes", "erro", f.Erro!);
            if (a.Data > relogio.Hoje) return Voltar($"/e/{eventoId}/aportes", "erro", "futuro"); // promessa não é dinheiro guardado
            // O mesmo id é o mesmo envio: se a conexão caiu e a pessoa corrigiu o valor, vale o que está na tela.
            if (await db.Aportes.FirstOrDefaultAsync(x => x.Id == a.Id) is { } ja)
            {
                if (SoSeFaltar(campos)) return Results.LocalRedirect($"/e/{eventoId}?novo={a.Id}");
                (ja.Tipo, ja.Quem, ja.Valor, ja.Data, ja.Nota) = (ja.Tipo == TipoAporte.Rendimento ? ja.Tipo : a.Tipo, a.Quem, a.Valor, a.Data, a.Nota);
            }
            else db.Add(a);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            return Results.LocalRedirect($"/e/{eventoId}?novo={a.Id}");
        });

        g.MapPost("/guardar", async (Guid eventoId, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            var f = new Formulario(campos);
            // Só muda o campo que veio: combinar o valor do mês não desfaz o lugar que a outra pessoa acabou de anotar.
            bool Veio(string nome) => campos.ContainsKey(nome);
            var (porMes, onde, rende) = (f.Valor("porMes", aceitaZero: true), f.TextoOpcional("onde", 60), Veio("rende") ? f.Opcao<Rende>("rende") : Rende.NaoInformado);
            if (!f.Ok) return Voltar($"/e/{eventoId}", "erro", f.Erro!);
            var porcento = rende == Rende.Cdi ? f.Valor("porcento") : 100;
            // Menos de 10% é quem pensou em fração: "1,1" no lugar de 110.
            if (!f.Ok || porcento is < 10 or > 300) return Voltar($"/e/{eventoId}", "erro", "porcento");
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var e = acesso.Evento!;
            // A conta montada no site só traz o valor por mês, e só quando o casal ainda não pôs um aqui.
            if (campos["soSeFaltar"] == "sim") e.PorMes = e.PorMes > 0 ? e.PorMes : porMes;
            else
            {
                if (Veio("porMes")) e.PorMes = porMes;
                if (Veio("onde")) e.OndeGuarda = onde;
                if (Veio("rende")) (e.Rende, e.PorcentoDoCdi) = (rende, porcento);
            }
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}", "aviso", "salvo");
        });

        // O casal lê o saldo no banco; a diferença para a conta daqui vira rendimento, depósito esquecido ou retirada.
        g.MapPost("/saldo", async (Guid eventoId, IFormCollection campos, AppDb db, Relogio relogio) =>
        {
            var f = new Formulario(campos);
            var (saldo, tipo, quem) = (f.Valor("saldo", aceitaZero: true), f.Opcao<TipoAporte>("foi"), f.Texto("quem", 80));
            if (string.IsNullOrWhiteSpace(campos["saldo"])) return Voltar($"/e/{eventoId}", "erro", "valor");
            if (!f.Ok || tipo == TipoAporte.Inicial) return Voltar($"/e/{eventoId}", "erro", f.Erro ?? "texto");
            await using var t = await db.Database.BeginTransactionAsync();
            // Trava o evento: se os dois conferirem juntos, a diferença entra uma vez só.
            await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {eventoId} for update");
            var id = IdDoEnvio(campos);
            var antes = await db.Aportes.SumAsync(a => a.Valor) - await db.Parcelas.Where(p => p.PagoEm != null && !p.PorFora).SumAsync(p => p.Valor);
            // O mesmo envio repetido com o mesmo saldo não muda nada; com o saldo corrigido, acerta o que já tinha entrado.
            var ja = await db.Aportes.FirstOrDefaultAsync(a => a.Id == id);
            var mudou = saldo - antes + (ja?.Valor ?? 0);
            // A outra pessoa mexeu na conta com a janela aberta: a diferença que quem confere viu já é outra, e viraria um rendimento que não existe.
            if (ja is null && (campos.ContainsKey("daqui") && campos["daqui"] != Painel.Centavos(antes).ToString(System.Globalization.CultureInfo.InvariantCulture) || campos["igual"] == "sim" && saldo != antes))
                return Voltar($"/e/{eventoId}", "erro", "saldo");
            if (saldo != antes || ja is not null && campos["igual"] != "sim")   // repetido com outra origem ("guardamos", e não "rendeu"): vale a última
            {
                bool Combina(TipoAporte t) => mudou == 0 || mudou < 0 == (t == TipoAporte.Retirada);
                // Na correção, a tela já pode mostrar o primeiro envio e chamar de retirada o que só diminui o rendimento.
                if (ja is not null && !Combina(tipo)) tipo = ja.Tipo;
                if (!Combina(tipo)) return Voltar($"/e/{eventoId}", "erro", "saldo");
                if (ja is null) db.Add(new Aporte { Id = id, Tipo = tipo, Quem = quem, Valor = mudou, Data = relogio.Hoje, Nota = "Saldo conferido" });
                else if (mudou == 0) db.Remove(ja);
                else (ja.Tipo, ja.Quem, ja.Valor) = (tipo, quem, mudou);
            }
            (await db.Eventos.FirstAsync(e => e.Id == eventoId)).ConferidoEm = relogio.Hoje;
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar($"/e/{eventoId}", "aviso", "salvo");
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
                Fornecedor = f.TextoOpcional("fornecedor", 120), Contato = f.TextoOpcional("contato", 120), Previsto = f.Valor("previsto", aceitaZero: true),
                Ordem = f.InteiroOpcional("lugar", 1, 5000) ?? (await db.Itens.MaxAsync(x => (int?)x.Ordem) ?? 0) + 1,   // a conta do site diz o lugar: o que chega depois não vai para o fim
            };
            LerUnidades(f, i);
            if (!f.Ok) return Voltar($"/e/{eventoId}/orcamento", "erro", f.Erro!);
            if (await db.Itens.FirstOrDefaultAsync(x => x.Id == i.Id) is { } ja)
            {
                if (SoSeFaltar(campos)) return Voltar($"/e/{eventoId}/orcamento/{i.Id}", "aviso", "salvo");
                (ja.Descricao, ja.Fornecedor, ja.Contato, ja.Previsto) = (i.Descricao, i.Fornecedor, i.Contato, i.Previsto);
                LerUnidades(f, ja);
            }
            else db.Add(i);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { return Results.Conflict(); }
            return Voltar($"/e/{eventoId}/orcamento/{i.Id}", "aviso", "salvo");
        });

        g.MapPost("/orcamento/{id:guid}", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Itens\" where \"Id\" = {id} for update");
            var i = await db.Itens.FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound();
            var (f, gravado) = (new Formulario(campos), Visto.De(i));
            var minha = Visto.SemResposta(campos).Any(x =>
            {
                var como = new ItemOrcamento { Categoria = "", Descricao = "", Contratado = i.Contratado, PorPessoa = i.PorPessoa, Unidades = i.Unidades };
                Preencher(new(x), como);
                return Visto.De(como) == gravado;
            });
            Preencher(f, i);
            var pagina = $"/e/{eventoId}/orcamento/{id}";
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            if (!minha && Visto.Mudou(campos, gravado, Visto.De(i))) return Voltar(pagina, "erro", "mudouaqui");
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        // As parcelas vêm sempre uma a uma (`lista`), cada uma com sua data, e com o que a janela estava vendo (`antes`).
        g.MapPost("/orcamento/{id:guid}/contrato", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db, Relogio relogio) =>
        {
            var pagina = $"/e/{eventoId}/orcamento/{id}";
            await using var t = await db.Database.BeginTransactionAsync();
            // Quem fecha a partir de uma proposta manda também de quem ela é: escolher e registrar entram juntos, ou nenhum dos dois.
            var daProposta = Guid.TryParse(campos["fornecedor"], out var deQuem);
            if (daProposta && !await acesso.EsperarAVez()) return Results.NotFound();
            // Trava o item: um pagamento marcado ao mesmo tempo não pode ser apagado pela troca do contrato.
            await db.Database.ExecuteSqlAsync($"select 1 from \"Itens\" where \"Id\" = {id} for update");
            var i = await db.Itens.Include(x => x.Parcelas).FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound();
            var f = new Formulario(campos);
            var pessoas = f.InteiroOpcional("pessoas", 1, 5000);
            FormaDePagamento? forma = null;
            if (campos["forma"].ToString() is { Length: > 0 } comoPaga)
            {
                if (!Enum.GetNames<FormaDePagamento>().Contains(comoPaga)) return Voltar(pagina, "erro", "texto");
                forma = Enum.Parse<FormaDePagamento>(comoPaga);
            }
            var aVista = f.ValorOpcional("avista");
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            if (LerParcelas(campos["lista"].ToString()) is not { } lista) return Voltar(pagina, "erro", "parcelas");
            if (aVista > lista.Sum(p => p.Valor)) return Voltar(pagina, "erro", "valor");
            // O dia que o casal disse, se não for depois de hoje; senão o que já estava anotado, o do vencimento ou hoje.
            DateOnly? Quando((Guid? Id, decimal Valor, DateOnly Vence, bool Pago, bool PorFora, DateOnly? PagoEm) p, DateOnly? antes) =>
                !p.Pago ? null : p.PagoEm is { } dito && dito <= relogio.Hoje ? dito : antes ?? (p.Vence < relogio.Hoje ? p.Vence : relogio.Hoje);
            // O mesmo envio, repetido porque a conexão caiu, já está gravado.
            if (i.Contratado == lista.Sum(p => p.Valor) && i.Forma == forma && i.AVista == aVista && (i.PorPessoa is null || pessoas is null || i.Unidades == pessoas)
                && i.Parcelas.OrderBy(p => p.Numero).Select((p, n) => (p.Valor, p.Vencimento, p.PagoEm, p.PagoEm is not null && p.PorFora)).SequenceEqual(lista.Select((p, n) => (p.Valor, p.Vence, Quando(p, i.Parcelas.FirstOrDefault(x => x.Numero == n + 1)?.PagoEm), p.Pago && p.PorFora)))) return Voltar(pagina, "aviso", "salvo");
            // A outra pessoa mudou qualquer coisa deste pagamento enquanto esta janela estava aberta: nada se perde calado.
            // "ficou" é o retrato que cada envio deixaria: se um deles gravou e a resposta se perdeu, quem mudou foi esta mesma janela.
            if (campos["antes"].ToString() != RetratoDe(i) && !Visto.SemResposta(campos).Any(x => x["ficou"].ToString() is { Length: > 0 } ficou && ficou == RetratoDe(i))) return Voltar(pagina, "erro", "mudoupagamento");
            // Com contrato, a proposta já entrou por um envio desta janela cuja resposta se perdeu: o que mudou nela depois não desfaz o que foi assinado.
            if (daProposta && i.Contratado is null)
            {
                if (await db.Fornecedores.FirstOrDefaultAsync(x => x.Id == deQuem && x.ItemId == id) is not { } dela) return Results.NotFound();
                if (Visto.Mudou(campos, "preco", dela.Preco, -1m) || Visto.Mudou(campos, "porFora", dela.PorFora, -1m)
                    || campos.ContainsKey("de_porPessoa") && (campos["de_porPessoa"] == "sim") != dela.PorPessoa) return Voltar(pagina, "erro", "propostamudou");
                await RotasDosFornecedores.Escolher(db, dela, i);
            }
            var pagasEm = i.Parcelas.Where(p => p.PagoEm is not null).ToDictionary(p => p.Id, p => p.PagoEm!.Value);
            db.RemoveRange(i.Parcelas);
            await db.SaveChangesAsync();
            if (i.PorPessoa is not null) i.Unidades = pessoas ?? (i.Contratado is null ? null : i.Unidades);
            (i.Contratado, i.Forma, i.AVista) = (lista.Sum(p => p.Valor), forma, aVista);
            db.AddRange(lista.Select((p, n) => new Parcela
            {
                ItemId = id, Numero = n + 1, Valor = p.Valor, Vencimento = p.Vence, PorFora = p.Pago && p.PorFora,
                PagoEm = Quando(p, p.Id is { } antiga && pagasEm.TryGetValue(antiga, out var quando) ? quando : null),
            }));
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        // Registraram por engano, ou desistiram antes de pagar: o item volta a ser só um plano.
        g.MapPost("/orcamento/{id:guid}/contrato/excluir", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            var pagina = $"/e/{eventoId}/orcamento/{id}";
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Itens\" where \"Id\" = {id} for update");
            var i = await db.Itens.Include(x => x.Parcelas).FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound();
            if (i.Parcelas.Any(p => p.PagoEm is not null)) return Voltar(pagina, "erro", "pago");
            if (i.Contratado is null) return Voltar(pagina, "aviso", "salvo");   // o mesmo pedido, repetido
            if (campos["antes"].ToString() != RetratoDe(i)) return Voltar(pagina, "erro", "mudoupagamento");
            db.RemoveRange(i.Parcelas);
            if (i.PorPessoa is not null) i.Unidades = null;
            (i.Contratado, i.Forma, i.AVista) = (null, null, null);
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        // O número de pessoas do contrato se corrige mesmo com parcela paga: ele não muda o que foi assinado.
        g.MapPost("/orcamento/{id:guid}/pessoas", async (Guid eventoId, Guid id, IFormCollection campos, AppDb db) =>
        {
            if (await db.Itens.FirstOrDefaultAsync(x => x.Id == id && x.PorPessoa != null && x.Contratado != null) is not { } i) return Results.NotFound();
            var f = new Formulario(campos);
            var pessoas = f.Inteiro("pessoas", 1, 5000, "quantidade");
            var pagina = $"/e/{eventoId}/orcamento/{id}";
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            i.Unidades = pessoas;
            await db.SaveChangesAsync();
            return Voltar(pagina, "aviso", "salvo");
        });

        g.MapPost("/orcamento/{id:guid}/mover", async (Guid eventoId, Guid id, IFormCollection campos, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();
            var itens = await db.Itens.OrderBy(x => x.Ordem).ThenBy(x => x.Id).ToListAsync();
            var de = itens.FindIndex(x => x.Id == id);
            if (de < 0) return Results.NotFound();
            var i = itens[de];
            itens.RemoveAt(de);
            // Um número é o lugar pedido; sem ele, sobe ou desce um.
            itens.Insert(int.TryParse(campos["para"], out var lugar) ? Math.Clamp(lugar, 1, itens.Count + 1) - 1 : Math.Clamp(de + (campos["para"] == "cima" ? -1 : 1), 0, itens.Count), i);
            for (var n = 0; n < itens.Count; n++) itens[n].Ordem = n + 1;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateConcurrencyException) { return Results.Conflict(); }   // um item saiu da festa neste instante
            await t.CommitAsync();
            return Results.LocalRedirect($"/e/{eventoId}/orcamento#i-{id}");
        });

        g.MapPost("/orcamento/{id:guid}/excluir", async (Guid eventoId, Guid id, IFormCollection _, AcessoAoEvento acesso, AppDb db) =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            if (!await acesso.EsperarAVez()) return Results.NotFound();   // os fornecedores do item saem junto, e alguém pode estar salvando um deles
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
            // Desfazer devolve o dia que estava anotado. E desmarcar não esquece que o dinheiro veio de outro lugar: tocar de novo volta igual.
            p.PagoEm = campos["pago"] != "sim" ? null : Datas.Ler(campos["pagoEm"], out var dito) && dito <= relogio.Hoje ? dito : p.PagoEm ?? relogio.Hoje;
            if (campos.ContainsKey("porFora")) p.PorFora = campos["porFora"] == "sim";
            await db.SaveChangesAsync();
            await t.CommitAsync();
            return Voltar(Destino(campos["voltar"]), "aviso", "salvo");
        });
    }
}
