using System.Text.Json;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Registrar um pagamento de uma vez: à vista ou parcelado, por onde, com juros, e o que já foi pago.</summary>
[Collection("site")]
public class ComoPaga(Site site)
{
    private static string Lista(params (long Centavos, string Vence, bool Pago, bool PorFora)[] l) => JsonSerializer.Serialize(l.Select(p => new { centavos = p.Centavos, vence = p.Vence, pago = p.Pago, porFora = p.PorFora }));
    private async Task<(Navegador N, string E, string Item)> ComItem()
    {
        var (n, e) = await site.Casal();
        return (n, e, Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "DJ", ["previsto"] = "300" })).Split('?')[0]);
    }
    private static async Task<JsonElement> Lido(Navegador n, string e) => (await Json(n, "/api" + e)).GetProperty("itens")[0];

    [Fact]
    public async Task Parcelado_no_cartao_com_juros_guarda_tudo_o_que_foi_dito()
    {
        var (n, e, item) = await ComItem();
        var envio = new Dictionary<string, string> { ["lista"] = Lista((10_050, "2026-01-10", true, false), (10_050, "2089-02-10", false, false), (10_000, "2089-03-15", false, false)), ["forma"] = "Cartao", ["avista"] = "280", ["pagasAntes"] = "0" };
        Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato", new(envio))));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato", new(envio))));   // o mesmo envio de novo
        var i = await Lido(n, e);
        Assert.Equal((30_100, "Cartao", 28_000), (i.GetProperty("contratado").GetInt64(), i.GetProperty("forma").GetString(), i.GetProperty("aVista").GetInt64()));
        var p = i.GetProperty("parcelas").EnumerateArray().ToList();
        Assert.Equal(["2026-01-10", "2089-02-10", "2089-03-15"], p.Select(x => x.GetProperty("vencimento").GetString()));
        Assert.Equal("2026-01-10", p[0].GetProperty("pagoEm").GetString());
        Assert.Equal(JsonValueKind.Null, p[1].GetProperty("pagoEm").ValueKind);
    }

    [Fact]
    public async Task Janela_velha_nao_apaga_o_pagamento_que_o_outro_marcou()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((30_000, "2089-01-10", false, false)), ["pagasAntes"] = "0" }));
        var parcela = (await Lido(n, e)).GetProperty("parcelas")[0].GetProperty("id").GetString();
        Para(await Mandar(n, $"{e}/parcelas/{parcela}", new() { ["pago"] = "sim", ["voltar"] = "/painel" }));
        Assert.Contains("erro=mudoupagamento", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((29_000, "2089-01-10", false, false)), ["pagasAntes"] = "0" })));
        Assert.Contains("erro=pago", Para(await Mandar(n, item + "/contrato/excluir", new())));
        Assert.Equal(30_000, (await Lido(n, e)).GetProperty("contratado").GetInt64());
        Para(await Mandar(n, $"{e}/parcelas/{parcela}", new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato/excluir", new())));
        var i = await Lido(n, e);
        Assert.Equal((JsonValueKind.Null, 0), (i.GetProperty("contratado").ValueKind, i.GetProperty("parcelas").GetArrayLength()));
    }

    [Fact]
    public async Task O_que_foi_pago_por_fora_nao_sai_do_dinheiro_guardado()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "1.000", ["data"] = "2026-01-01" }));
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((20_000, "2026-01-10", true, true), (10_000, "2026-01-10", true, false)), ["forma"] = "Pix", ["pagasAntes"] = "0" }));
        Assert.Equal([true, false], (await Lido(n, e)).GetProperty("parcelas").EnumerateArray().Select(p => p.GetProperty("porFora").GetBoolean()));
        // No banco ficaram R$ 900: conferir esse saldo não cria movimento nenhum.
        Para(await Mandar(n, e + "/saldo", new() { ["saldo"] = "900", ["foi"] = "Retirada", ["quem"] = "Lia", ["id"] = Guid.NewGuid().ToString() }));
        Assert.Equal(1, (await Json(n, "/api" + e)).GetProperty("aportes").GetArrayLength());
    }

    [Fact]
    public async Task Desmarcar_e_desfazer_devolve_o_dia_e_de_onde_saiu()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = """[{"centavos":30000,"vence":"2089-01-10","pago":true,"porFora":true,"pagoEm":"2026-01-05"}]""", ["pagasAntes"] = "0" }));
        var p = (await Lido(n, e)).GetProperty("parcelas")[0];
        Assert.Equal(("2089-01-10", "2026-01-05", true), (p.GetProperty("vencimento").GetString(), p.GetProperty("pagoEm").GetString(), p.GetProperty("porFora").GetBoolean()));
        var rota = $"{e}/parcelas/{p.GetProperty("id").GetString()}";
        Para(await Mandar(n, rota, new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Para(await Mandar(n, rota, new() { ["pago"] = "sim", ["pagoEm"] = "2026-01-05", ["voltar"] = "/painel" }));
        p = (await Lido(n, e)).GetProperty("parcelas")[0];
        Assert.Equal(("2026-01-05", true), (p.GetProperty("pagoEm").GetString(), p.GetProperty("porFora").GetBoolean()));
    }

    [Theory]
    [InlineData("x")]
    [InlineData("[]")]
    [InlineData("[null]")]
    [InlineData("""[{"centavos":0,"vence":"2027-01-01"}]""")]
    [InlineData("""[{"centavos":100,"vence":"31/12"}]""")]
    [InlineData("""[{"centavos":-5,"vence":"2027-01-01"},{"centavos":100,"vence":"2027-01-01"}]""")]
    public async Task Lista_estranha_e_recusada(string lista)
    {
        var (n, _, item) = await ComItem();
        Assert.Contains("erro=parcelas", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = lista, ["pagasAntes"] = "0" })));
        Assert.Contains("erro=texto", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((100, "2027-01-01", false, false)), ["forma"] = "1", ["pagasAntes"] = "0" })));
    }
}
