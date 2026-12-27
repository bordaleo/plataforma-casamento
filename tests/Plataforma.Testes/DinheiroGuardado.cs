using System.Text.Json;
using Plataforma.Web.Servicos;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Onde o dinheiro está, quanto combinaram por mês e a conferência do saldo com o do banco.</summary>
[Collection("site")]
public class DinheiroGuardado(Site site)
{
    private static long Soma(JsonElement d) => d.GetProperty("aportes").EnumerateArray().Sum(a => a.GetProperty("valor").GetInt64());
    private static Dictionary<string, string> Saldo(string valor, string foi) => new() { ["saldo"] = valor, ["foi"] = foi, ["quem"] = "Os dois", ["id"] = Guid.NewGuid().ToString() };

    [Fact]
    public async Task Saldo_conferido_vira_rendimento_ou_retirada_e_nunca_entra_duas_vezes()
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "1.000", ["data"] = "2026-01-01", ["tipo"] = "Inicial" }));
        var envio = Saldo("1.012,34", "Rendimento");
        Para(await Mandar(n, e + "/saldo", new(envio)));
        Para(await Mandar(n, e + "/saldo", new(envio)));   // o mesmo envio de novo
        Para(await Mandar(n, e + "/saldo", Saldo("1.012,34", "Rendimento")));   // nada mudou no banco
        var d = await Json(n, "/api" + e);
        Assert.Equal(101_234, Soma(d));
        Assert.Equal(["Rendimento", "Inicial"], d.GetProperty("aportes").EnumerateArray().Select(a => a.GetProperty("tipo").GetString()));
        Assert.NotEqual(JsonValueKind.Null, d.GetProperty("evento").GetProperty("conferidoEm").ValueKind);

        Assert.Contains("erro=saldo", Para(await Mandar(n, e + "/saldo", Saldo("900", "Rendimento"))));   // saldo menor não é rendimento
        Assert.Contains("erro=saldo", Para(await Mandar(n, e + "/saldo", Saldo("2.000", "Retirada"))));
        Assert.Contains("erro=valor", Para(await Mandar(n, e + "/saldo", Saldo("", "Retirada"))));
        Para(await Mandar(n, e + "/saldo", Saldo("0", "Retirada")));
        Assert.Equal(0, Soma(await Json(n, "/api" + e)));
    }

    [Fact]
    public async Task Saldo_conferido_ao_mesmo_tempo_pelos_dois_entra_uma_vez()
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "1.000", ["data"] = "2026-01-01" }));
        await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => Mandar(n, e + "/saldo", Saldo("1.050", "Rendimento"))));
        Assert.Equal(105_000, Soma(await Json(n, "/api" + e)));
    }

    [Fact]
    public async Task Parcela_paga_ja_saiu_do_saldo()
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "1.000", ["data"] = "2026-01-01" }));
        var item = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "DJ", ["previsto"] = "300" })).Split('?')[0];
        Para(await Mandar(n, item + "/contrato", new() { ["valor"] = "300", ["entrada"] = "0", ["parcelas"] = "1", ["primeira"] = "2027-01-31" }));
        var parcela = (await Json(n, "/api" + e)).GetProperty("itens")[0].GetProperty("parcelas")[0].GetProperty("id").GetString();
        Para(await Mandar(n, $"{e}/parcelas/{parcela}", new() { ["pago"] = "sim", ["voltar"] = "/painel" }));
        Para(await Mandar(n, e + "/saldo", Saldo("705", "Rendimento")));
        Assert.Equal(100_500, Soma(await Json(n, "/api" + e)));
    }

    [Fact]
    public async Task Combinado_do_mes_e_lugar_do_dinheiro_ficam_guardados()
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/guardar", new() { ["porMes"] = "1.500", ["onde"] = "Caixinha do banco", ["rende"] = "Cdi", ["porcento"] = "102,5" }));
        var v = (await Json(n, "/api" + e)).GetProperty("evento");
        Assert.Equal((150_000, "Caixinha do banco", "Cdi", 102.5m), (v.GetProperty("porMes").GetInt64(), v.GetProperty("ondeGuarda").GetString(), v.GetProperty("rende").GetString(), v.GetProperty("porcentoDoCdi").GetDecimal()));
        Assert.Contains("erro=porcento", Para(await Mandar(n, e + "/guardar", new() { ["porMes"] = "1", ["rende"] = "Cdi", ["porcento"] = "900" })));
        Assert.Contains("erro=texto", Para(await Mandar(n, e + "/guardar", new() { ["porMes"] = "1", ["rende"] = "2" })));
    }

    [Fact]
    public void Taxa_do_Banco_Central_e_lida_e_absurdo_e_recusado()
    {
        Assert.Equal((13.65m, new DateOnly(2026, 12, 23)), Taxas.Ler("""[{"data":"23/12/2026","valor":"13.65"}]"""));
        Assert.Throws<FormatException>(() => Taxas.Ler("""[{"data":"23/12/2026","valor":"1365"}]"""));
        foreach (var estranha in new[] { "[]", "{}", "nada", """[{"data":"23/12/2026","valor":null}]""", """[{"data":"23/12/2026","valor":"99999999999999999999999999999999"}]""" })
            Assert.ThrowsAny<Exception>(() => Taxas.Ler(estranha));
    }

    [Theory]
    [InlineData("Rendimento")]
    [InlineData("Retirada")]   // a tela já tinha se atualizado com o primeiro envio
    public async Task Conferencia_repetida_com_o_saldo_corrigido_acerta_a_primeira(string foi)
    {
        var (n, e) = await site.Casal();
        Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "1.000", ["data"] = "2026-01-01", ["tipo"] = "Inicial" }));
        var envio = Saldo("1.500", "Rendimento");
        Para(await Mandar(n, e + "/saldo", new(envio)));
        (envio["saldo"], envio["foi"]) = ("1.050", foi);
        Assert.DoesNotContain("erro", Para(await Mandar(n, e + "/saldo", new(envio))));
        var d = await Json(n, "/api" + e);
        Assert.Equal((105_000, 2), (Soma(d), d.GetProperty("aportes").GetArrayLength()));
        envio["foi"] = "Guardado";   // a mesma diferença, com a origem corrigida
        Para(await Mandar(n, e + "/saldo", new(envio)));
        Assert.Equal("Guardado", (await Json(n, "/api" + e)).GetProperty("aportes")[0].GetProperty("tipo").GetString());
    }

    [Fact]
    public async Task Quando_o_Banco_Central_diz_que_nada_mudou_pede_de_outro_jeito()
    {
        using var http = new HttpClient(new Preso()) { BaseAddress = new("http://banco.test/") };
        Assert.Equal((13.65m, new DateOnly(2026, 12, 23)), await Taxas.Buscar(http, 4389, default));
    }

    /// <summary>Um endereço preso em 304, como o de verdade em 27/12/2026; o seguinte responde com dois dias.</summary>
    private sealed class Preso : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct) => Task.FromResult(r.RequestUri!.AbsolutePath.EndsWith("/1")
            ? new HttpResponseMessage(System.Net.HttpStatusCode.NotModified)
            : new HttpResponseMessage { Content = new StringContent("""[{"data":"22/12/2026","valor":"13.60"},{"data":"23/12/2026","valor":"13.65"}]""") });
    }
}
