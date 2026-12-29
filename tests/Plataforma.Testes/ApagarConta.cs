using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Testes;

/// <summary>Apagar a própria conta, a faxina das fotos e a página de contato.</summary>
public class ApagarConta(SiteComPlanos site) : IClassFixture<SiteComPlanos>
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
    private const string Senha = "uma frase boa";

    private static async Task<JsonElement> Json(Navegador n, string caminho) => JsonDocument.Parse((await n.Ver(caminho)).Html).RootElement;
    private static async Task<string> Pede(Navegador n, string caminho, Dictionary<string, string> campos) => (await n.Enviar(caminho, campos)).Destino!;
    private static async Task<string> Retrato(Navegador n) => (await Json(n, "/api/conta/apagar")).GetProperty("retrato").GetString()!;
    private static async Task<string> Apagar(Navegador n, string? retrato = null, string senha = Senha) => await Pede(n, "/conta/apagar", new() { ["senha"] = senha, ["retrato"] = retrato ?? await Retrato(n) });
    private static async Task<string> Mandar(Navegador n, string caminho)
    {
        using var corpo = new MultipartFormDataContent { { new StringContent(await n.Token()), "__RequestVerificationToken" }, { new StringContent(Guid.NewGuid().ToString()), "id" }, { new StringContent("1500"), "proporcao" }, { new ByteArrayContent(Png), "foto", "foto.png" } };
        return (await n.Http.PostAsync(caminho, corpo)).Headers.Location!.ToString();
    }
    private string[] Arquivos(Guid evento) => Directory.Exists(Path.Combine(site.PastaDeEmails, "fotos")) ? Directory.GetFiles(Path.Combine(site.PastaDeEmails, "fotos"), $"{evento:N}*") : [];

    /// <summary>Um casamento com um registro em cada tabela, para nenhuma ficar de fora quando ele for apagado.</summary>
    private async Task<(Navegador N, string E, Guid Id, string Email)> Cheio(string nome)
    {
        var n = site.Abrir();
        var email = await n.CriarConta(nome);
        var e = await Pede(n, "/eventos", new() { ["nome"] = $"Festa de {nome}", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "1" });
        var id = Guid.Parse(e[3..]);
        await Pede(n, e + "/plano", new() { ["plano"] = "FestaCompleta" });
        await site.NoBanco(async db =>
        {
            db.AbrirEvento(id);
            var i = new ItemOrcamento { Categoria = "Local", Descricao = "Salão", Previsto = 900, Contratado = 900, Ordem = 1, Parcelas = [new() { Numero = 1, Valor = 900, Vencimento = new(2090, 1, 1) }] };
            var m = new Peca { Tipo = TipoDePeca.Redonda, Nome = "Mesa 1", Lugares = 4 };
            db.AddRange(i, m);
            await db.SaveChangesAsync();
            var c = new Convite { Nome = "Vó", Codigo = Guid.NewGuid().ToString("N"), Convidados = [new() { Nome = "Vó" }] };
            c.Convidados[0].Sentar(m.Id, 0);
            var p = new Presente { Nome = "Jantar", Valor = 100, Partes = 3 };
            var a = new Aporte { Quem = nome, Valor = 50, Data = new(2026, 1, 1) };
            db.AddRange(c, p, a);
            await db.SaveChangesAsync();
            db.AddRange(new Promessa { PresenteId = p.Id, ConviteId = c.Id, Partes = 1, Valor = 100, Mes = new(2027, 5, 1) }, new Fornecedor { Nome = "Som", Tipo = "musica", Preco = 100, ItemId = i.Id },
                new Compra { De = Plano.Gratis, Para = Plano.FestaCompleta, Valor = 20, Situacao = SituacaoDaCompra.Cancelada, CriadaEm = DateTime.UtcNow },
                new VersaoDoSalao { Nome = "Se chover", Desenho = "{\"pecas\":[],\"lugares\":{}}" });
            return await db.SaveChangesAsync();
        });
        var presente = await site.NoBanco(db => db.Presentes.IgnoreQueryFilters().Where(p => p.EventoId == id).Select(p => p.Id).SingleAsync());
        foreach (var x in new[] { "/foto", $"/presentes/{presente}/foto", "/album" }) Assert.Contains("aviso=salvo", await Mandar(n, e + x));
        Assert.Contains("aviso=salvo", await Pede(n, e + "/buffet", new() { ["link"] = "sim" }));
        return (n, e, id, email);
    }

    /// <summary>Quantas linhas cada tabela ligada a um casamento tem. Lê o modelo: tabela nova entra sozinha na conta.</summary>
    private Task<Dictionary<string, long>> Linhas(Guid evento) => site.NoBanco(async db =>
    {
        var l = new Dictionary<string, long>();
        foreach (var t in db.Model.GetEntityTypes().Where(t => typeof(IDoEvento).IsAssignableFrom(t.ClrType) || t.ClrType == typeof(Membro)).Select(t => t.GetTableName()!))
            l[t] = await db.Database.SqlQueryRaw<long>($"select count(*) as \"Value\" from \"{t}\" where \"EventoId\" = {{0}}", evento).SingleAsync();
        l["Eventos"] = await db.Eventos.CountAsync(e => e.Id == evento);
        return l;
    });

    private static async Task<(Navegador, string)> Entra(SiteComPlanos site, Navegador dona, string e, string nome)
    {
        Assert.Contains("aviso=salvo", (await dona.Enviar(e + "/convite/novo", new())).Destino);
        var id = Guid.Parse(e[3..]);
        var codigo = await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).Select(x => x.CodigoConvite).SingleAsync());
        var n = site.Abrir();
        var email = await n.CriarConta(nome);
        Assert.Contains("aviso=entrou", await Pede(n, "/convite/" + codigo, new()));
        return (n, email);
    }

    [Fact]
    public async Task Quem_cuida_sozinho_apaga_a_conta_e_o_casamento_inteiro_com_as_fotos()
    {
        var (n, e, id, email) = await Cheio("Alba");
        var (outra, _, idDela, _) = await Cheio("Vizinha");
        var pix = await site.NoBanco(async db => { db.AbrirEvento(id); db.Add(new ContaPix { Chave = "x", Nome = "x", PostaPor = "x", CriadaEm = DateTime.UtcNow, ValeEm = DateTime.UtcNow }); return await db.SaveChangesAsync(); });
        var (antes, vizinha) = (await Linhas(id), await Linhas(idDela));
        Assert.All(antes, x => Assert.True(x.Value > 0, $"O teste não pôs nada em {x.Key}"));
        Assert.Equal(3, Arquivos(id).Length);

        Assert.Equal("/apagar-conta?erro=senha", await Apagar(n, senha: "outra frase"));
        Assert.Equal("/apagar-conta?erro=contamudou", await Apagar(n, retrato: ""));
        Assert.Equal(antes, await Linhas(id));

        Assert.Equal("/", await Apagar(n));
        Assert.All(await Linhas(id), x => Assert.Equal(0, x.Value));
        Assert.Equal(0, await site.NoBanco(db => db.Users.CountAsync(u => u.Email == email)));
        Assert.Equal(vizinha, await Linhas(idDela));
        for (var i = 0; i < 100 && Arquivos(id).Length > 0; i++) await Task.Delay(50);   // a faxina roda por trás
        Assert.Empty(Arquivos(id));
        Assert.Equal(3, Arquivos(idDela).Length);

        // Saiu deste aparelho, e a senha não entra mais. O e-mail fica livre para uma conta nova.
        Assert.False((await Json(n, "/api/eu")).TryGetProperty("id", out _));
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Ver("/api" + e)).Status);
        Assert.Contains("erro=login", await Pede(site.Abrir(), "/conta/entrar", new() { ["email"] = email, ["senha"] = Senha }));
        Assert.Contains((await site.EmailsPara(email)), t => t.Contains("foi apagada"));
        Assert.Contains("aviso=codigo", await Pede(site.Abrir(), "/conta/criar", new() { ["nome"] = "Alba", ["email"] = email, ["senha"] = Senha }));
    }

    [Fact]
    public async Task O_casamento_com_mais_alguem_continua_com_quem_fica()
    {
        var (dona, e, id, email) = await Cheio("Duda");
        var (par, dele) = await Entra(site, dona, e, "Téo");
        Assert.Contains("aviso=", await Pede(dona, e + "/convite/novo", new()));   // um link novo que ninguém usou
        Assert.Contains("aviso=", await Pede(dona, e + "/pix", new() { ["acao"] = "guardar", ["tipo"] = "Email", ["chave"] = "duda@exemplo.test", ["nome"] = "Duda", ["senha"] = Senha }));
        var antes = await Linhas(id);

        // O mesmo aparelho aberto em outro lugar para de valer junto.
        var outroAparelho = site.Abrir();
        await Pede(outroAparelho, "/conta/entrar", new() { ["email"] = email, ["senha"] = Senha });

        Assert.Equal("/", await Apagar(dona));
        antes["Membros"]--;
        Assert.Equal(antes, await Linhas(id));
        Assert.Equal(3, Arquivos(id).Length);
        var d = await Json(par, "/api" + e);
        Assert.Equal(JsonValueKind.Null, d.GetProperty("buffet").ValueKind);
        Assert.Null(await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).Select(x => x.CodigoConvite).SingleAsync()));
        var aviso = Assert.Single(await site.EmailsPara(dele, 2), t => t.Contains("apagou a própria conta"));   // o outro é da mudança de Pix
        Assert.Contains("Duda apagou a própria conta", aviso);
        Assert.Contains("chave Pix", aviso);
        Assert.Contains("link do buffet foi desligado", aviso);

        Assert.Equal(HttpStatusCode.NotFound, (await outroAparelho.Ver("/api" + e)).Status);
        Assert.False((await Json(outroAparelho, "/api/eu")).TryGetProperty("id", out _));
        Assert.Equal(HttpStatusCode.Unauthorized, (await outroAparelho.Enviar("/eventos", new() { ["nome"] = "x", ["tipo"] = "Casamento", ["data"] = "", ["meta"] = "" })).Status);

        // Quem ficou agora cuida sozinho: apagar a dele leva o casamento.
        Assert.Contains("=apaga", await Retrato(par));
        Assert.Equal("/", await Apagar(par));
        Assert.All(await Linhas(id), x => Assert.Equal(0, x.Value));
    }

    [Fact]
    public async Task Os_dois_apagando_juntos_nunca_perdem_o_casamento_sem_ter_lido_isso()
    {
        for (var volta = 0; volta < 5; volta++)
        {
            var (dona, e, id, _) = await Cheio("Ana");
            var (par, _) = await Entra(site, dona, e, "Rui");
            var (r1, r2) = (await Retrato(dona), await Retrato(par));
            var foi = await Task.WhenAll(Apagar(dona, r1), Apagar(par, r2));
            // Quem chegou depois leu "continua com a outra pessoa", e isso deixou de ser verdade.
            Assert.Equal(["/", "/apagar-conta?erro=contamudou"], foi.Order());
            var l = await Linhas(id);
            Assert.Equal((1, 1), (l["Eventos"], l["Membros"]));
        }
    }

    [Fact]
    public async Task Quem_acabou_de_entrar_nao_perde_o_casamento()
    {
        var (dona, e, id, _) = await Cheio("Lia");
        var lido = await Retrato(dona);
        await Entra(site, dona, e, "Beto");
        Assert.Equal("/apagar-conta?erro=contamudou", await Apagar(dona, lido));
        Assert.Equal(2, (await Linhas(id))["Membros"]);
    }

    [Fact]
    public async Task Conta_sem_casamento_ou_sem_e_mail_confirmado_tambem_se_apaga_e_ninguem_apaga_a_de_outro()
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Solta");
        await site.NoBanco(db => db.Users.Where(u => u.Email == email).ExecuteUpdateAsync(s => s.SetProperty(u => u.EmailConfirmed, false)));
        Assert.Equal("/?carta=nao", await Apagar(n));
        Assert.Equal(0, await site.NoBanco(db => db.Users.CountAsync(u => u.Email == email)));

        var fora = site.Abrir();
        Assert.StartsWith("http", (await fora.Enviar("/conta/apagar", new() { ["senha"] = Senha, ["retrato"] = "" })).Destino);   // vai para a entrada
        // As senhas erradas travam aqui como nas outras coisas graves.
        var (outra, _) = await site.Casal("Teimosa");
        for (var i = 0; i < 5; i++) Assert.EndsWith("erro=senha", await Apagar(outra, senha: "errada " + i));
        Assert.EndsWith("erro=senhatravada", await Apagar(outra));
    }

    private class FotosTeimosas : IFotos
    {
        public volatile bool NoAr;
        public int Pedidos;
        public readonly System.Collections.Concurrent.ConcurrentQueue<string> Apagadas = new();
        public Task<string> Guardar(Guid eventoId, byte[] foto, Guid? id = null, CancellationToken ct = default, string grupo = IFotos.Presentes) => Task.FromResult("https://exemplo.test/f.jpg");
        public Task Apagar(Guid eventoId, Guid? id, string grupo, CancellationToken ct = default)
        {
            Interlocked.Increment(ref Pedidos);
            if (!NoAr) throw new HttpRequestException("fora do ar");
            Apagadas.Enqueue(IFotos.Nome(eventoId, id, grupo));
            return Task.CompletedTask;
        }
    }

    /// <summary>A passada de fundo podia estar com a foto na mão bem na hora da passada do teste.</summary>
    private static void SemFaxinaSozinha(IServiceCollection s) { foreach (var x in s.Where(x => x.ServiceType == typeof(Microsoft.Extensions.Hosting.IHostedService) && x.ImplementationFactory?.Method.ReturnType == typeof(FaxinaDeFotos)).ToList()) s.Remove(x); }

    [Fact]
    public async Task A_foto_que_nao_saiu_na_hora_sai_depois_e_a_que_voltou_fica()
    {
        var (fotos, relogio) = (new FotosTeimosas(), new RelogioDeTeste());
        await using var outro = site.WithWebHostBuilder(b => b.ConfigureTestServices(s => { s.AddSingleton<IFotos>(fotos); s.AddSingleton<TimeProvider>(relogio); SemFaxinaSozinha(s); }));
        var n = new Navegador(outro.CreateClient(new() { AllowAutoRedirect = false }), site);
        await n.CriarConta("Rute");
        var e = await Pede(n, "/eventos", new() { ["nome"] = "Festa", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "" });
        var evento = Guid.Parse(e[3..]);
        await Pede(n, e + "/plano", new() { ["plano"] = "Cerimonia" });
        Assert.Contains("aviso=salvo", await Mandar(n, e + "/album"));
        Assert.Contains("aviso=salvo", await Mandar(n, e + "/album"));
        var ids = (await Json(n, "/api" + e)).GetProperty("album").EnumerateArray().Select(f => f.GetProperty("id").GetGuid()).ToArray();
        foreach (var id in ids) Assert.Contains("aviso=salvo", await Pede(n, $"{e}/album/{id}/excluir", new()));   // para o casal deu certo
        Task<int> Lista() => site.NoBanco(db => db.FotosPorApagar.CountAsync(f => f.EventoId == evento));
        Assert.Equal(2, await Lista());

        // Uma delas volta para o convite antes de o serviço voltar.
        await site.NoBanco(async db => { db.AbrirEvento(evento); db.Add(new FotoDoAlbum { Id = ids[1], Endereco = "https://exemplo.test/f.jpg", Proporcao = 1000, Ordem = 1 }); return await db.SaveChangesAsync(); });
        var faxina = outro.Services.GetRequiredService<FaxinaDeFotos>();
        fotos.NoAr = true;
        var volta = await faxina.Passar();
        string Nome(Guid id) => IFotos.Nome(evento, id, IFotos.Album);
        Assert.Contains(Nome(ids[0]), fotos.Apagadas);
        Assert.InRange(volta!.Value, TimeSpan.FromSeconds(1), FaxinaDeFotos.Conferir);
        Assert.Equal(1, await Lista());   // a que saiu ainda será conferida
        relogio.Avancar(FaxinaDeFotos.Conferir + TimeSpan.FromSeconds(1));
        await faxina.Passar();
        Assert.Equal(0, await Lista());
        Assert.Equal(2, fotos.Apagadas.Count(x => x == Nome(ids[0])));
        Assert.DoesNotContain(Nome(ids[1]), fotos.Apagadas);
    }

    [Fact]
    public async Task Com_o_servico_de_fotos_fora_a_faxina_para_cedo_e_volta_depois()
    {
        var (fotos, relogio) = (new FotosTeimosas(), new RelogioDeTeste());
        await using var outro = site.WithWebHostBuilder(b => b.ConfigureTestServices(s => { s.AddSingleton<IFotos>(fotos); s.AddSingleton<TimeProvider>(relogio); SemFaxinaSozinha(s); }));
        var evento = Guid.NewGuid();
        await site.NoBanco(async db => { await db.FotosPorApagar.ExecuteDeleteAsync(); db.AddRange(Enumerable.Range(0, 8).Select(i => new FotoPorApagar { EventoId = evento, FotoId = Guid.NewGuid(), Grupo = IFotos.Album, Desde = relogio.GetUtcNow().UtcDateTime.AddSeconds(-i) })); return await db.SaveChangesAsync(); });
        var faxina = outro.Services.GetRequiredService<FaxinaDeFotos>();
        Assert.Equal(FaxinaDeFotos.Insistir, await faxina.Passar());
        Assert.Equal(3, fotos.Pedidos);
        fotos.NoAr = true;
        await faxina.Passar();
        Assert.Equal(8, fotos.Apagadas.Count);   // nenhuma ficou para trás
        await site.NoBanco(db => db.FotosPorApagar.Where(f => f.EventoId == evento).ExecuteDeleteAsync());
    }

    [Fact]
    public async Task Apagar_a_conta_enquanto_convidados_escolhem_presentes_da_certo()
    {
        for (var volta = 0; volta < 6; volta++)
        {
            var (n, _, id, _) = await Cheio("Iara");
            var (presente, convite) = await site.NoBanco(async db => (await db.Presentes.IgnoreQueryFilters().Where(p => p.EventoId == id).Select(p => p.Id).SingleAsync(), await db.Convites.IgnoreQueryFilters().Where(c => c.EventoId == id).Select(c => c.Id).SingleAsync()));
            var retrato = await Retrato(n);
            // O mesmo que o convidado faz: segura o presente e, com ele na mão, grava a promessa, que precisa do casamento.
            var segurou = new TaskCompletionSource();
            var convidado = site.NoBanco(async db =>
            {
                db.AbrirEvento(id);
                await using var t = await db.Database.BeginTransactionAsync();
                await db.Database.ExecuteSqlAsync($"select 1 from \"Presentes\" where \"Id\" = {presente} for update");
                segurou.SetResult();
                await Task.Delay(400);
                db.Add(new Promessa { PresenteId = presente, ConviteId = convite, Partes = 1, Valor = 100, Mes = new(2027, 6, 1) });
                try { await db.SaveChangesAsync(); await t.CommitAsync(); return true; }
                catch (DbUpdateException) { return false; }
                catch (InvalidOperationException) { return false; }
            });
            await segurou.Task;
            Assert.Equal("/", await Apagar(n, retrato));
            await convidado;
            Assert.All(await Linhas(id), x => Assert.Equal(0, x.Value));
        }
    }

    [Fact]
    public async Task Quem_fica_sabe_que_a_troca_do_pix_parou()
    {
        var (dona, e, _, _) = await Cheio("Eva");
        var (par, dele) = await Entra(site, dona, e, "Ivo");
        Dictionary<string, string> Chave(string x) => new() { ["acao"] = "guardar", ["tipo"] = "Email", ["chave"] = x, ["nome"] = "Ivo", ["senha"] = Senha };
        Assert.Contains("aviso=", await Pede(par, e + "/pix", Chave("ivo@exemplo.test")));
        Assert.Contains("aviso=", await Pede(dona, e + "/pix", Chave("eva@exemplo.test")));
        Assert.Equal("/", await Apagar(dona));
        var aviso = Assert.Single(await site.EmailsPara(dele, 3), t => t.Contains("apagou a própria conta"));   // os outros dois são das mudanças de Pix
        Assert.Contains("foi cancelada", aviso);
        Assert.DoesNotContain("Atenção", aviso);   // a que vale é de quem ficou
        Assert.Contains("Continua valendo a que estava antes", aviso);

        // Sem chave valendo, o aviso não pode dizer que outra continua.
        var (outra, e2, id2, _) = await Cheio("Lia");
        var (_, dela) = await Entra(site, outra, e2, "Rui");
        await site.NoBanco(async db => { db.AbrirEvento(id2); db.Add(new ContaPix { Tipo = Plataforma.Nucleo.TipoDeChave.Email, Chave = "x", Nome = "Lia", PostaPor = await db.Membros.Where(m => m.EventoId == id2).OrderBy(m => m.EntrouEm).Select(m => m.UsuarioId).FirstAsync(), CriadaEm = DateTime.UtcNow, ValeEm = DateTime.UtcNow.AddHours(20) }); return await db.SaveChangesAsync(); });
        Assert.Equal("/", await Apagar(outra));
        aviso = Assert.Single(await site.EmailsPara(dela, 1), t => t.Contains("apagou a própria conta"));
        Assert.Contains("não há nenhuma chave valendo", aviso);
        Assert.DoesNotContain("Continua valendo", aviso);
    }

    [Fact]
    public async Task O_ultimo_e_mail_so_vai_para_quem_confirmou_e_tem_teto()
    {
        async Task<string> CriarEApagar(string email, bool confirmado)
        {
            var n = site.Abrir();
            await Pede(n, "/conta/criar", new() { ["nome"] = "Alguém", ["email"] = email, ["senha"] = Senha });
            if (confirmado) await site.NoBanco(db => db.Users.Where(u => u.Email == email).ExecuteUpdateAsync(s => s.SetProperty(u => u.EmailConfirmed, true)));
            return await Apagar(n);
        }
        var (estranho, minha) = ($"estranho{Guid.NewGuid():N}@exemplo.test", $"minha{Guid.NewGuid():N}@exemplo.test");
        for (var i = 0; i < 3; i++) Assert.Equal("/?carta=nao", await CriarEApagar(estranho, false));
        for (var i = 0; i < 3; i++) Assert.Equal("/", await CriarEApagar(minha, true));
        Assert.Equal("/?carta=nao", await CriarEApagar(minha.Replace("@", "+outra@"), true));
        await Task.Delay(500);
        string[] Fim(string email) => [.. Directory.GetFiles(site.PastaDeEmails, "*.txt").Select(File.ReadAllText).Where(t => t.Contains(email) && t.Contains("foi apagada"))];
        Assert.Empty(Fim(estranho));
        Assert.Equal(3, Fim(minha).Length);
    }

    [Fact]
    public async Task A_tela_de_uma_pessoa_nao_apaga_a_conta_de_outra()
    {
        var (n, e, _, _) = await Cheio("Marina");
        var (_, dele) = await Entra(site, n, e, "Davi");
        var tela = await Retrato(n);
        await n.Enviar("/conta/sair", new());
        await n.Enviar("/conta/entrar", new() { ["email"] = dele, ["senha"] = Senha });   // outra aba, com a mesma senha
        Assert.Equal("/apagar-conta?erro=contamudou", await Apagar(n, tela));
        Assert.Equal(1, await site.NoBanco(db => db.Users.CountAsync(u => u.Email == dele)));
    }

    [Fact]
    public async Task O_convidado_que_escolhe_enquanto_a_conta_e_apagada_nunca_ve_um_erro()
    {
        for (var volta = 0; volta < 6; volta++)
        {
            var (n, _, id, _) = await Cheio("Iris");
            var endereco = "c" + Guid.NewGuid().ToString("N")[..12];
            var (presente, codigo) = await site.NoBanco(async db =>
            {
                await db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Endereco, endereco).SetProperty(x => x.Publicado, true));
                await db.Presentes.IgnoreQueryFilters().Where(p => p.EventoId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.Partes, 20));   // cabe todo mundo: ninguém para antes da disputa
                return (await db.Presentes.IgnoreQueryFilters().Where(p => p.EventoId == id).Select(p => p.Id).SingleAsync(), await db.Convites.IgnoreQueryFilters().Where(c => c.EventoId == id).Select(c => c.Codigo).SingleAsync());
            });
            var retrato = await Retrato(n);
            var convidados = Enumerable.Range(0, 4).Select(_ => site.Abrir()).ToArray();   // todos juntos, no mesmo presente
            foreach (var c in convidados) await c.Token();
            Task<string> apagar;
            Task<(HttpStatusCode Status, string? Destino)[]> escolher;
            await using (var escopo = site.Services.CreateAsyncScope())
            {
                // Com o casamento preso, os dois pedidos se encontram no mesmo ponto.
                var db = escopo.ServiceProvider.GetRequiredService<Plataforma.Web.Dados.AppDb>();
                await using var t = await db.Database.BeginTransactionAsync();
                await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {id} for update");
                apagar = Apagar(n, retrato);
                await Task.Delay(400);
                escolher = Task.WhenAll(convidados.Select(Escolher));
                await Task.Delay(150);
                await t.RollbackAsync();
            }
            async Task<(HttpStatusCode, string?)> Escolher(Navegador convidado) { var r = await convidado.Enviar($"/c/{endereco}/{codigo}/presentes/{presente}", new() { ["partes"] = "1", ["mes"] = "2080-01", ["id"] = Guid.NewGuid().ToString() }); return (r.Status, r.Destino); }
            Assert.Equal("/", await apagar);
            foreach (var r in await escolher) Assert.True(r.Status == HttpStatusCode.NotFound || r.Destino?.Contains("aviso=prometido") == true, $"{r.Status} {r.Destino}");   // chegou depois, ou gravou antes e saiu junto
            Assert.All(await Linhas(id), x => Assert.Equal(0, x.Value));
        }
    }

    [Fact]
    public async Task Aceitar_um_convite_com_a_propria_conta_sendo_apagada_nao_quebra()
    {
        var (dona, e, id, _) = await Cheio("Bia");
        Assert.Contains("aviso=salvo", await Pede(dona, e + "/convite/novo", new()));
        var codigo = await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).Select(x => x.CodigoConvite).SingleAsync());
        var n = site.Abrir();
        await n.CriarConta("Xis");
        var retrato = await Retrato(n);
        Task<HttpStatusCode> aceitar;
        await using (var escopo = site.Services.CreateAsyncScope())
        {
            var db = escopo.ServiceProvider.GetRequiredService<Plataforma.Web.Dados.AppDb>();
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {id} for update");
            aceitar = Aceitar();
            await Task.Delay(400);
            Assert.Equal("/", await Apagar(n, retrato));
            await t.RollbackAsync();
        }
        async Task<HttpStatusCode> Aceitar() => (await n.Enviar("/convite/" + codigo, new())).Status;
        Assert.InRange((int)await aceitar, 300, 499);
        Assert.Equal((1, codigo), await site.NoBanco(async db => (await db.Membros.CountAsync(m => m.EventoId == id), await db.Eventos.Where(x => x.Id == id).Select(x => x.CodigoConvite).SingleAsync())));   // o link não foi gasto
    }

    [Fact]
    public async Task Foto_de_presente_espera_a_faxina_e_a_limpeza_tenta_mesmo_sem_banco()
    {
        var (n, e, id, _) = await Cheio("Nair");
        var presente = await site.NoBanco(db => db.Presentes.IgnoreQueryFilters().Where(p => p.EventoId == id).Select(p => p.Id).SingleAsync());
        await Plataforma.Web.Rotas.RotasDoAlbum.UmaPorVez(id, presente, async () => { Assert.EndsWith("erro=fotoocupada", await Mandar(n, $"{e}/presentes/{presente}/foto")); return true; });
        Assert.Contains("aviso=salvo", await Mandar(n, $"{e}/presentes/{presente}/foto"));

        var fotos = new FotosTeimosas { NoAr = true };
        await using var fora = new Plataforma.Web.Dados.AppDb(new DbContextOptionsBuilder<Plataforma.Web.Dados.AppDb>().UseNpgsql("Host=127.0.0.1;Port=1;Database=x;Username=x;Timeout=2").Options);
        await site.Services.GetRequiredService<FaxinaDeFotos>().Limpar(fora, fotos, id, presente, IFotos.Presentes);
        Assert.Contains(IFotos.Nome(id, presente, IFotos.Presentes), fotos.Apagadas);
    }

    /// <summary>O arquivo que o PUBLICAR.md manda usar depois de restaurar uma cópia antiga do banco.</summary>
    [Fact]
    public async Task O_roteiro_de_apagar_de_novo_tira_so_o_que_era_da_pessoa()
    {
        var (dela, _, so, email) = await Cheio("Olivia");
        var (dona, e, junto, _) = await Cheio("Tina");
        Assert.Contains("aviso=salvo", await Pede(dona, e + "/convite/novo", new()));
        var codigo = await site.NoBanco(db => db.Eventos.Where(x => x.Id == junto).Select(x => x.CodigoConvite).SingleAsync());
        Assert.Contains("aviso=entrou", await Pede(dela, "/convite/" + codigo, new()));
        var antes = await Linhas(junto);
        var pasta = new DirectoryInfo(AppContext.BaseDirectory);
        while (!Directory.Exists(Path.Combine(pasta!.FullName, "src", "Plataforma.Web"))) pasta = pasta.Parent;
        var sql = await File.ReadAllTextAsync(Path.Combine(pasta.FullName, "src", "Plataforma.Web", "Dados", "apagar-de-novo.sql"));
        var pessoa = await site.NoBanco(db => db.Users.Where(u => u.Email == email).Select(u => u.Id).SingleAsync());
        await site.NoBanco(db => db.Database.ExecuteSqlRawAsync(sql.Replace(":'pessoa'", $"'{pessoa}'")));
        Assert.All(await Linhas(so), x => Assert.Equal(0, x.Value));
        antes["Membros"]--;
        Assert.Equal(antes, await Linhas(junto));
        Assert.Equal(0, await site.NoBanco(db => db.Users.CountAsync(u => u.Id == pessoa)));
    }

    private class RelogioDeTeste : TimeProvider
    {
        private TimeSpan passou;
        public void Avancar(TimeSpan t) => passou += t;
        public override DateTimeOffset GetUtcNow() => base.GetUtcNow() + passou;
    }

    private class Correio(bool noAr) : IEnviaEmail
    {
        public readonly List<Email> Saiu = [];
        public Task Enviar(Email email, CancellationToken ct = default)
        {
            if (!noAr) throw new HttpRequestException("fora do ar");
            lock (Saiu) Saiu.Add(email);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task O_contato_so_diz_que_foi_quando_foi()
    {
        Dictionary<string, string> Carta(string email = "visita@exemplo.test", string mensagem = "Oi") => new() { ["email"] = email, ["mensagem"] = mensagem };
        var fechado = site.Abrir();
        Assert.False((await Json(fechado, "/api/contato")).GetProperty("aberto").GetBoolean());
        Assert.Equal("/contato?erro=contatofora", await Pede(fechado, "/contato", Carta()));

        var servico = new Correio(true);
        await using var aberto = site.WithWebHostBuilder(b => { b.UseSetting("Contato:Email", "dono@exemplo.test"); b.UseSetting("Contato:Responsavel", " Pessoa de Exemplo "); b.ConfigureTestServices(s => s.AddSingleton<IEnviaEmail>(servico)); });
        var n = new Navegador(aberto.CreateClient(new() { AllowAutoRedirect = false }));
        var pagina = await n.Ver("/api/contato");
        Assert.Contains("\"responsavel\":\"Pessoa de Exemplo\"", pagina.Html);
        Assert.Contains("true", pagina.Html);
        Assert.DoesNotContain("dono@", pagina.Html);
        Assert.Equal("/contato?erro=texto", await Pede(n, "/contato", Carta(mensagem: " ")));
        foreach (var ruim in new[] { "sem arroba", "maria@gmail", "a@b.c, outro@exemplo.test", "Nome <a@exemplo.test>" }) Assert.Equal("/contato?erro=emailerrado", await Pede(n, "/contato", Carta(ruim)));
        var repetida = Carta(mensagem: "Linha 1\nLinha 2");
        repetida["id"] = Guid.NewGuid().ToString();
        // A mesma carta, tocada de novo, também ao mesmo tempo, sai uma vez só.
        Assert.All(await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => Pede(n, "/contato", new(repetida)))), r => Assert.Equal("/contato?aviso=enviado", r));
        Assert.Single(servico.Saiu);
        for (var i = 0; i < 4; i++) Assert.Equal("/contato?aviso=enviado", await Pede(n, "/contato", Carta(mensagem: "Outra " + i)));
        Assert.Equal("/contato?erro=contatodemais", await Pede(n, "/contato", Carta()));
        Assert.Equal(5, servico.Saiu.Count);
        Assert.Equal(("dono@exemplo.test", "visita@exemplo.test"), (servico.Saiu[0].Para, servico.Saiu[0].ResponderA));
        Assert.Contains("Linha 2", servico.Saiu[0].Texto);

        await using var quebrado = site.WithWebHostBuilder(b => { b.UseSetting("Contato:Email", "dono@exemplo.test"); b.ConfigureTestServices(s => s.AddSingleton<IEnviaEmail>(new Correio(false))); });
        var q = new Navegador(quebrado.CreateClient(new() { AllowAutoRedirect = false }));
        for (var i = 0; i < 7; i++) Assert.Equal("/contato?erro=contatofora", await Pede(q, "/contato", Carta()));   // o que não saiu não gasta a vez nem fica como enviado
    }
}
