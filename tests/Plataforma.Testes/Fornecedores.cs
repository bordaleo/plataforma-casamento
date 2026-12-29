using Microsoft.EntityFrameworkCore;
using System.Net;
using System.Text.Json;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Quem o casal está avaliando: cadastro, escolha, respostas da reunião e o que é só daquele casal.</summary>
[Collection("site")]
public class Fornecedores(Site site)
{
    private static string S(JsonElement e, string campo) => e.GetProperty(campo).GetString()!;
    private static Dictionary<string, string> Campos(string nome, string preco = "", string porFora = "", string? item = null) => new() { ["nome"] = nome, ["tipo"] = "musica", ["preco"] = preco, ["porFora"] = porFora, ["item"] = item ?? "", ["novoItem"] = item is null ? "Som" : "" };
    private static async Task<JsonElement> Um(Navegador n, string e, string nome) => (await Json(n, "/api" + e)).GetProperty("fornecedores").EnumerateArray().Single(x => S(x, "nome") == nome);
    private static async Task<JsonElement> Item(Navegador n, string e, string nome) => (await Json(n, "/api" + e)).GetProperty("itens").EnumerateArray().Single(x => S(x, "nome") == nome);

    [Fact]
    public async Task Anotar_cria_o_item_e_repetir_o_envio_nao_duplica()
    {
        var (n, e) = await site.Casal("Dona");
        var c = Campos("Som da Vila", "2.000", "300"); c["id"] = Guid.NewGuid().ToString();
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/fornecedores", c)));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/fornecedores", c)));
        var d = await Json(n, "/api" + e);
        Assert.Equal((1, 1), (d.GetProperty("fornecedores").GetArrayLength(), d.GetProperty("itens").GetArrayLength()));
        var f = d.GetProperty("fornecedores")[0];
        Assert.Equal((200_000, 30_000), (f.GetProperty("preco").GetInt64(), f.GetProperty("porFora").GetInt64()));
        Assert.Contains("erro=", Para(await Mandar(n, e + "/fornecedores", Campos(""))));
        var ruim = Campos("X"); ruim["cnpj"] = "11.111.111/1111-11";
        Assert.Contains("erro=cnpj", Para(await Mandar(n, e + "/fornecedores", ruim)));
        ruim = Campos("X"); ruim["reuniaoDia"] = "2089-01-02"; ruim["reuniaoHora"] = "25:00";
        Assert.Contains("erro=hora", Para(await Mandar(n, e + "/fornecedores", ruim)));
        Assert.Contains("erro=cnpj", Para(await Mandar(n, e + "/fornecedores/cnpj", new() { ["cnpj"] = "123" })));
        Assert.Equal(1, (await Json(n, "/api" + e)).GetProperty("itens").GetArrayLength());   // o erro não deixa item solto
    }

    [Fact]
    public async Task Escolher_muda_o_valor_e_troca_o_escolhido()
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/fornecedores", Campos("Som da Vila", "2.000", "300")));
        var item = S(await Item(n, e, "Som"), "id");
        Para(await Mandar(n, e + "/fornecedores", Campos("Outro", "1.900", item: item)));
        var (a, b) = (S(await Um(n, e, "Som da Vila"), "id"), S(await Um(n, e, "Outro"), "id"));
        Para(await Mandar(n, $"{e}/fornecedores/{a}/escolher", []));
        Assert.Equal(230_000, (await Item(n, e, "Som")).GetProperty("previsto").GetInt64());
        Para(await Mandar(n, $"{e}/fornecedores/{b}/escolher", []));
        Assert.Equal(("Conversando", "Escolhido"), (S(await Um(n, e, "Som da Vila"), "situacao"), S(await Um(n, e, "Outro"), "situacao")));
        Assert.Contains("erro=", Para(await Mandar(n, $"{e}/fornecedores/{a}/situacao", new() { ["para"] = "Escolhido" })));
        Para(await Mandar(n, $"{e}/orcamento/{item}/contrato", Plano(1900, 0, 1, "2089-01-31")));
        Para(await Mandar(n, $"{e}/fornecedores/{a}/escolher", []));
        Assert.Equal((190_000, 190_000), ((await Item(n, e, "Som")).GetProperty("contratado").GetInt64(), (await Item(n, e, "Som")).GetProperty("previsto").GetInt64()));
        Para(await Mandar(n, $"{e}/fornecedores/{a}/excluir", []));
        Assert.Equal(1, (await Json(n, "/api" + e)).GetProperty("fornecedores").GetArrayLength());
    }

    [Fact]
    public async Task Taxa_nao_encolhe_quando_alguem_avisa_que_nao_vai()
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "", ["porPessoa"] = "100" }));
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "Vó Dita, Seu Osmar\n\nTia Nice" }));
        var item = S(await Item(n, e, "Jantar"), "id");
        var c = Campos("Buffet", "150", "600", item); c["porPessoa"] = "sim";
        Para(await Mandar(n, e + "/fornecedores", c));
        Para(await Mandar(n, e + "/fornecedores", Campos("Fechado", "1.000", item: item)));
        async Task<(long?, long, long)> Conta() { var j = await Item(n, e, "Jantar"); return (j.GetProperty("porPessoa") is { ValueKind: JsonValueKind.Number } p ? p.GetInt64() : null, j.GetProperty("fixo").GetInt64(), j.GetProperty("previsto").GetInt64()); }
        async Task NaoVai() { var v = (await Json(n, "/api" + e)).GetProperty("convites").EnumerateArray().Single(x => S(x, "nome") == "Tia Nice"); var p = S(v.GetProperty("pessoas")[0], "id"); Para(await Mandar(n, $"{e}/convites/{S(v, "id")}", new() { ["nome"] = "Tia Nice", ["p_" + p] = "Tia Nice", ["r_" + p] = "NaoVai" })); }
        Para(await Mandar(n, $"{e}/fornecedores/{S(await Um(n, e, "Buffet"), "id")}/escolher", []));
        Assert.Equal((15_000, 60_000, 105_000), await Conta());
        await NaoVai();
        Assert.Equal((15_000, 60_000, 90_000), await Conta());   // só o prato da Tia Nice sai: os R$ 600 continuam
        Para(await Mandar(n, $"{e}/fornecedores/{S(await Um(n, e, "Fechado"), "id")}/escolher", []));
        Assert.Equal((null, 0, 100_000), await Conta());
    }

    /// <summary>Fechar a partir da proposta tem de dar o mesmo que escolher antes e registrar depois, com o item já por pessoa ou com valor único.</summary>
    [Theory]
    [InlineData("", "160", "500", false)] [InlineData("", "160", "500", true)] [InlineData("5.000", "", "", false)] [InlineData("5.000", "", "", true)]
    public async Task Fechar_a_partir_da_proposta_leva_o_preco_por_pessoa_novo(string previsto, string porPessoa, string fixo, bool escolheAntes)
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "A1, A2, A3, A4, A5\n\nB1, B2, B3, B4, B5" }));
        Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = previsto, ["porPessoa"] = porPessoa, ["fixo"] = fixo }));
        var item = S(await Item(n, e, "Jantar"), "id");
        foreach (var (nome, preco) in new[] { ("Buffet Bom", "300"), ("Buffet Velho", "250") }) { var c = Campos(nome, preco, item: item); c["porPessoa"] = "sim"; Para(await Mandar(n, e + "/fornecedores", c)); }
        var (bom, velho) = (S(await Um(n, e, "Buffet Bom"), "id"), S(await Um(n, e, "Buffet Velho"), "id"));
        Para(await Mandar(n, $"{e}/fornecedores/{velho}/escolher", []));
        var rota = $"{e}/orcamento/{item}/contrato";
        var envio = Plano(3000, 0, 1, "2089-01-31"); envio["pessoas"] = "10";
        if (escolheAntes) Para(await Mandar(n, $"{e}/fornecedores/{bom}/escolher", []));
        else (envio["fornecedor"], envio["de_preco"], envio["de_porFora"]) = (bom, "300", "0");
        for (var k = 0; k < 2; k++) Assert.Contains("aviso=salvo", Para(await Mandar(n, rota, new(envio))));   // o segundo é o mesmo envio depois de uma queda
        var i = await Item(n, e, "Jantar");
        Assert.Equal((300_000, 30_000, 0, 10), (i.GetProperty("contratado").GetInt64(), i.GetProperty("porPessoa").GetInt64(), i.GetProperty("fixo").GetInt64(), i.GetProperty("contratadas").GetInt32()));
        Assert.Equal(("Escolhido", "Conversando"), (S(await Um(n, e, "Buffet Bom"), "situacao"), S(await Um(n, e, "Buffet Velho"), "situacao")));
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "C1, C2, C3, C4" }));
        Assert.Equal((30_000, 10, 420_000), ((await Item(n, e, "Jantar")).GetProperty("porPessoa").GetInt64(), (await Item(n, e, "Jantar")).GetProperty("contratadas").GetInt32(), (await Item(n, e, "Jantar")).GetProperty("previsto").GetInt64()));
    }

    [Fact]
    public async Task Contrato_de_proposta_que_mudou_ou_de_outro_item_nao_grava_nada()
    {
        var (n, e) = await site.Casal("Dona");
        foreach (var nome in new[] { "Som", "Foto" }) Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = nome, ["previsto"] = "900" }));
        var (som, foto) = (S(await Item(n, e, "Som"), "id"), S(await Item(n, e, "Foto"), "id"));
        Para(await Mandar(n, e + "/fornecedores", Campos("DJ Léo", "2.000", item: som)));
        var dj = S(await Um(n, e, "DJ Léo"), "id");
        Dictionary<string, string> Envio(string de) { var c = Plano(2000, 0, 1, "2089-01-31"); (c["fornecedor"], c["de_preco"], c["de_porFora"]) = (dj, de, "0"); return c; }
        Assert.Contains("erro=propostamudou", Para(await Mandar(n, $"{e}/orcamento/{som}/contrato", Envio("1.800"))));
        Assert.Equal(System.Net.HttpStatusCode.NotFound, (await Mandar(n, $"{e}/orcamento/{foto}/contrato", Envio("2.000"))).StatusCode);
        var porPessoa = Envio("2.000"); porPessoa["de_porPessoa"] = "sim";
        Assert.Contains("erro=propostamudou", Para(await Mandar(n, $"{e}/orcamento/{som}/contrato", porPessoa)));
        foreach (var nome in new[] { "Som", "Foto" }) { var i = await Item(n, e, nome); Assert.Equal((JsonValueKind.Null, 90_000), (i.GetProperty("contratado").ValueKind, i.GetProperty("previsto").GetInt64())); }
        Assert.NotEqual("Escolhido", S(await Um(n, e, "DJ Léo"), "situacao"));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, $"{e}/orcamento/{som}/contrato", Envio("2.000"))));
        Assert.Equal((200_000, "Escolhido"), ((await Item(n, e, "Som")).GetProperty("contratado").GetInt64(), S(await Um(n, e, "DJ Léo"), "situacao")));
    }

    [Theory]
    [InlineData("mudou")]
    [InlineData("sumiu")]
    public async Task Contrato_que_gravou_sem_resposta_nao_depende_mais_da_proposta(string oQue)
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Som", ["previsto"] = "900" }));
        var som = S(await Item(n, e, "Som"), "id");
        Para(await Mandar(n, e + "/fornecedores", Campos("DJ Léo", "2.000", item: som)));
        var (dj, rota) = (S(await Um(n, e, "DJ Léo"), "id"), $"{e}/orcamento/{som}/contrato");
        Dictionary<string, string> Envio(int valor)
        {
            var c = Plano(valor, 0, 1, "2089-01-31");
            (c["antes"], c["ficou"]) = ("", $"{valor * 100}|||;{valor * 100},2089-01-31,,");
            (c["fornecedor"], c["de_preco"], c["de_porFora"], c["de_porPessoa"]) = (dj, "2.000", "0", "nao");
            return c;
        }
        Assert.Contains("aviso=salvo", Para(await Mandar(n, rota, Envio(2000))));   // gravou, e a resposta se perdeu
        if (oQue == "mudou") Para(await Mandar(n, $"{e}/fornecedores/{dj}/proposta", new() { ["preco"] = "2.500" }));
        else Para(await Mandar(n, $"{e}/fornecedores/{dj}/excluir", []));
        // Sem dizer do envio perdido, continua sendo um conflito. Dizendo, a correção vale.
        var corrige = Envio(1900);
        Assert.Contains("erro=mudoupagamento", Para(await Mandar(n, rota, corrige)));
        corrige["semResposta"] = JsonSerializer.Serialize(new[] { Envio(2000) });
        Assert.Contains("aviso=salvo", Para(await Mandar(n, rota, corrige)));
        Assert.Equal(190_000, (await Item(n, e, "Som")).GetProperty("contratado").GetInt64());
    }

    [Fact]
    public async Task Sem_lista_o_preco_por_pessoa_nao_zera_o_item()
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "14.000" }));
        var c = Campos("Buffet", "150", "600", S(await Item(n, e, "Jantar"), "id")); c["porPessoa"] = "sim";
        Para(await Mandar(n, e + "/fornecedores", c));
        var url = $"{e}/fornecedores/{S(await Um(n, e, "Buffet"), "id")}";
        Para(await Mandar(n, url + "/escolher", []));
        Assert.Equal((1_400_000, "Escolhido"), ((await Item(n, e, "Jantar")).GetProperty("previsto").GetInt64(), S(await Um(n, e, "Buffet"), "situacao")));
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "Tia Nice, Bia" }));
        Para(await Mandar(n, url + "/escolher", []));
        Assert.Equal(90_000, (await Item(n, e, "Jantar")).GetProperty("previsto").GetInt64());
    }

    [Fact]
    public async Task Proposta_nova_de_quem_foi_escolhido_muda_a_festa_e_a_escolha_se_desfaz()
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/fornecedores", Campos("Som da Vila", "2.000", "300")));
        var url = $"{e}/fornecedores/{S(await Um(n, e, "Som da Vila"), "id")}";
        async Task<(long, string?)> Conta() { var i = await Item(n, e, "Som"); return (i.GetProperty("previsto").GetInt64(), i.GetProperty("fornecedor").GetString()); }
        Para(await Mandar(n, url + "/proposta", new() { ["preco"] = "2.100", ["porFora"] = "300" }));
        Assert.Equal((0, null), await Conta());   // ainda não é o escolhido
        Para(await Mandar(n, url + "/escolher", []));
        Para(await Mandar(n, url + "/proposta", new() { ["preco"] = "2.100", ["porFora"] = "500" }));
        Assert.Equal((260_000, null), await Conta());   // a escolha muda o valor, e não o que o casal escreve no item
        var item = S(await Item(n, e, "Som"), "id");
        Para(await Mandar(n, $"{e}/orcamento/{item}", new() { ["categoria"] = "Festa", ["descricao"] = "Som", ["previsto"] = "2.500", ["fornecedor"] = "Som da tia" }));
        Para(await Mandar(n, url + "/proposta", new() { ["preco"] = "2.100", ["porFora"] = "500" }));
        Assert.Equal((250_000, "Som da tia"), await Conta());   // a mesma proposta de novo não desfaz o valor escrito à mão
        var ficha = Campos("Som da Vila Velha", "2.100", "500");
        Para(await Mandar(n, url, ficha));
        Assert.Equal((250_000, "Som da tia"), await Conta());   // mudou só o nome: o valor que o casal escreveu fica
        Para(await Mandar(n, url + "/situacao", new() { ["para"] = "Conversando" }));
        Assert.Equal((250_000, "Som da tia"), await Conta());
        Para(await Mandar(n, url + "/escolher", []));
        Para(await Mandar(n, url + "/excluir", []));
        Assert.Equal((260_000, "Som da tia"), await Conta());
    }

    [Theory]
    [InlineData(false)] [InlineData(true)]
    public async Task O_que_o_casal_escreveu_no_item_nao_muda_com_a_escolha(bool comContrato)
    {
        var (n, e) = await site.Casal("Dona");
        const string escrito = "Ana Fotos / (31) 98888-7777";
        var item = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Foto", ["previsto"] = "3.900", ["fornecedor"] = "Ana Fotos", ["contato"] = "(31) 98888-7777" })).Split('?')[0];
        if (comContrato) Para(await Mandar(n, item + "/contrato", Plano(3900, 0, 1, "2089-01-31")));
        async Task<string> Ver() { var i = await Item(n, e, "Foto"); return $"{i.GetProperty("fornecedor")} / {i.GetProperty("contato")}"; }
        async Task<string> Por(string nome, string contato) { var c = Campos(nome, item: item.Split('/')[^1]); c["contato"] = contato; Para(await Mandar(n, e + "/fornecedores", c)); return $"{e}/fornecedores/{S(await Um(n, e, nome), "id")}"; }

        // Um com telefone, um sem, e um com o mesmo nome do que está escrito.
        foreach (var url in new[] { await Por("Bruna Retratos", "bruna@exemplo.test"), await Por("Caio", ""), await Por("Ana Fotos", "") })
        {
            Para(await Mandar(n, url + "/escolher", []));
            Assert.Equal(escrito, await Ver());
        }
        var ana = $"{e}/fornecedores/{S(await Um(n, e, "Ana Fotos"), "id")}";
        Para(await Mandar(n, ana, Campos("Ana Fotos e Vídeos")));
        Assert.Equal(escrito, await Ver());
        Para(await Mandar(n, ana + "/situacao", new() { ["para"] = "Conversando" }));
        Assert.Equal(escrito, await Ver());
        Para(await Mandar(n, ana + "/escolher", []));
        Para(await Mandar(n, ana + "/excluir", []));
        Assert.Equal(escrito, await Ver());
    }

    /// <summary>A versão antiga copiava o nome do escolhido para o item. A migração tira só a cópia exata, e a volta a devolve.</summary>
    [Fact]
    public async Task O_nome_copiado_pela_versao_antiga_sai_e_o_escrito_pelo_casal_fica()
    {
        var (n, e) = await site.Casal("Dona");
        async Task Por(string item, string nome, string contato, string escrito, string contatoEscrito, bool escolher)
        {
            var url = Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = item, ["previsto"] = "100", ["fornecedor"] = escrito, ["contato"] = contatoEscrito })).Split('?')[0];
            var c = Campos(nome, item: url.Split('/')[^1]); c["contato"] = contato;
            Para(await Mandar(n, e + "/fornecedores", c));
            if (escolher) Para(await Mandar(n, $"{e}/fornecedores/{S(await Um(n, e, nome), "id")}/escolher", []));
        }
        async Task<string> Ver(string item) { var i = await Item(n, e, item); return $"{i.GetProperty("fornecedor")}/{i.GetProperty("contato")}"; }
        async Task<string> Todos() => $"{await Ver("Foto")} {await Ver("Som")} {await Ver("Bolo")} {await Ver("Doces")} {await Ver("Buffet")}";
        await Por("Foto", "Ana", "ana@exemplo.test", "Ana", "ana@exemplo.test", true);   // cópia
        await Por("Som", "Caio", "", "Caio", "", true);   // cópia sem contato
        await Por("Bolo", "Bia", "", "Bia", "bia@exemplo.test", true);   // o telefone foi escrito pelo casal
        await Por("Doces", "Rui", "", "Rui", "", false);   // ninguém foi escolhido
        await Por("Buffet", "Nina", "", "Dona Zefa", "", true);   // outro nome
        const string fica = "Bia/bia@exemplo.test Rui/ Dona Zefa/";
        await site.NoBanco(db => db.Database.ExecuteSqlRawAsync(Plataforma.Web.Dados.Migracoes.SoltaNomeCopiado.Soltar));
        Assert.Equal($"/ / {fica}", await Todos());
        await site.NoBanco(db => db.Database.ExecuteSqlRawAsync(Plataforma.Web.Dados.Migracoes.SoltaNomeCopiado.Copiar));
        Assert.Equal($"Ana/ana@exemplo.test Caio/ {fica}", await Todos());
    }

    [Fact]
    public async Task Corrigir_um_rendimento_nao_vira_dinheiro_guardado()
    {
        var (n, e) = await site.Casal("Dona");
        var hoje = (await Json(n, "/api" + e)).GetProperty("hoje").GetString()!;
        Para(await Mandar(n, e + "/saldo", new() { ["saldo"] = "100", ["foi"] = "Rendimento", ["quem"] = "Os dois" }));
        async Task<JsonElement> Aporte() => (await Json(n, "/api" + e)).GetProperty("aportes")[0];
        var c = new Dictionary<string, string> { ["id"] = S(await Aporte(), "id"), ["tipo"] = "Rendimento", ["quem"] = "Os dois", ["valor"] = "90", ["data"] = hoje, ["nota"] = "" };
        await Mandar(n, e + "/aportes", c);
        Assert.Equal(("Rendimento", 9_000), (S(await Aporte(), "tipo"), (await Aporte()).GetProperty("valor").GetInt64()));
    }

    [Fact]
    public async Task Item_vai_direto_para_o_lugar_pedido()
    {
        var (n, e) = await site.Casal("Dona");
        foreach (var x in new[] { "A", "B", "C", "D" }) Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = x, ["previsto"] = "" }));
        async Task<string> Ordem() => string.Concat((await Json(n, "/api" + e)).GetProperty("itens").EnumerateArray().Select(x => S(x, "nome")));
        foreach (var (nome, para, fica) in new[] { ("D", "1", "DABC"), ("D", "99", "ABCD"), ("C", "cima", "ACBD"), ("A", "cima", "ACBD"), ("A", "baixo", "CABD") })
        {
            await Mandar(n, $"{e}/orcamento/{S(await Item(n, e, nome), "id")}/mover", new() { ["para"] = para });
            Assert.Equal(fica, await Ordem());
        }
    }

    [Fact]
    public async Task Respostas_dos_dois_se_somam()
    {
        var (n, e) = await site.Casal("Dona");
        Para(await Mandar(n, e + "/fornecedores", Campos("Som da Vila")));
        var r = $"{e}/fornecedores/{S(await Um(n, e, "Som da Vila"), "id")}/respostas";
        Task<HttpResponseMessage> Diz(string json) => Mandar(n, r, new() { ["respostas"] = json });
        Para(await Diz("""[{"p":"Quantas horas?","r":" Cinco "}]"""));
        Para(await Diz("""[{"p":"Toca samba?","r":"","minha":true}]"""));
        var l = (await Um(n, e, "Som da Vila")).GetProperty("respostas");
        Assert.Equal(["Cinco", ""], l.EnumerateArray().Select(x => S(x, "r")));
        Para(await Diz("""[{"p":"Quantas horas?","r":""}]"""));
        Assert.Equal(1, (await Um(n, e, "Som da Vila")).GetProperty("respostas").GetArrayLength());
        // Os dois escrevem na mesma pergunta: nenhuma resposta some.
        Para(await Diz("""[{"p":"Horas?","r":"Cinco","antes":""}]"""));
        Para(await Diz("""[{"p":"Horas?","r":"Até 2h","antes":""}]"""));
        Para(await Diz("""[{"p":"Horas?","r":"Até 2h da manhã","antes":"Até 2h"}]"""));
        Assert.Contains("Cinco\nAté 2h da manhã", (await Um(n, e, "Som da Vila")).GetProperty("respostas").EnumerateArray().Select(x => S(x, "r")));
        foreach (var ruim in new[] { "", "{}", "[]", "[null]", """[{"r":"x"}]""", """[{"p":"x"}]""", "[{\"p\":\"x\",\"r\":\"" + new string('a', 2001) + "\"}]" }) Assert.Contains("erro=", Para(await Diz(ruim)));
    }

    [Fact]
    public async Task Outro_casal_nao_ve_nem_mexe()
    {
        var (dona, e) = await site.Casal("Dona");
        var (outra, e2) = await site.Casal("Outra");
        var c = Campos("Som, da; Vila"); (c["reuniaoDia"], c["reuniaoHora"]) = ("2089-01-02", "19:30");
        Para(await Mandar(dona, e + "/fornecedores", c));
        var (id, item) = (S(await Um(dona, e, "Som, da; Vila"), "id"), S(await Item(dona, e, "Som"), "id"));
        foreach (var fim in new[] { "", "/proposta", "/situacao", "/respostas", "/escolher", "/excluir" })
            foreach (var casa in new[] { e, e2 })
            {
                var x = Campos("Roubo"); (x["para"], x["respostas"]) = ("Descartado", """[{"p":"a","r":"b"}]""");
                Assert.Equal(HttpStatusCode.NotFound, (await Mandar(outra, $"{casa}/fornecedores/{id}{fim}", x)).StatusCode);
            }
        Assert.Contains("erro=mudouitem", Para(await Mandar(outra, e2 + "/fornecedores", Campos("Roubo", item: item))));
        var mesmo = Campos("Roubo"); mesmo["id"] = id;
        Assert.Equal(HttpStatusCode.Conflict, (await Mandar(outra, e2 + "/fornecedores", mesmo)).StatusCode);
        Assert.Equal("Pensando", S(await Um(dona, e, "Som, da; Vila"), "situacao"));
        var r = await dona.Http.GetAsync($"{e}/fornecedores/{id}/reuniao.ics");
        Assert.Equal("text/calendar", r.Content.Headers.ContentType!.MediaType);
        var ics = (await r.Content.ReadAsStringAsync()).Replace("\r\n ", "");
        Assert.Contains("20890102T193000", ics);
        Assert.Contains("Som\\, da\\; Vila", ics);
        foreach (var casa in new[] { e, e2 }) Assert.Equal(HttpStatusCode.NotFound, (await outra.Http.GetAsync($"{casa}/fornecedores/{id}/reuniao.ics")).StatusCode);
    }
}
