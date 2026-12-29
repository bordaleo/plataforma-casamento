using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Quem está na conta desde o começo tira quem entrou depois, e nunca o contrário.</summary>
[Collection("site")]
public class PessoasDaConta(Site site)
{
    private const string Senha = "uma frase boa";
    private static string S(JsonElement e, string campo) => e.GetProperty(campo).GetString()!;
    private static async Task<JsonElement> Evento(Navegador n, string e) => (await Json(n, "/api" + e)).GetProperty("evento");
    private static async Task<string> Eu(Navegador n) => S(await Json(n, "/api/eu"), "id");
    private static async Task<string> Tirar(Navegador n, string e, string quem, string senha = Senha) => Para(await Mandar(n, $"{e}/pessoas/{quem}/tirar", new() { ["senha"] = senha }));
    private static Dictionary<string, string> Chave(string chave) => new() { ["acao"] = "guardar", ["tipo"] = "Email", ["chave"] = chave, ["nome"] = "Lia", ["senha"] = Senha };
    private Task<int> Sql(FormattableString sql) => site.NoBanco(db => db.Database.ExecuteSqlAsync(sql));
    private Task<string> EmailDe(string id) => site.NoBanco(db => db.Users.Where(u => u.Id == id).Select(u => u.Email!).SingleAsync());

    private async Task<(Navegador Dona, Navegador Par, string E, Guid Id)> Dois()
    {
        var (dona, e) = await site.Casal("Dona");
        var par = site.Abrir();
        await par.CriarConta("Par");
        Para(await Mandar(par, "/convite/" + S(await Evento(dona, e), "convite"), []));
        return (dona, par, e, Guid.Parse(e.Split('/')[2]));
    }

    [Fact]
    public async Task Quem_criou_tira_quem_entrou_e_o_acesso_cai_na_hora()
    {
        var (dona, par, e, id) = await Dois();
        var (eu, dele) = (await Eu(dona), await Eu(par));
        var membros = (await Evento(par, e)).GetProperty("membros").EnumerateArray().Select(m => (S(m, "id"), S(m, "nome"), m.GetProperty("criou").GetBoolean(), m.GetProperty("eu").GetBoolean()));
        Assert.Equal([(eu, "Dona", true, false), (dele, "Par", false, true)], membros);

        // A dona pediu uma troca de Pix, o par pôs outra por cima e guardou o link de convite.
        Para(await Mandar(dona, e + "/pix", Chave("dona@exemplo.test")));
        Para(await Mandar(par, e + "/pix", Chave("golpe@exemplo.test")));
        Para(await Mandar(par, e + "/convite/novo", []));
        Para(await Mandar(par, e + "/buffet", new() { ["link"] = "sim" }));
        async Task<HttpStatusCode> Buffet(string codigo) => (await site.Abrir().Http.GetAsync("/api/buffet/" + codigo)).StatusCode;
        var buffet = await site.NoBanco(db => db.Eventos.IgnoreQueryFilters().Where(x => x.Id == id).Select(x => x.CodigoDoBuffet!).SingleAsync());
        Assert.Equal(HttpStatusCode.OK, await Buffet(buffet));
        var link = S(await Evento(par, e), "convite");
        Assert.Contains("erro=senha", await Tirar(dona, e, dele, "senha errada"));
        Assert.Equal(2, (await Evento(par, e)).GetProperty("membros").GetArrayLength());

        Assert.Contains("aviso=salvo", await Tirar(dona, e, dele));
        Assert.Equal(HttpStatusCode.NotFound, (await par.Http.GetAsync("/api" + e)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(par, e + "/pix", Chave("golpe@exemplo.test"))).StatusCode);
        Assert.Contains("erro=link", Para(await Mandar(par, "/convite/" + link, [])));
        Assert.Equal(HttpStatusCode.NotFound, await Buffet(buffet));   // o link do buffet também podia estar guardado
        var v = await Evento(dona, e);
        Assert.Equal((1, JsonValueKind.Null, JsonValueKind.Null), (v.GetProperty("membros").GetArrayLength(), v.GetProperty("convite").ValueKind, v.GetProperty("pixNovo").ValueKind));
        Assert.Equal("do…@exemplo.test", S(v.GetProperty("pix"), "chave"));
        Assert.Contains("aviso=salvo", await Tirar(dona, e, dele));   // repetir vale um

        var avisos = (await site.EmailsPara(await EmailDe(eu), 4)).Where(t => t.Contains("saiu da conta")).ToList();
        Assert.Contains("Par não faz mais parte da conta", Assert.Single(avisos));
        Assert.DoesNotContain("Atenção", avisos[0]);
        // Depois disso a dona chama a pessoa certa de novo.
        Para(await Mandar(dona, e + "/convite/novo", []));
        Assert.StartsWith(e, Para(await Mandar(par, "/convite/" + S(await Evento(dona, e), "convite"), [])));
    }

    [Fact]
    public async Task Quem_entrou_nao_tira_ninguem_e_quem_criou_nao_sai()
    {
        var (dona, par, e, _) = await Dois();
        var (eu, dele) = (await Eu(dona), await Eu(par));
        foreach (var quem in new[] { eu, dele }) Assert.Contains("erro=naopode", await Tirar(par, e, quem));
        Assert.Contains("erro=naopode", await Tirar(dona, e, eu));
        Assert.Equal(2, (await Evento(dona, e)).GetProperty("membros").GetArrayLength());
    }

    [Fact]
    public async Task Conta_antiga_sem_saber_quem_criou_nao_da_poder_a_ninguem()
    {
        var (dona, par, e, id) = await Dois();
        await Sql($"update \"Membros\" set \"EntrouEm\" = '0001-01-01' where \"EventoId\" = {id}");
        Assert.Contains("erro=semcriador", await Tirar(dona, e, await Eu(par)));
        Assert.Contains("erro=semcriador", await Tirar(par, e, await Eu(dona)));
        Assert.All((await Evento(dona, e)).GetProperty("membros").EnumerateArray(), m => Assert.False(m.GetProperty("criou").GetBoolean()));
    }

    [Fact]
    public async Task Senha_errada_cinco_vezes_trava_e_nada_muda()
    {
        var (dona, par, e, _) = await Dois();
        var dele = await Eu(par);
        for (var i = 0; i < 5; i++) Assert.Contains("erro=senha", await Tirar(dona, e, dele, ""));
        Assert.Contains("erro=senhatravada", await Tirar(dona, e, dele));
        Assert.Equal("/eventos", (await site.Abrir().Enviar("/conta/entrar", new() { ["email"] = await EmailDe(await Eu(dona)), ["senha"] = Senha })).Destino);   // só a confirmação trava
        Assert.Equal(HttpStatusCode.OK, (await par.Http.GetAsync("/api" + e)).StatusCode);

        // Quem troca a senha pelo e-mail prova que é a dona da conta, e a confirmação destrava junto.
        var email = await EmailDe(await Eu(dona));
        await dona.Enviar("/conta/esqueci", new() { ["email"] = email });
        var link = Regex.Match((await site.EmailsPara(email, 2))[^1], @"/nova-senha\?u=(\S+)&t=(\S+)");
        Assert.Contains("aviso=senha-trocada", (await dona.Enviar("/conta/nova-senha", new() { ["u"] = link.Groups[1].Value, ["t"] = link.Groups[2].Value, ["senha"] = "outra frase boa" })).Destino);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Mandar(dona, $"{e}/pessoas/{dele}/tirar", new() { ["senha"] = "outra frase boa" })).StatusCode);   // a entrada antiga caiu, até para ela
        await dona.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "outra frase boa" });
        Assert.Contains("aviso=salvo", await Tirar(dona, e, dele, "outra frase boa"));
    }

    [Fact]
    public async Task O_aviso_conta_quando_a_chave_que_vale_era_de_quem_saiu()
    {
        var (dona, par, e, id) = await Dois();
        Para(await Mandar(par, e + "/pix", Chave("golpe@exemplo.test")));   // a primeira chave vale na hora
        await Tirar(dona, e, await Eu(par));
        var aviso = (await site.EmailsPara(await EmailDe(await Eu(dona)), 3))[^1];
        Assert.Contains("Atenção: a chave Pix", aviso);
        Assert.NotEqual(JsonValueKind.Null, (await Evento(dona, e)).GetProperty("pix").ValueKind);   // quem decide tirar é a dona
    }

    [Fact]
    public async Task O_aviso_nao_culpa_quem_saiu_se_a_chave_que_vale_ja_e_de_outra_pessoa()
    {
        var (dona, par, e, id) = await Dois();
        var dele = await Eu(par);
        Para(await Mandar(par, e + "/pix", Chave("par@exemplo.test")));
        Para(await Mandar(dona, e + "/pix", Chave("dona@exemplo.test")));
        // Passaram as 24 horas e ninguém confirmou: a da dona vale pelo prazo, e a antiga continua no histórico.
        await Sql($"update \"ContasPix\" set \"ValeEm\" = now() - interval '26 hours' where \"EventoId\" = {id} and \"PostaPor\" = {dele}");
        await Sql($"update \"ContasPix\" set \"ValeEm\" = now() - interval '1 hour' where \"EventoId\" = {id} and \"PostaPor\" <> {dele}");
        Assert.Contains("aviso=salvo", await Tirar(dona, e, dele));
        var aviso = (await site.EmailsPara(await EmailDe(await Eu(dona)), 4)).Single(t => t.Contains("saiu da conta"));
        Assert.DoesNotContain("Atenção", aviso);
    }

    [Theory]
    [InlineData("/pix", "acao", "tirar")] [InlineData("/site", "traje", "Golpe")] [InlineData("/ajustes", "nome", "Golpe")]
    [InlineData("/presentes", "nome", "Golpe")] [InlineData("/fornecedores", "nome", "Golpe")]
    public async Task Quem_foi_tirado_com_um_pedido_no_caminho_nao_muda_nada(string rota, string campo, string valor)
    {
        var (dona, par, e, id) = await Dois();
        var dele = await Eu(par);
        Para(await Mandar(dona, e + "/pix", Chave("dona@exemplo.test")));
        var antes = (await Evento(dona, e));
        var pedido = await site.NoBanco(async db =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {id} for no key update");
            var indo = Mandar(par, e + rota, new() { [campo] = valor, ["senha"] = Senha });   // já passou pela porta e espera a vez
            for (var i = 0; i < 200 && await db.Database.SqlQuery<int>($"select count(*)::int as \"Value\" from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'").SingleAsync() == 0; i++) await Task.Delay(50);
            await db.Membros.Where(m => m.EventoId == id && m.UsuarioId == dele).ExecuteDeleteAsync();
            await t.CommitAsync();
            return await indo;
        });
        Assert.Equal(HttpStatusCode.NotFound, pedido.StatusCode);
        var depois = await Evento(dona, e);
        foreach (var c in new[] { "pix", "traje", "nome" }) Assert.Equal(antes.GetProperty(c).ToString(), depois.GetProperty(c).ToString());
    }

    /// <summary>Todos os pedidos do par passam pela porta e esperam a vez juntos; aí ele é tirado. Nenhum pode valer.</summary>
    [Fact]
    public async Task Quem_foi_tirado_nao_termina_nada_no_salao_nos_convites_nem_nos_fornecedores()
    {
        var (dona, par, e, id) = await Dois();
        var dele = await Eu(par);
        async Task<JsonElement> Tudo() => await Json(dona, "/api" + e);
        Para(await Mandar(dona, e + "/salao", new() { ["pecas"] = Mesa }));
        Para(await Mandar(dona, e + "/convites", new() { ["lista"] = "Caio" }));
        Para(await Mandar(dona, e + "/fornecedores", new() { ["novoItem"] = "Foto", ["tipo"] = "outro", ["nome"] = "Ana", ["preco"] = "", ["porFora"] = "" }));
        var tudo = await Tudo();
        var (mesa, convite, ficha) = (S(tudo.GetProperty("salao")[0], "id"), tudo.GetProperty("convites")[0], S(tudo.GetProperty("fornecedores")[0], "id"));
        var pessoa = S(convite.GetProperty("pessoas")[0], "id");
        Dictionary<string, Dictionary<string, string>> pedidos = new()
        {
            ["/salao"] = new() { ["pecas"] = Mesa }, [$"/salao/{mesa}"] = new() { ["lugares"] = "3" }, [$"/salao/{mesa}/excluir"] = [],
            ["/lugares"] = new() { [$"l_{pessoa}"] = $"{mesa}:0", ["emPe"] = "sim" },
            [$"/convites/{S(convite, "id")}"] = new() { ["nome"] = "Golpe" }, [$"/convites/{S(convite, "id")}/excluir"] = [],
            [$"/fornecedores/{ficha}/escolher"] = [], [$"/fornecedores/{ficha}/respostas"] = new() { ["respostas"] = "[{\"p\":\"a\",\"r\":\"b\"}]" },
            ["/guardar"] = new() { ["porMes"] = "1", ["rende"] = "NaoInformado" },
        };
        var respostas = await site.NoBanco(async db =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {id} for no key update");
            var indo = pedidos.Select(p => Mandar(par, e + p.Key, p.Value)).ToArray();
            for (var i = 0; i < 200 && await db.Database.SqlQuery<int>($"select count(*)::int as \"Value\" from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'").SingleAsync() < indo.Length; i++) await Task.Delay(50);
            await db.Membros.Where(m => m.EventoId == id && m.UsuarioId == dele).ExecuteDeleteAsync();
            await t.CommitAsync();
            return await Task.WhenAll(indo);
        });
        Assert.All(pedidos.Keys.Zip(respostas), x => Assert.True(x.Second.StatusCode == HttpStatusCode.NotFound, $"{x.First}: {x.Second.StatusCode}"));
        var depois = await Tudo();
        foreach (var parte in new[] { "salao", "convites", "fornecedores", "itens" }) Assert.Equal(tudo.GetProperty(parte).ToString(), depois.GetProperty(parte).ToString());
        Assert.Equal(0, depois.GetProperty("evento").GetProperty("porMes").GetInt64());
    }
    private const string Mesa = "[{\"tipo\":\"Redonda\",\"nome\":\"Mesa 1\",\"lugares\":8,\"x\":0,\"y\":0,\"giro\":0}]";

    [Fact]
    public async Task As_trocas_de_Pix_contam_em_todos_os_casamentos_da_pessoa()
    {
        var (dona, e) = await site.Casal("Dona");
        var outro = (await dona.Enviar("/eventos", new() { ["nome"] = "Outra festa", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "" })).Destino!;
        for (var i = 0; i < 6; i++) Assert.Contains("aviso=salvo", Para(await Mandar(dona, (i % 2 == 0 ? e : outro) + "/pix", Chave($"lia{i}@exemplo.test"))));
        foreach (var x in new[] { e, outro }) Assert.Contains("erro=muitastrocas", Para(await Mandar(dona, x + "/pix", Chave("lia6@exemplo.test"))));
    }

    [Fact]
    public async Task Com_dois_que_chegaram_juntos_cada_um_tira_quem_veio_depois_e_nunca_o_outro()
    {
        var (dona, par, e, id) = await Dois();
        await Sql($"update \"Membros\" set \"EntrouEm\" = '0001-01-01' where \"EventoId\" = {id}");
        Para(await Mandar(dona, e + "/convite/novo", []));
        var estranho = site.Abrir();
        await estranho.CriarConta("Estranho");
        Para(await Mandar(estranho, "/convite/" + S(await Evento(dona, e), "convite"), []));
        var (eu, dele, intruso) = (await Eu(dona), await Eu(par), await Eu(estranho));

        async Task<string[]> Pode(Navegador n) => [.. (await Evento(n, e)).GetProperty("membros").EnumerateArray().Where(m => m.GetProperty("podeTirar").GetBoolean()).Select(m => S(m, "id"))];
        Assert.Equal([intruso], await Pode(dona));
        Assert.Equal([intruso], await Pode(par));
        Assert.Empty(await Pode(estranho));

        Assert.Contains("erro=semcriador", await Tirar(dona, e, dele));
        Assert.Contains("erro=naopode", await Tirar(estranho, e, eu));
        var aviso = (await site.EmailsPara(await EmailDe(dele))).Single(t => t.Contains("Estranho entrou"));
        Assert.Contains("quem está na conta desde o começo", aviso);
        Assert.DoesNotContain("quem criou", aviso);
        Assert.Contains("aviso=salvo", await Tirar(par, e, intruso));
        Assert.Equal(HttpStatusCode.NotFound, (await estranho.Http.GetAsync("/api" + e)).StatusCode);
    }

    [Fact]
    public async Task Errar_a_senha_na_entrada_nao_impede_quem_ja_entrou_de_tirar_alguem()
    {
        var (dona, par, e, _) = await Dois();
        var email = await EmailDe(await Eu(dona));
        Task<Resposta> Entrar(string senha) => site.Abrir().Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = senha });
        for (var i = 0; i < 5; i++) await Entrar("senha errada");
        Assert.Contains("erro=login", (await Entrar(Senha)).Destino);   // a entrada está travada
        Assert.Contains("aviso=salvo", await Tirar(dona, e, await Eu(par)));
    }

    [Fact]
    public async Task Trocas_demais_de_Pix_sao_recusadas_e_tirar_a_chave_nunca()
    {
        var (dona, par, e, id) = await Dois();
        var email = await EmailDe(await Eu(dona));
        for (var i = 0; i < 6; i++) Assert.Contains("aviso=salvo", Para(await Mandar(dona, e + "/pix", Chave($"lia{i}@exemplo.test"))));
        Assert.Contains("erro=muitastrocas", Para(await Mandar(dona, e + "/pix", Chave("lia6@exemplo.test"))));
        Assert.Equal("li…@exemplo.test", S((await Evento(dona, e)).GetProperty("pix"), "chave"));
        for (var i = 0; i < 3; i++) Assert.Contains("aviso=salvo", Para(await Mandar(dona, e + "/pix", new() { ["acao"] = "tirar", ["senha"] = Senha })));
        Assert.Equal(JsonValueKind.Null, (await Evento(dona, e)).GetProperty("pix").ValueKind);
        Assert.Contains("erro=muitastrocas", Para(await Mandar(dona, e + "/pix", Chave("lia6@exemplo.test"))));   // tirar não devolve as vezes
        Assert.Contains("aviso=salvo", Para(await Mandar(par, e + "/pix", Chave("davi@exemplo.test"))));   // o abuso de um não prende o outro
        await Sql($"update \"ContasPix\" set \"CriadaEm\" = \"CriadaEm\" - interval '1 hour' where \"EventoId\" = {id}");
        Assert.Contains("aviso=salvo", Para(await Mandar(dona, e + "/pix", Chave("lia6@exemplo.test"))));
        // O par que entrou, seis trocas, uma retirada (as repetidas não avisam de novo), a troca do par e a de uma hora depois.
        Assert.Equal(10, (await site.EmailsPara(email, 10)).Length);
    }

    [Fact]
    public async Task Outro_casal_e_quem_nao_entrou_nao_tiram_ninguem()
    {
        var (dona, par, e, id) = await Dois();
        var (intruso, dela) = await site.Casal("Intruso");
        var dele = await Eu(par);
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(intruso, $"{e}/pessoas/{dele}/tirar", new() { ["senha"] = Senha })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Mandar(site.Abrir(), $"{e}/pessoas/{dele}/tirar", new() { ["senha"] = Senha })).StatusCode);
        await Tirar(intruso, dela, dele);   // pela própria conta, com o id de alguém de fora: nada acontece com ninguém
        Assert.Equal(2, await site.NoBanco(db => db.Membros.CountAsync(m => m.EventoId == id)));
        Assert.Equal(HttpStatusCode.OK, (await par.Http.GetAsync("/api" + e)).StatusCode);
    }

    [Fact]
    public async Task Os_avisos_ensinam_o_remedio_que_funciona()
    {
        var (dona, par, e, _) = await Dois();
        Para(await Mandar(dona, e + "/pix", Chave("dona@exemplo.test")));
        var l = await site.EmailsPara(await EmailDe(await Eu(dona)), 2);
        foreach (var texto in l)
        {
            Assert.Contains("Ajustes", texto);
            Assert.Contains("quem criou a conta do casamento", texto);
            Assert.DoesNotContain("troquem a senha", texto);
        }
    }
}
