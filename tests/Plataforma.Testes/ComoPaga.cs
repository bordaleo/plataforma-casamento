using System.ComponentModel;
using System.Diagnostics;
using System.Text;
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
        var envio = new Dictionary<string, string> { ["lista"] = Lista((10_050, "2026-01-10", true, false), (10_050, "2089-02-10", false, false), (10_000, "2089-03-15", false, false)), ["forma"] = "Cartao", ["avista"] = "280" };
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
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((30_000, "2089-01-10", false, false)) }));
        var parcela = (await Lido(n, e)).GetProperty("parcelas")[0].GetProperty("id").GetString();
        Para(await Mandar(n, $"{e}/parcelas/{parcela}", new() { ["pago"] = "sim", ["voltar"] = "/painel" }));
        Assert.Contains("erro=mudoupagamento", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((29_000, "2089-01-10", false, false)) })));
        Assert.Contains("erro=pago", Para(await Mandar(n, item + "/contrato/excluir", new())));
        Assert.Equal(30_000, (await Lido(n, e)).GetProperty("contratado").GetInt64());
        Para(await Mandar(n, $"{e}/parcelas/{parcela}", new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Assert.Contains("erro=mudoupagamento", Para(await Mandar(n, item + "/contrato/excluir", new())));   // a janela não viu este contrato
        Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato/excluir", new() { ["antes"] = "30000|||;30000,2089-01-10,," })));
        var i = await Lido(n, e);
        Assert.Equal((JsonValueKind.Null, 0), (i.GetProperty("contratado").ValueKind, i.GetProperty("parcelas").GetArrayLength()));
    }

    [Fact]
    public async Task O_que_foi_pago_por_fora_nao_sai_do_dinheiro_guardado()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "1.000", ["data"] = "2026-01-01" }));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((20_000, "2026-01-10", true, true), (10_000, "2026-01-10", true, false)), ["forma"] = "Pix" })));
        Assert.Equal([true, false], (await Lido(n, e)).GetProperty("parcelas").EnumerateArray().Select(p => p.GetProperty("porFora").GetBoolean()));
        // No banco ficaram R$ 900: conferir esse saldo não cria movimento nenhum.
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/saldo", new() { ["saldo"] = "900", ["foi"] = "Retirada", ["quem"] = "Lia", ["id"] = Guid.NewGuid().ToString() })));
        Assert.Equal(1, (await Json(n, "/api" + e)).GetProperty("aportes").GetArrayLength());
    }

    [Fact]
    public async Task Desmarcar_e_desfazer_devolve_o_dia_e_de_onde_saiu()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = """[{"centavos":30000,"vence":"2089-01-10","pago":true,"porFora":true,"pagoEm":"2026-01-05"}]""" }));
        var p = (await Lido(n, e)).GetProperty("parcelas")[0];
        Assert.Equal(("2089-01-10", "2026-01-05", true), (p.GetProperty("vencimento").GetString(), p.GetProperty("pagoEm").GetString(), p.GetProperty("porFora").GetBoolean()));
        var rota = $"{e}/parcelas/{p.GetProperty("id").GetString()}";
        Para(await Mandar(n, rota, new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Para(await Mandar(n, rota, new() { ["pago"] = "sim", ["pagoEm"] = "2026-01-05", ["voltar"] = "/painel" }));
        p = (await Lido(n, e)).GetProperty("parcelas")[0];
        Assert.Equal(("2026-01-05", true), (p.GetProperty("pagoEm").GetString(), p.GetProperty("porFora").GetBoolean()));
    }

    [Fact]
    public async Task O_que_agora_saiu_do_banco_deixa_de_contar_como_pago_por_fora()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = """[{"centavos":30000,"vence":"2089-01-10","pago":true,"porFora":true,"pagoEm":"2026-01-05"}]""" }));
        var rota = $"{e}/parcelas/{(await Lido(n, e)).GetProperty("parcelas")[0].GetProperty("id").GetString()}";
        async Task<(bool Paga, bool PorFora)> Ficou() { var p = (await Lido(n, e)).GetProperty("parcelas")[0]; return (p.GetProperty("pagoEm").ValueKind != JsonValueKind.Null, p.GetProperty("porFora").GetBoolean()); }
        Para(await Mandar(n, rota, new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Assert.Equal((false, true), await Ficou());   // em aberto, ainda guarda a origem antiga
        Para(await Mandar(n, rota, new() { ["pago"] = "sim", ["porFora"] = "nao", ["voltar"] = "/painel" }));
        Assert.Equal((true, false), await Ficou());
    }

    [Fact]
    public async Task So_com_o_total_e_as_vezes_o_plano_nao_muda()
    {
        var (n, e, item) = await ComItem();
        Dictionary<string, string> Velho() => new() { ["valor"] = "500", ["entrada"] = "0", ["parcelas"] = "2", ["primeira"] = "2089-01-31" };
        Assert.Contains("erro=parcelas", Para(await Mandar(n, item + "/contrato", Velho())));
        Assert.Equal(JsonValueKind.Null, (await Lido(n, e)).GetProperty("contratado").ValueKind);
        Assert.Contains("aviso=salvo", Para(await Mandar(n, item + "/contrato", Plano(300, 0, 1, "2089-01-10"))));
        Assert.Contains("erro=parcelas", Para(await Mandar(n, item + "/contrato", Velho())));
        var i = await Lido(n, e);
        Assert.Equal((30_000, 1), (i.GetProperty("contratado").GetInt64(), i.GetProperty("parcelas").GetArrayLength()));
    }

    /// <summary>O retrato que a tela monta com este item: o `retratoDe` do pagamento.js de verdade, rodado no node.</summary>
    private static async Task<string> RetratoDaTela(JsonElement item)
    {
        string? js = null;
        for (var pasta = new DirectoryInfo(AppContext.BaseDirectory); pasta is not null && js is null; pasta = pasta.Parent)
            if (Path.Combine(pasta.FullName, "web", "src", "lib", "pagamento.js") is var achado && File.Exists(achado)) js = achado;
        Assert.True(js is not null, $"Não achei web/src/lib/pagamento.js subindo a partir de {AppContext.BaseDirectory}. Este teste compara o servidor com a tela e precisa dele.");
        var pedido = new ProcessStartInfo("node") { RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
        foreach (var a in new[] { "--input-type=module", "-e", $"import {{ retratoDe }} from {JsonSerializer.Serialize(new Uri(js).AbsoluteUri)}; process.stdout.write(retratoDe({item.GetRawText()}))" }) pedido.ArgumentList.Add(a);
        Process p;
        try { p = Process.Start(pedido)!; }
        catch (Win32Exception x) { throw new InvalidOperationException("Este teste precisa do node instalado e no caminho (PATH).", x); }
        using (p)
        {
            var (saida, erro) = (p.StandardOutput.ReadToEndAsync(), p.StandardError.ReadToEndAsync());
            await p.WaitForExitAsync();
            Assert.True(p.ExitCode == 0, $"O node não montou o retrato: {await erro}");
            return await saida;
        }
    }

    [Fact]
    public async Task O_retrato_da_tela_e_o_do_servidor_sao_iguais()
    {
        var (n, e) = await site.Casal();
        var item = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "", ["porPessoa"] = "160,50" })).Split('?')[0];
        static string Tres(long primeira) => Parcelas(
            new { centavos = primeira, vence = "2026-03-01", pago = true, porFora = true, pagoEm = "2026-02-03" },
            new { centavos = 70_001, vence = "2089-01-31", pago = false },
            new { centavos = 5, vence = "2026-01-01", pago = true, pagoEm = "2026-01-02" });
        async Task Salva(long primeira, string pessoas, string forma, string avista)
        {
            var retrato = await RetratoDaTela(await Lido(n, e));
            Assert.True(Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Tres(primeira), ["antes"] = retrato, ["pessoas"] = pessoas, ["forma"] = forma, ["avista"] = avista })).Contains("aviso=salvo"), $"O servidor recusou o retrato da tela: {retrato}");
            Assert.Equal(primeira + 70_006, (await Lido(n, e)).GetProperty("contratado").GetInt64());
        }
        await Salva(12_345, "80", "Cartao", "600,10");   // sem contrato ainda: o retrato é vazio
        await Salva(12_346, "81", "Pix", "600,10");
        await Salva(12_347, "81", "", "");
        await Salva(12_348, "81", "Pix", "");   // o retrato sem forma e sem preço à vista também bate
    }

    private static string Parcelas(params object[] p) => JsonSerializer.Serialize(p);

    [Fact]
    public async Task Trocar_a_parcela_paga_por_outra_tambem_conta_como_mudanca()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((10_000, "2026-01-10", true, false), (20_000, "2026-02-10", false, false)) }));
        const string visto = "30000|||;10000,2026-01-10,2026-01-10,;20000,2026-02-10,,";
        var p = (await Lido(n, e)).GetProperty("parcelas");
        Para(await Mandar(n, $"{e}/parcelas/{p[0].GetProperty("id").GetString()}", new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Para(await Mandar(n, $"{e}/parcelas/{p[1].GetProperty("id").GetString()}", new() { ["pago"] = "sim", ["voltar"] = "/painel" }));
        var velha = new Dictionary<string, string> { ["lista"] = Lista((10_000, "2026-01-10", true, false), (20_000, "2026-02-10", false, false)), ["forma"] = "Pix", ["antes"] = visto };
        Assert.Contains("erro=mudoupagamento", Para(await Mandar(n, item + "/contrato", new(velha))));
        Assert.Equal([false, true], (await Lido(n, e)).GetProperty("parcelas").EnumerateArray().Select(x => x.GetProperty("pagoEm").ValueKind != JsonValueKind.Null));
    }

    [Fact]
    public async Task Plano_que_o_outro_mudou_nao_volta_calado_e_a_janela_certa_salva()
    {
        var (n, e, item) = await ComItem();
        async Task<string> Salvar(long centavos, string antes, string forma = "", string avista = "") => Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((centavos, "2089-01-10", false, false)), ["antes"] = antes, ["forma"] = forma, ["avista"] = avista }));
        Assert.Contains("aviso=salvo", await Salvar(30_000, ""));
        const string visto = "30000|||;30000,2089-01-10,,";
        Assert.Contains("aviso=salvo", await Salvar(50_000, visto, "Cartao", "450"));
        Assert.Contains("aviso=salvo", await Salvar(50_000, visto, "Cartao", "450"));   // repetido porque a conexão caiu
        Assert.Contains("erro=mudoupagamento", await Salvar(30_000, visto));
        Assert.Contains("erro=mudoupagamento", await Salvar(30_000, visto, "Pix"));
        Assert.Contains("erro=mudoupagamento", Para(await Mandar(n, item + "/contrato/excluir", new() { ["antes"] = visto })));
        Assert.Contains("erro=mudoupagamento", await Salvar(40_000, "50000|Cartao||;50000,2089-01-10,,"));   // só o preço à vista não confere
        Assert.Equal(50_000, (await Lido(n, e)).GetProperty("contratado").GetInt64());
        Assert.Contains("erro=valor", await Salvar(30_000, "50000|Cartao|45000|;50000,2089-01-10,,", avista: "900"));   // à vista mais caro que o total
        Assert.Contains("aviso=salvo", await Salvar(40_000, "50000|Cartao|45000|;50000,2089-01-10,,"));
        Assert.Equal(40_000, (await Lido(n, e)).GetProperty("contratado").GetInt64());
    }

    [Fact]
    public async Task Pagamento_nao_fica_anotado_em_um_dia_que_ainda_nao_chegou()
    {
        var (n, e, item) = await ComItem();
        Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Parcelas(new { centavos = 30_000, vence = "2089-01-10", pago = true, pagoEm = "2089-01-05" }) }));
        async Task<(string Id, string Dia, string Hoje)> Paga() { var tudo = await Json(n, "/api" + e); var p = tudo.GetProperty("itens")[0].GetProperty("parcelas")[0]; return (p.GetProperty("id").GetString()!, p.GetProperty("pagoEm").GetString()!, tudo.GetProperty("hoje").GetString()!); }
        var p = await Paga();
        Assert.Equal(p.Hoje, p.Dia);
        Para(await Mandar(n, $"{e}/parcelas/{p.Id}", new() { ["pago"] = "nao", ["voltar"] = "/painel" }));
        Para(await Mandar(n, $"{e}/parcelas/{p.Id}", new() { ["pago"] = "sim", ["pagoEm"] = "2089-01-05", ["voltar"] = "/painel" }));
        p = await Paga();
        Assert.Equal(p.Hoje, p.Dia);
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
        Assert.Contains("erro=parcelas", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = lista })));
        Assert.Contains("erro=texto", Para(await Mandar(n, item + "/contrato", new() { ["lista"] = Lista((100, "2027-01-01", false, false)), ["forma"] = "1" })));
    }
}
