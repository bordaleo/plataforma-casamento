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
        campos["__RequestVerificationToken"] = await n.Token();
        return await n.Http.PostAsync("/api" + caminho, new FormUrlEncodedContent(campos));
    }

    internal static string Para(HttpResponseMessage r)
    {
        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        Assert.Null(r.Headers.Location);
        return r.Headers.GetValues("X-Para").Single();
    }

    /// <summary>Os campos que a janela de pagamento manda: a entrada e as parcelas mensais, uma a uma, e o que ela estava vendo (`antes`, vazio sem contrato).</summary>
    internal static Dictionary<string, string> Plano(decimal valor, decimal entrada, int vezes, string primeira, string antes = "") => new()
    {
        ["lista"] = JsonSerializer.Serialize(Plataforma.Nucleo.Contrato.Pagamentos(valor, entrada, vezes, DateOnly.Parse(primeira)).Select(p => new { centavos = (long)(p.Valor * 100), vence = p.Vencimento.ToString("yyyy-MM-dd"), pago = false })),
        ["antes"] = antes,
    };

    [Fact]
    public async Task Da_conta_nova_ao_painel_so_pela_api()
    {
        var n = site.Abrir();
        Assert.False((await Json(n, "/api/eu")).TryGetProperty("nome", out _));
        var email = $"{Guid.NewGuid():N}@exemplo.test";
        Assert.Equal("/confirmar-email?voltar=%2Fpainel&aviso=codigo", Para(await Mandar(n, "/conta/criar", new() { ["nome"] = "Lia", ["email"] = email, ["senha"] = "uma frase boa", ["voltar"] = "/painel" })));
        Assert.Equal("/painel", Para(await Mandar(n, "/conta/confirmar", new() { ["codigo"] = (await site.Codigos(email))[0], ["voltar"] = "/painel" })));
        var e = Para(await Mandar(n, "/eventos", new() { ["nome"] = "Lia e Rui", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "38.000" }));
        Assert.Contains("novo=", Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "2.500,55", ["data"] = "2026-01-01" })));
        var item = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "900", ["unidades"] = "3", ["minimo"] = "1", ["nomes"] = "Vó Dita\nTio Jorge" })).Split('?')[0];
        Para(await Mandar(n, item + "/contrato", Plano(1000, 100, 7, "2027-01-31")));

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
    public async Task Repetir_o_comeco_nao_cria_outro_casamento_e_o_id_de_outro_casal_nao_serve()
    {
        var (n, _) = await site.Casal("Lia");
        var antes = (await Json(n, "/api/eu")).GetProperty("eventos").GetArrayLength();
        var id = Guid.NewGuid().ToString();
        Dictionary<string, string> Campos() => new() { ["id"] = id, ["nome"] = "Lia e Rui", ["tipo"] = "Casamento", ["meta"] = "1.000" };
        for (var i = 0; i < 2; i++) Assert.Equal("/e/" + id, Para(await Mandar(n, "/eventos", Campos())));
        Assert.Equal(antes + 1, (await Json(n, "/api/eu")).GetProperty("eventos").GetArrayLength());
        var (outro, _) = await site.Casal("Outro");
        Assert.Equal(HttpStatusCode.Conflict, (await Mandar(outro, "/eventos", Campos())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await outro.Http.GetAsync("/api/e/" + id)).StatusCode);
    }

    [Fact]
    public async Task O_contato_do_fornecedor_fica_ja_na_criacao()
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "DJ", ["previsto"] = "900", ["fornecedor"] = "Som", ["contato"] = "Ana, 11 90000-0000" }));
        var i = (await Json(n, "/api" + e)).GetProperty("itens")[0];
        Assert.Equal(("Som", "Ana, 11 90000-0000"), (i.GetProperty("fornecedor").GetString(), i.GetProperty("contato").GetString()));
    }

    [Fact]
    public async Task Convite_pela_api_mostra_quem_chamou_e_vale_uma_vez()
    {
        var (dona, e) = await site.Casal("Dona");
        var convite = "/convite/" + (await Json(dona, "/api" + e)).GetProperty("evento").GetProperty("convite").GetString();
        Assert.Equal(HttpStatusCode.Unauthorized, (await site.Abrir().Http.GetAsync("/api" + convite)).StatusCode);
        var par = site.Abrir();
        var email = $"{Guid.NewGuid():N}@exemplo.test";
        Assert.Equal("/confirmar-email?voltar=" + Uri.EscapeDataString(convite) + "&aviso=codigo", Para(await Mandar(par, "/conta/criar", new() { ["nome"] = "Par", ["email"] = email, ["senha"] = "uma frase boa", ["voltar"] = convite })));
        Assert.Equal(convite, Para(await Mandar(par, "/conta/confirmar", new() { ["codigo"] = (await site.Codigos(email))[0], ["voltar"] = convite })));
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

    [Fact]
    public async Task O_mesmo_envio_com_o_valor_corrigido_grava_o_corrigido()
    {
        var (n, e) = await site.Casal();
        var (a, i) = (Guid.NewGuid().ToString(), Guid.NewGuid().ToString());
        foreach (var v in new[] { "100", "1.000" })
        {
            Para(await Mandar(n, e + "/aportes", new() { ["id"] = a, ["quem"] = "Lia", ["valor"] = v, ["data"] = "2026-01-01" }));
            Para(await Mandar(n, e + "/orcamento", new() { ["id"] = i, ["categoria"] = "Festa", ["descricao"] = "DJ", ["previsto"] = v }));
        }
        var d = await Json(n, "/api" + e);
        Assert.Equal((1, 100_000), (d.GetProperty("aportes").GetArrayLength(), d.GetProperty("aportes")[0].GetProperty("valor").GetInt64()));
        Assert.Equal((1, 100_000), (d.GetProperty("itens").GetArrayLength(), d.GetProperty("itens")[0].GetProperty("previsto").GetInt64()));
    }

    [Fact]
    public async Task O_contrato_por_pessoa_guarda_para_quantas_foi_fechado()
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "Ana, Bia\nCaio, Davi" }));
        var item = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["porPessoa"] = "400" })).Split('?')[0];
        async Task<JsonElement> Contratar(string? pessoas, string antes, string vence = "2027-01-31")
        {
            var campos = Plano(1600, 0, 1, vence, antes);
            if (pessoas is not null) campos["pessoas"] = pessoas;
            Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato", campos)));
            return (await Json(n, "/api" + e)).GetProperty("itens")[0];
        }
        Assert.Equal(JsonValueKind.Null, (await Contratar(null, "")).GetProperty("contratadas").ValueKind);   // sem resposta, não adivinha
        await Contratar("4", "160000|||;160000,2027-01-31,,");
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "Eva, Fabio" }));
        var i = (await Json(n, "/api" + e)).GetProperty("itens")[0];
        Assert.Equal((4, 6), (i.GetProperty("contratadas").GetInt32(), i.GetProperty("unidades").GetInt32()));
        i = await Contratar(null, "160000|||4;160000,2027-01-31,,", "2027-02-28");
        Assert.Equal((4, "2027-02-28"), (i.GetProperty("contratadas").GetInt32(), i.GetProperty("parcelas")[0].GetProperty("vencimento").GetString()));   // trocar só as parcelas não muda o número
        var parcela = S(i = (await Json(n, "/api" + e)).GetProperty("itens")[0]);
        Para(await Mandar(n, $"{e}/parcelas/{parcela}", new() { ["pago"] = "sim", ["voltar"] = "/painel" }));
        Para(await Mandar(n, item + "/pessoas", new() { ["pessoas"] = "6" }));
        Assert.Equal(6, (await Json(n, "/api" + e)).GetProperty("itens")[0].GetProperty("contratadas").GetInt32());
        Assert.Contains("erro=quantidade", Para(await Mandar(n, item + "/pessoas", new() { ["pessoas"] = "0" })));
        static string S(JsonElement x) => x.GetProperty("parcelas")[0].GetProperty("id").GetString()!;
    }
}
