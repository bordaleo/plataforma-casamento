using System.Net;
using System.Text.Json;

namespace Plataforma.Testes;

/// <summary>Os dados em JSON que o painel em React usa, e os envios por /api.</summary>
[Collection("site")]
public class PainelNovo(Site site)
{
    internal static async Task<JsonElement> Json(Navegador n, string caminho) =>
        JsonDocument.Parse(await n.Http.GetStringAsync(caminho)).RootElement;

    internal static async Task<HttpResponseMessage> Mandar(Navegador n, string caminho, Dictionary<string, string> campos)
    {
        campos["__RequestVerificationToken"] = (await Json(n, "/api/eu")).GetProperty("token").GetString()!;
        return await n.Http.PostAsync("/api" + caminho, new FormUrlEncodedContent(campos));
    }

    internal static string Para(HttpResponseMessage r)
    {
        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        Assert.Null(r.Headers.Location);
        return r.Headers.GetValues("X-Para").Single();
    }

    [Fact]
    public async Task Da_conta_nova_ao_painel_so_pela_api()
    {
        var n = site.Abrir();
        Assert.False((await Json(n, "/api/eu")).TryGetProperty("nome", out _));
        Assert.Equal("/painel", Para(await Mandar(n, "/conta/criar", new() { ["nome"] = "Lia", ["email"] = $"{Guid.NewGuid():N}@exemplo.test", ["senha"] = "uma frase boa", ["voltar"] = "/painel" })));
        var e = Para(await Mandar(n, "/eventos", new() { ["nome"] = "Lia e Rui", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "38.000" }));
        Assert.Contains("novo=", Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "2.500,55", ["data"] = "2026-01-01" })));
        var item = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "900", ["unidades"] = "3", ["minimo"] = "1", ["nomes"] = "Vó Dita\nTio Jorge" })).Split('?')[0];
        Para(await Mandar(n, item + "/contrato", new() { ["valor"] = "1.000", ["entrada"] = "100", ["parcelas"] = "7", ["primeira"] = "2027-01-31" }));

        var d = await Json(n, "/api" + e);
        Assert.Equal(3_800_000, d.GetProperty("evento").GetProperty("meta").GetInt64());
        Assert.Equal(250_055, d.GetProperty("aportes")[0].GetProperty("valor").GetInt64());
        var i = d.GetProperty("itens")[0];
        Assert.Equal(100_000, i.GetProperty("contratado").GetInt64());
        Assert.Equal("Vó Dita", i.GetProperty("nomes")[0].GetString());
        Assert.Equal(100_000, i.GetProperty("parcelas").EnumerateArray().Sum(p => p.GetProperty("valor").GetInt64()));
        Assert.Equal("2027-01-31", i.GetProperty("parcelas")[0].GetProperty("vencimento").GetString());
    }

    [Fact]
    public async Task Erro_de_campo_volta_no_cabecalho()
    {
        var (n, e) = await site.Casal();
        Assert.Contains("erro=valor", Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "-5", ["data"] = "2026-01-01" })));
    }

    [Fact]
    public async Task Quem_nao_entrou_recebe_401_e_outro_casal_404()
    {
        var (_, e) = await site.Casal("Dona");
        var (intruso, _) = await site.Casal("Intruso");
        Assert.Equal(HttpStatusCode.Unauthorized, (await site.Abrir().Http.GetAsync("/api" + e)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await intruso.Http.GetAsync("/api" + e)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(intruso, e + "/aportes", new() { ["quem"] = "x", ["valor"] = "10", ["data"] = "2026-01-01" })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Mandar(site.Abrir(), e + "/aportes", new() { ["quem"] = "x", ["valor"] = "10", ["data"] = "2026-01-01" })).StatusCode);
        var meus = (await Json(intruso, "/api/eu")).GetProperty("eventos");
        Assert.Equal(1, meus.GetArrayLength());
    }

    [Fact]
    public async Task O_mesmo_envio_repetido_grava_uma_vez_so()
    {
        var (dona, e) = await site.Casal("Dona");
        var (outro, dele) = await site.Casal("Outro");
        var id = Guid.NewGuid().ToString();
        Dictionary<string, string> Campos() => new() { ["id"] = id, ["quem"] = "Lia", ["valor"] = "10", ["data"] = "2026-01-01" };
        Para(await Mandar(dona, e + "/aportes", Campos()));
        Para(await Mandar(dona, e + "/aportes", Campos()));
        Assert.Equal(1, (await Json(dona, "/api" + e)).GetProperty("aportes").GetArrayLength());
        Assert.Equal(HttpStatusCode.Conflict, (await Mandar(outro, dele + "/aportes", Campos())).StatusCode);
        Assert.Equal(0, (await Json(outro, "/api" + dele)).GetProperty("aportes").GetArrayLength());
    }

    [Fact]
    public async Task Convite_pela_api_mostra_quem_chamou_e_vale_uma_vez()
    {
        var (dona, e) = await site.Casal("Dona");
        var convite = "/convite/" + (await Json(dona, "/api" + e)).GetProperty("evento").GetProperty("convite").GetString();
        Assert.Equal(HttpStatusCode.Unauthorized, (await site.Abrir().Http.GetAsync("/api" + convite)).StatusCode);
        var par = site.Abrir();
        Assert.Equal(convite, Para(await Mandar(par, "/conta/criar", new() { ["nome"] = "Par", ["email"] = $"{Guid.NewGuid():N}@exemplo.test", ["senha"] = "uma frase boa", ["voltar"] = convite })));
        Assert.Equal("Dona", (await Json(par, "/api" + convite)).GetProperty("quem").GetString());
        Assert.StartsWith(e, Para(await Mandar(par, convite, [])));
        Assert.Equal(2, (await Json(par, "/api" + e)).GetProperty("evento").GetProperty("pessoas").GetArrayLength());
        Assert.Equal(HttpStatusCode.NotFound, (await dona.Http.GetAsync("/api" + convite)).StatusCode);
    }

    [Fact]
    public async Task Envio_sem_codigo_de_seguranca_e_recusado()
    {
        var (n, e) = await site.Casal();
        var r = await n.Http.PostAsync("/api" + e + "/aportes", new FormUrlEncodedContent(new Dictionary<string, string> { ["quem"] = "x", ["valor"] = "10", ["data"] = "2026-01-01" }));
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(0, (await Json(n, "/api" + e)).GetProperty("aportes").GetArrayLength());
    }
}
