using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>O mapa de mesas pelos dois lados: ninguém divide cadeira, e quem não vai libera a sua.</summary>
[Collection("site")]
public class Salao(Site site)
{
    private const string Pecas = """[{"tipo":"Redonda","nome":"Mesa 1","lugares":4,"x":-3.25,"y":2.5,"giro":0},{"tipo":"Retangular","nome":"Mesa 2","lugares":8,"x":3,"y":2,"giro":90},{"tipo":"Pista","nome":"Pista","lugares":9,"x":0,"y":0,"giro":0}]""";

    private static string S(JsonElement e, string campo) => e.GetProperty(campo).GetString()!;
    private static Dictionary<string, string> Lugares(params (string Pessoa, string Lugar)[] l) => l.ToDictionary(x => "l_" + x.Pessoa, x => x.Lugar);
    private static async Task<string> Pede(Navegador n, string rota, Dictionary<string, string> campos) => Para(await Mandar(n, rota, campos)).Split('?')[1];
    private static async Task<string[]> Sentados(Navegador n, string e) =>
        [.. (await Json(n, "/api" + e)).GetProperty("convites").EnumerateArray().SelectMany(c => c.GetProperty("pessoas").EnumerateArray())
            .Select(p => p.GetProperty("mesaId").ValueKind == JsonValueKind.Null ? "" : $"{S(p, "mesaId")}:{p.GetProperty("cadeira").GetInt32()}")];
    private static Task<HttpResponseMessage> Site(Navegador n, string e, string endereco, string ate = "") =>
        Mandar(n, e + "/site", new() { ["endereco"] = endereco, ["confirmarAte"] = ate, ["publicado"] = "sim" });

    /// <summary>Convites da Dita com o Osmar (sobrenomes depois de tab e de espaço inseparável, como vêm de planilha) e da Nice, mesas de 4 e de 8 lugares, uma pista e o site no ar.</summary>
    private async Task<(Navegador N, string E, string[] Convites, string[] Pessoas, string[] Mesas)> Festa()
    {
        var (n, e) = await site.Casal("Dona");
        var endereco = "s-" + Guid.NewGuid().ToString("N")[..12];
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "Dita\tReis, Osmar\u00a0Reis\nNice Lima" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/salao", new() { ["pecas"] = Pecas }));
        Para(await Site(n, e, endereco));
        var d = await Json(n, "/api" + e);
        var convites = d.GetProperty("convites").EnumerateArray().ToArray();
        return (n, e, [.. convites.Select(c => $"/c/{endereco}/{S(c, "codigo")}")], [.. convites.SelectMany(c => c.GetProperty("pessoas").EnumerateArray()).Select(p => S(p, "id"))],
            [.. d.GetProperty("salao").EnumerateArray().Select(p => S(p, "id"))]);
    }

    private async Task Responder(string convite, params (string Pessoa, string Resposta)[] r) =>
        Assert.Equal("aviso=respondido", await Pede(site.Abrir(), convite + "/presenca", r.ToDictionary(x => "r_" + x.Pessoa, x => x.Resposta)));

    [Fact]
    public async Task O_salao_e_montado_mudado_e_o_mesmo_envio_nao_duplica()
    {
        var (n, e) = await site.Casal();
        var d = await Json(n, "/api" + e);
        Assert.Equal((0, false, false), (d.GetProperty("salao").GetArrayLength(), d.GetProperty("evento").GetProperty("escolherLugar").GetBoolean(), d.GetProperty("evento").GetProperty("mostrarNomes").GetBoolean()));
        var envio = Guid.NewGuid().ToString();
        for (var i = 0; i < 2; i++) Assert.Equal("aviso=salvo", await Pede(n, e + "/salao", new() { ["pecas"] = Pecas, ["id"] = envio }));
        // Dois toques em "Montar o salão" chegam com ids diferentes: o segundo não põe um salão em cima do outro.
        Assert.Equal("aviso=salvo", await Pede(n, e + "/salao", new() { ["pecas"] = Pecas, ["id"] = Guid.NewGuid().ToString(), ["inicio"] = "sim" }));
        var texto = await (await n.Http.GetAsync("/api" + e)).Content.ReadAsStringAsync();
        Assert.Contains("\"x\":-3.25", texto);   // ponto decimal, e não vírgula
        var pecas = JsonDocument.Parse(texto).RootElement.GetProperty("salao").EnumerateArray().ToArray();
        Assert.Equal(["Mesa 1:4", "Mesa 2:8", "Pista:0"], pecas.Select(p => $"{S(p, "nome")}:{p.GetProperty("lugares").GetInt32()}"));

        var mesa = $"{e}/salao/{S(pecas[0], "id")}";
        Assert.Equal("aviso=salvo", await Pede(n, mesa, new() { ["x"] = "-13.5", ["giro"] = "45" }));
        var p = (await Json(n, "/api" + e)).GetProperty("salao")[0];
        Assert.Equal((-13.5m, 2.5m, 45, "Mesa 1", 4), (p.GetProperty("x").GetDecimal(), p.GetProperty("y").GetDecimal(), p.GetProperty("giro").GetInt32(), S(p, "nome"), p.GetProperty("lugares").GetInt32()));
        foreach (var (campo, valor) in new[] { ("x", "14.01"), ("x", "1,5"), ("y", "-11"), ("giro", "360"), ("giro", "1.5"), ("lugares", "0"), ("lugares", "21"), ("lugares", "") })
            Assert.Equal("erro=quantidade", await Pede(n, mesa, new() { [campo] = valor }));
        Assert.Equal("erro=texto", await Pede(n, mesa, new() { ["nome"] = new('a', 41) }));
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/salao/{S(pecas[2], "id")}", new() { ["lugares"] = "5" }));
        Assert.Equal(0, (await Json(n, "/api" + e)).GetProperty("salao")[2].GetProperty("lugares").GetInt32());
    }

    [Theory]
    [InlineData("", "texto")]
    [InlineData("[]", "texto")]
    [InlineData("[null]", "texto")]
    [InlineData("{\"tipo\":1}", "texto")]
    [InlineData("""[{"tipo":"0","nome":"M","lugares":4}]""", "texto")]
    [InlineData("""[{"tipo":"Redonda","nome":"\ud800","lugares":4}]""", "texto")]
    [InlineData("""[{"tipo":"Redonda","nome":" ","lugares":4}]""", "texto")]
    [InlineData("""[{"tipo":"Redonda","nome":"M","lugares":21}]""", "quantidade")]
    [InlineData("""[{"tipo":"Pista","nome":"M","x":1},{"tipo":"Bar","nome":"M","x":15}]""", "quantidade")]
    public async Task Peca_invalida_nao_grava_nenhuma(string pecas, string erro)
    {
        var (n, e) = await site.Casal();
        Assert.Equal("erro=" + erro, await Pede(n, e + "/salao", new() { ["pecas"] = pecas }));
        Assert.Equal(0, (await Json(n, "/api" + e)).GetProperty("salao").GetArrayLength());
    }

    [Fact]
    public async Task O_salao_nao_passa_de_80_pecas_nem_com_envios_juntos()
    {
        var (n, e) = await site.Casal();
        string Varias(int q) => $"[{string.Join(',', Enumerable.Repeat("""{"tipo":"Bar","nome":"Bar"}""", q))}]";
        Assert.Equal("erro=muitos", await Pede(n, e + "/salao", new() { ["pecas"] = Varias(81) }));
        var r = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => Pede(n, e + "/salao", new() { ["pecas"] = Varias(30) })));
        Assert.Equal((2, 2), (r.Count(x => x == "aviso=salvo"), r.Count(x => x == "erro=muitos")));
        Assert.Equal(60, (await Json(n, "/api" + e)).GetProperty("salao").GetArrayLength());
    }

    [Fact]
    public async Task Duas_pessoas_trocam_de_lugar_e_o_envio_e_tudo_ou_nada()
    {
        var (n, e, _, p, m) = await Festa();
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", Lugares((p[0], m[0] + ":0"), (p[1], m[0] + ":1"))));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", Lugares((p[0], m[0] + ":1"), (p[1], m[0] + ":0"))));
        string[] antes = [m[0] + ":1", m[0] + ":0", ""];
        Assert.Equal(antes, await Sentados(n, e));

        foreach (var lugar in new[] { m[0] + ":0", m[0] + ":4", m[2] + ":0", Guid.NewGuid() + ":0" })   // ocupada, fora da mesa, na pista, mesa que não existe
            Assert.Equal("erro=lugar", await Pede(n, e + "/lugares", Lugares((p[0], m[1] + ":7"), (p[2], lugar))));
        Assert.Equal("erro=lugar", await Pede(n, e + "/lugares", Lugares((p[0], m[1] + ":7"), (p[2], m[1] + ":7"))));
        foreach (var ruim in new[] { "x", m[0], m[0] + ":-1", m[0] + ":1:2" }) Assert.Equal("erro=texto", await Pede(n, e + "/lugares", Lugares((p[2], ruim))));
        Assert.Equal("erro=texto", await Pede(n, e + "/lugares", []));
        Assert.Equal(antes, await Sentados(n, e));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", Lugares((p[0], ""), (p[2], m[0] + ":1"))));
        Assert.Equal(["", m[0] + ":0", m[0] + ":1"], await Sentados(n, e));
    }

    [Fact]
    public async Task Quem_nao_vai_libera_a_cadeira_pelos_dois_lados()
    {
        var (n, e, c, p, m) = await Festa();
        Para(await Mandar(n, e + "/lugares", Lugares((p[0], m[0] + ":0"), (p[1], m[0] + ":1"), (p[2], m[0] + ":2"))));
        await Responder(c[0], (p[0], "Vai"), (p[1], "NaoVai"));
        Assert.Equal([m[0] + ":0", "", m[0] + ":2"], await Sentados(n, e));
        var nice = S((await Json(n, "/api" + e)).GetProperty("convites")[1], "id");
        Para(await Mandar(n, $"{e}/convites/{nice}", new() { ["nome"] = "Nice", ["p_" + p[2]] = "Nice", ["r_" + p[2]] = "NaoVai" }));
        Assert.Equal([m[0] + ":0", "", ""], await Sentados(n, e));
        Assert.Equal("erro=lugar", await Pede(n, e + "/lugares", Lugares((p[2], m[0] + ":2"))));   // quem não vai não senta
    }

    [Fact]
    public async Task Tirar_lugares_ou_a_mesa_levanta_so_quem_nao_couber()
    {
        var (n, e, _, p, m) = await Festa();
        Para(await Mandar(n, e + "/lugares", Lugares((p[0], m[0] + ":0"), (p[1], m[0] + ":3"), (p[2], m[1] + ":7"))));
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/salao/{m[0]}", new() { ["lugares"] = "3" }));   // sobra cadeira: ele muda para a 1, na mesma mesa
        Assert.Equal([m[0] + ":0", m[0] + ":1", m[1] + ":7"], await Sentados(n, e));
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/salao/{m[0]}", new() { ["lugares"] = "1" }));
        Assert.Equal([m[0] + ":0", "", m[1] + ":7"], await Sentados(n, e));
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/salao/{m[1]}/excluir", []));
        Assert.Equal([m[0] + ":0", "", ""], await Sentados(n, e));
        Assert.Equal(2, (await Json(n, "/api" + e)).GetProperty("salao").GetArrayLength());
    }

    [Fact]
    public async Task O_convidado_escolhe_so_quando_pode_e_so_para_o_proprio_convite()
    {
        var (n, e, c, p, m) = await Festa();
        var dita = site.Abrir();
        Para(await Mandar(n, e + "/lugares", Lugares((p[2], m[0] + ":0"))));
        await Responder(c[0], (p[0], "Vai"), (p[1], "NaoVai"));
        Assert.Equal("erro=escolha", await Pede(dita, c[0] + "/lugares", Lugares((p[0], m[0] + ":1"))));
        Assert.Equal("erro=texto", await Pede(n, e + "/salao/regras", new() { ["escolher"] = "talvez" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/salao/regras", new() { ["escolher"] = "sim", ["nomes"] = "nao" }));

        Assert.Equal("aviso=salvo", await Pede(dita, c[0] + "/lugares", Lugares((p[0], m[0] + ":1"), (p[1], ""))));
        Assert.Equal("erro=lugar", await Pede(dita, c[0] + "/lugares", Lugares((p[0], m[0] + ":0"))));   // é da Nice
        Assert.Equal("erro=lugar", await Pede(dita, c[0] + "/lugares", Lugares((p[1], m[0] + ":2"))));   // disse que não vai
        Assert.Equal("erro=lugar", await Pede(dita, c[1] + "/lugares", Lugares((p[2], ""))));   // ainda não respondeu
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(dita, c[0] + "/lugares", Lugares((p[2], "")))).StatusCode);
        Assert.Equal([m[0] + ":1", "", m[0] + ":0"], await Sentados(n, e));

        Para(await Site(n, e, c[0].Split('/')[2], "2020-01-01"));
        Assert.Equal("erro=prazo", await Pede(dita, c[0] + "/lugares", Lugares((p[0], ""))));
    }

    [Fact]
    public async Task O_convidado_ve_o_salao_mas_nome_so_com_permissao_e_de_quem_confirmou()
    {
        var (n, e, c, p, m) = await Festa();
        Para(await Mandar(n, e + "/lugares", Lugares((p[0], m[0] + ":0"), (p[1], m[0] + ":1"), (p[2], m[1] + ":2"))));
        async Task<JsonElement> Ve(string convite) => await Json(site.Abrir(), "/api" + convite);
        static string[] Ocupadas(JsonElement d) => [.. d.GetProperty("salao").GetProperty("ocupadas").EnumerateArray().Select(o => $"{o.GetProperty("cadeira").GetInt32()}:{o.GetProperty("nome").GetString()}:{o.GetProperty("confirmada").GetBoolean()}").Order()];

        var d = await Ve(c[1]);
        Assert.Equal(["0::False", "1::False"], Ocupadas(d));   // só cadeiras de outros convites
        Assert.Equal((m[1], 2), (S(d.GetProperty("convite").GetProperty("pessoas")[0], "mesaId"), d.GetProperty("convite").GetProperty("pessoas")[0].GetProperty("cadeira").GetInt32()));
        Assert.Equal((3, false), (d.GetProperty("salao").GetProperty("pecas").GetArrayLength(), d.GetProperty("salao").GetProperty("escolher").GetBoolean()));

        await Responder(c[0], (p[0], "Vai"), (p[1], "Vai"));
        Assert.Equal(["0::True", "1::True"], Ocupadas(await Ve(c[1])));
        Para(await Mandar(n, e + "/salao/regras", new() { ["nomes"] = "sim" }));
        Assert.Equal(["0:Dita:True", "1:Osmar:True"], Ocupadas(await Ve(c[1])));
        Assert.Equal(["2::False"], Ocupadas(await Ve(c[0])));   // a Nice ainda não confirmou

        Assert.Equal(JsonValueKind.Null, (await Ve(c[0][..c[0].LastIndexOf('/')])).GetProperty("salao").ValueKind);   // sem código
        foreach (var mesa in m[..2]) Para(await Mandar(n, $"{e}/salao/{mesa}/excluir", []));
        Assert.Equal(JsonValueKind.Null, (await Ve(c[0])).GetProperty("salao").ValueKind);   // sobrou só a pista
    }

    [Fact]
    public async Task Um_casal_nao_ve_nem_mexe_no_salao_de_outro()
    {
        var (n, e, c, p, m) = await Festa();
        var (outra, dela, _, dela_p, _) = await Festa();
        Para(await Mandar(n, e + "/lugares", Lugares((p[0], m[0] + ":0"))));
        foreach (var rota in new[] { e + "/salao", $"{e}/salao/{m[0]}", $"{dela}/salao/{m[0]}", $"{e}/salao/{m[0]}/excluir", $"{dela}/salao/{m[0]}/excluir", e + "/salao/regras", e + "/lugares" })
            Assert.Equal(HttpStatusCode.NotFound, (await Mandar(outra, rota, new() { ["pecas"] = Pecas, ["x"] = "1", ["escolher"] = "sim", ["l_" + p[0]] = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(outra, dela + "/lugares", Lugares((p[0], "")))).StatusCode);
        Assert.Equal("erro=lugar", await Pede(outra, dela + "/lugares", Lugares((dela_p[0], m[0] + ":1"))));
        Assert.Equal(HttpStatusCode.Conflict, (await Mandar(outra, dela + "/salao", new() { ["pecas"] = Pecas, ["id"] = m[0] })).StatusCode);
        Assert.DoesNotContain(m[0], (await Json(outra, "/api" + dela)).GetRawText());
        Assert.Equal([m[0] + ":0", "", ""], await Sentados(n, e));
        Assert.Equal(-3.25m, (await Json(n, "/api" + e)).GetProperty("salao")[0].GetProperty("x").GetDecimal());
    }

    [Fact]
    public async Task Convidados_ao_mesmo_tempo_na_mesma_cadeira_so_um_senta()
    {
        var (n, e, c, p, m) = await Festa();
        await Responder(c[0], (p[0], "Vai"), (p[1], "Vai"));
        await Responder(c[1], (p[2], "Vai"));
        Para(await Mandar(n, e + "/salao/regras", new() { ["escolher"] = "sim" }));
        for (var i = 0; i < 4; i++)
        {
            var lugar = $"{m[1]}:{i}";
            var r = await Task.WhenAll(Pede(site.Abrir(), c[0] + "/lugares", Lugares((p[0], lugar))), Pede(site.Abrir(), c[1] + "/lugares", Lugares((p[2], lugar))), Pede(n, e + "/lugares", Lugares((p[1], lugar))));
            Assert.Equal((1, 2), (r.Count(x => x == "aviso=salvo"), r.Count(x => x == "erro=lugar")));
            Assert.Single(await Sentados(n, e), x => x == lugar);
        }
    }

    [Fact]
    public async Task Mesa_diminuida_e_resposta_mudada_junto_com_o_lugar_nao_deixam_cadeira_invalida()
    {
        var (n, e, c, p, m) = await Festa();
        for (var i = 0; i < 6; i++)
        {
            Para(await Mandar(n, $"{e}/salao/{m[0]}", new() { ["lugares"] = "4" }));
            await Responder(c[1], (p[2], "Vai"));
            await Task.WhenAll(Pede(n, $"{e}/salao/{m[0]}", new() { ["lugares"] = "2" }), Pede(n, e + "/lugares", Lugares((p[0], m[0] + ":3"))),
                Pede(n, e + "/lugares", Lugares((p[2], m[1] + ":5"))), Responder(c[1], (p[2], "NaoVai")));
            // Quem sentou antes de a mesa diminuir passa para uma cadeira que ficou; quem chegou depois não acha a cadeira.
            var ficou = await Sentados(n, e);
            Assert.Contains(ficou[0], new[] { "", m[0] + ":0", m[0] + ":1" });
            Assert.Equal(["", ""], ficou[1..]);
            Para(await Mandar(n, e + "/lugares", Lugares((p[0], ""))));
        }
    }

    [Fact]
    public async Task O_proprio_banco_recusa_cadeira_repetida_e_mesa_de_outro_casal()
    {
        var (n, e, _, p, m) = await Festa();
        var (_, _, _, _, alheia) = await Festa();
        Para(await Mandar(n, e + "/lugares", Lugares((p[0], m[0] + ":0"))));
        Task<string?> Forcar(string mesa, int? cadeira) => site.NoBanco(async db =>
        {
            var (pessoa, qual) = (Guid.Parse(p[2]), Guid.Parse(mesa));
            try { await db.Database.ExecuteSqlAsync($"update \"Convidados\" set \"MesaId\" = {qual}, \"Cadeira\" = {cadeira} where \"Id\" = {pessoa}"); return null; }
            catch (PostgresException x) { return x.SqlState; }
        });
        Assert.Equal(PostgresErrorCodes.UniqueViolation, await Forcar(m[0], 0));
        Assert.Equal(PostgresErrorCodes.ForeignKeyViolation, await Forcar(alheia[0], 0));
        Assert.Equal(PostgresErrorCodes.CheckViolation, await Forcar(m[0], null));
        // Apagar o casamento inteiro leva o salão junto, mesmo com gente sentada.
        var evento = Guid.Parse(e.Split('/')[2]);
        Assert.Equal(1, await site.NoBanco(db => db.Eventos.Where(x => x.Id == evento).ExecuteDeleteAsync()));
    }

    [Fact]
    public async Task Tela_antiga_nao_muda_o_salao_que_o_outro_ja_mudou()
    {
        var (n, e, _, p, m) = await Festa();
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", Lugares((p[0], $"{m[0]}:0"))));
        var antigo = Lugares((p[0], $"{m[0]}:2")); antigo["de_" + p[0]] = "";
        Assert.Equal("erro=lugar", await Pede(n, e + "/lugares", antigo));
        var todos = Lugares((p[0], $"{m[0]}:1")); todos["emPe"] = "sim";
        Assert.Equal("erro=lugar", await Pede(n, e + "/lugares", todos));
        var certo = Lugares((p[0], $"{m[0]}:2")); certo["de_" + p[0]] = $"{m[0]}:0";
        for (var i = 0; i < 2; i++) Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", new(certo)));   // o mesmo toque duas vezes
        Assert.Equal($"{m[0]}:2", (await Sentados(n, e))[0]);
    }

    [Theory]
    [InlineData("Vó Dita Reis", "Vó Dita")]
    [InlineData("Dona\tCida", "Dona Cida")]
    [InlineData("Lia Souza", "Lia")]
    [InlineData("Vó", "Vó")]
    public void O_nome_curto_respeita_o_tratamento(string nome, string curto) => Assert.Equal(curto, Plataforma.Web.Rotas.RotasDoConvidado.PrimeiroNome(nome));
}
