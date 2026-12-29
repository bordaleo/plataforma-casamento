using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Uma janela aberta desde antes não apaga calada o que outra pessoa acabou de mudar, e quem perdeu o acesso não volta por outra porta.</summary>
[Collection("site")]
public class DuasPessoas(Site site)
{
    private const string Salvo = "aviso=salvo";
    private static string? S(JsonElement e, string campo) => e.GetProperty(campo).GetString();
    private static async Task<JsonElement> Tudo(Navegador n, string e) => await Json(n, "/api" + e);
    private static async Task<JsonElement> Primeiro(Navegador n, string e, string lista) => (await Tudo(n, e)).GetProperty(lista)[0];
    private static async Task<string> Manda(Navegador n, string rota, Dictionary<string, string> campos) => Para(await Mandar(n, rota, campos));
    private static Dictionary<string, string> Com(Dictionary<string, string> campos, params (string, string?)[] muda)
    {
        var novo = new Dictionary<string, string>(campos);
        foreach (var (k, v) in muda) novo[k] = v!;
        return novo;
    }

    /// <summary>Um casamento no ar, com um convite de duas pessoas.</summary>
    private async Task<(Navegador N, string E, string Endereco)> NoAr()
    {
        var (n, e) = await site.Casal();
        var x = "t-" + Guid.NewGuid().ToString("N")[..12];
        Assert.Contains(Salvo, await Manda(n, e + "/convites", new() { ["lista"] = "Vó Dita, Seu Osmar" }));
        Assert.Contains(Salvo, await Manda(n, e + "/site", new() { ["endereco"] = x, ["publicado"] = "sim" }));
        return (n, e, x);
    }

    [Theory]
    [InlineData("orcamento", "itens", "fornecedor", "Panela")]
    [InlineData("fornecedores", "fornecedores", "contato", "outra@exemplo.test")]
    [InlineData("presentes", "presentes", "descricao", "Para a casa")]
    public async Task Janela_velha_nao_desfaz_o_que_a_outra_pessoa_mudou(string rota, string lista, string campo, string novo)
    {
        var (n, e) = await site.Casal();
        Dictionary<string, string> ficha = rota switch
        {
            "orcamento" => new() { ["categoria"] = "Festa", ["descricao"] = "Bolo", ["previsto"] = "3000", ["minimo"] = "1", ["fornecedor"] = "", ["contato"] = "" },
            "fornecedores" => new() { ["novoItem"] = "Bolo", ["tipo"] = "outro", ["nome"] = "Lu Bolos", ["contato"] = "", ["preco"] = "3000", ["porFora"] = "", ["porPessoa"] = "nao" },
            _ => new() { ["nome"] = "Panelas", ["descricao"] = "", ["valor"] = "100", ["partes"] = "3" },
        };
        Assert.Contains(Salvo, await Manda(n, $"{e}/{rota}", ficha));
        ficha.Remove("novoItem");
        var x = await Primeiro(n, e, lista);
        var (ficha1, versao) = ($"{e}/{rota}/{S(x, "id")}", S(x, "versao"));

        Assert.Contains(Salvo, await Manda(n, ficha1, Com(ficha, (campo, novo), ("versao", versao))));
        Assert.Contains(Salvo, await Manda(n, ficha1, Com(ficha, (campo, novo), ("versao", versao))));   // o mesmo envio repetido já está gravado
        Assert.Contains("erro=mudouaqui", await Manda(n, ficha1, Com(ficha, ("versao", versao))));
        Assert.Equal(novo, S(await Primeiro(n, e, lista), campo));
        // Quem abre de novo vê como ficou e pode mudar. E a aba de antes desta regra continua salvando.
        Assert.Contains(Salvo, await Manda(n, ficha1, Com(ficha, (campo, "Outro"), ("versao", S(await Primeiro(n, e, lista), "versao")))));
        Assert.Contains(Salvo, await Manda(n, ficha1, Com(ficha, (campo, "Mais outro"))));
        Assert.Equal("Mais outro", S(await Primeiro(n, e, lista), campo));
    }

    [Fact]
    public async Task O_carimbo_do_item_por_pessoa_nao_muda_quando_a_lista_muda()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "", ["porPessoa"] = "100", ["minimo"] = "1" });
        var antes = S(await Primeiro(n, e, "itens"), "versao");
        await Manda(n, e + "/convites", new() { ["lista"] = "Vó Dita, Seu Osmar" });
        Assert.Equal(antes, S(await Primeiro(n, e, "itens"), "versao"));
    }

    [Fact]
    public async Task Conferir_o_saldo_com_a_conta_mudada_nao_inventa_rendimento()
    {
        var (n, e) = await site.Casal();
        Task Guardar(string valor) => Manda(n, e + "/aportes", new() { ["quem"] = "Lia", ["valor"] = valor, ["data"] = "2026-01-05", ["tipo"] = "Guardado" });
        async Task<int> Aportes() => (await Tudo(n, e)).GetProperty("aportes").GetArrayLength();
        await Guardar("1000");
        // A tela mostrava 1.000, e o banco, 1.500. Enquanto isso a outra pessoa anotou os 400 que faltavam.
        await Guardar("400");
        Assert.Contains("erro=saldo", await Manda(n, e + "/saldo", new() { ["saldo"] = "1500", ["foi"] = "Rendimento", ["quem"] = "Os dois", ["daqui"] = "100000" }));
        Assert.Contains("erro=saldo", await Manda(n, e + "/saldo", new() { ["saldo"] = "1000", ["foi"] = "Retirada", ["quem"] = "Os dois", ["igual"] = "sim" }));
        Assert.Equal(2, await Aportes());
        var id = Guid.NewGuid().ToString();
        for (var vez = 0; vez < 2; vez++)   // repetido depois de uma queda, vale um
            Assert.Contains(Salvo, await Manda(n, e + "/saldo", new() { ["id"] = id, ["saldo"] = "1500", ["foi"] = "Rendimento", ["quem"] = "Os dois", ["daqui"] = "140000" }));
        Assert.Equal(3, await Aportes());
    }

    [Fact]
    public async Task O_combinado_so_muda_no_campo_que_veio()
    {
        var (n, e) = await site.Casal();
        Assert.Contains(Salvo, await Manda(n, e + "/guardar", new() { ["porMes"] = "1000", ["onde"] = "Caixinha", ["rende"] = "Cdi", ["porcento"] = "110" }));
        Assert.Contains(Salvo, await Manda(n, e + "/guardar", new() { ["porMes"] = "1500" }));
        var v = (await Tudo(n, e)).GetProperty("evento");
        Assert.Equal((150000, "Caixinha", "Cdi", 110m), (v.GetProperty("porMes").GetInt64(), S(v, "ondeGuarda"), S(v, "rende"), v.GetProperty("porcentoDoCdi").GetDecimal()));
        foreach (var ruim in new[] { "1,1", "0,9", "301" }) Assert.Contains("erro=porcento", await Manda(n, e + "/guardar", new() { ["rende"] = "Cdi", ["porcento"] = ruim }));
        Assert.Contains(Salvo, await Manda(n, e + "/guardar", new() { ["onde"] = "" }));
        Assert.Equal(JsonValueKind.Null, (await Tudo(n, e)).GetProperty("evento").GetProperty("ondeGuarda").ValueKind);
    }

    [Fact]
    public async Task Fornecedor_com_hora_sem_dia_ou_soma_grande_demais_e_recusado()
    {
        var (n, e) = await site.Casal();
        Dictionary<string, string> ficha = new() { ["novoItem"] = "Bolo", ["tipo"] = "outro", ["nome"] = "Lu Bolos", ["preco"] = "3000", ["porPessoa"] = "nao" };
        Assert.Contains("erro=horasemdia", await Manda(n, e + "/fornecedores", Com(ficha, ("reuniaoHora", "15:00"))));
        Assert.Contains("erro=valor", await Manda(n, e + "/fornecedores", Com(ficha, ("preco", "100000000"), ("porFora", "1"))));
        Assert.Contains(Salvo, await Manda(n, e + "/fornecedores", ficha));
        Assert.Contains("erro=valor", await Manda(n, $"{e}/fornecedores/{S(await Primeiro(n, e, "fornecedores"), "id")}/proposta", new() { ["preco"] = "100000000", ["porFora"] = "1" }));
    }

    [Fact]
    public async Task Reuniao_aberta_ha_tempo_nao_desfaz_a_proposta_corrigida()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/fornecedores", new() { ["novoItem"] = "Bolo", ["tipo"] = "outro", ["nome"] = "Lu Bolos", ["preco"] = "5000", ["porPessoa"] = "nao" });
        var rota = $"{e}/fornecedores/{S(await Primeiro(n, e, "fornecedores"), "id")}/proposta";
        async Task<(long, long)> Valores() { var f = await Primeiro(n, e, "fornecedores"); return (f.GetProperty("preco").GetInt64(), f.GetProperty("porFora").GetInt64()); }
        Assert.Contains(Salvo, await Manda(n, rota, new() { ["preco"] = "4.500", ["de_preco"] = "5.000,00" }));
        Assert.Contains("erro=mudouproposta", await Manda(n, rota, new() { ["preco"] = "4800", ["de_preco"] = "5.000" }));
        Assert.Contains(Salvo, await Manda(n, rota, new() { ["porFora"] = "300", ["de_porFora"] = "0" }));
        Assert.Equal((450000, 30000), await Valores());
    }

    [Fact]
    public void A_contagem_vencida_some_mesmo_sem_ninguem_usar()
    {
        var relogio = new Relogio_();
        var l = new Plataforma.Web.Servicos.LimiteDeEntradas(relogio);
        for (var i = 0; i < 6; i++) Assert.True(l.Pode("rede:1"));
        Assert.Equal((false, 1), (l.Pode("rede:1"), l.Limpar()));
        relogio.Agora = relogio.Agora.AddDays(1);
        Assert.Equal((0, true), (l.Limpar(), l.Pode("rede:1")));
        // Todo limite que existe entra na faxina: um esquecido guardaria endereços sem prazo.
        var todos = typeof(Plataforma.Web.Servicos.LimitePorConta).Assembly.GetTypes().Where(t => t.IsSubclassOf(typeof(Plataforma.Web.Servicos.LimitePorConta)));
        Assert.Equal(todos.Select(t => t.Name).Order(), site.Services.GetServices<Plataforma.Web.Servicos.LimitePorConta>().Select(x => x.GetType().Name).Order());
    }
    private class Relogio_ : TimeProvider { public DateTimeOffset Agora = DateTimeOffset.UnixEpoch; public override DateTimeOffset GetUtcNow() => Agora; }

    [Fact]
    public async Task O_casal_nao_apaga_a_resposta_que_o_convidado_acabou_de_mandar()
    {
        var (n, e, endereco) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        var (rota, dita, osmar) = ($"{e}/convites/{S(c, "id")}", S(c.GetProperty("pessoas")[0], "id"), S(c.GetProperty("pessoas")[1], "id"));
        async Task<(string?, string?)> Dita() { var p = (await Primeiro(n, e, "convites")).GetProperty("pessoas")[0]; return (S(p, "resposta"), S(p, "restricao")); }

        Assert.Contains("aviso", await Manda(site.Abrir(), $"/c/{endereco}/{S(c, "codigo")}/presenca", new() { [$"r_{dita}"] = "Vai", [$"c_{dita}"] = "Camarão", [$"r_{osmar}"] = "NaoVai" }));
        Assert.Contains("erro=mudouconvite", await Manda(n, rota, new() { [$"r_{dita}"] = "NaoVai", [$"de_r_{dita}"] = "Pendente" }));
        Assert.Contains("erro=mudouconvite", await Manda(n, rota, new() { [$"c_{dita}"] = "Leite", [$"de_c_{dita}"] = "" }));
        Assert.Equal(("Vai", "Camarão"), await Dita());
        // Trocar só o nome do convite não mexe em mais nada, e a mesma resposta não é conflito.
        Assert.Contains(Salvo, await Manda(n, rota, new() { ["nome"] = "Vó e Vô", ["de_nome"] = S(c, "nome")! }));
        Assert.Contains(Salvo, await Manda(n, rota, new() { [$"r_{dita}"] = "Vai", [$"de_r_{dita}"] = "Pendente" }));
        Assert.Equal(("Vai", "Camarão"), await Dita());
        Assert.Contains("erro=mudouconvite", await Manda(n, rota, new() { ["nome"] = "Avós", ["de_nome"] = S(c, "nome")! }));
        Assert.Equal("Vó e Vô", S(await Primeiro(n, e, "convites"), "nome"));
    }

    [Fact]
    public async Task Duas_pessoas_da_familia_respondem_e_a_segunda_ve_a_primeira()
    {
        var (n, e, endereco) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        var (rota, dita, osmar) = ($"/c/{endereco}/{S(c, "codigo")}/presenca", S(c.GetProperty("pessoas")[0], "id"), S(c.GetProperty("pessoas")[1], "id"));
        Dictionary<string, string> campos = new() { [$"r_{dita}"] = "Vai", [$"de_r_{dita}"] = "Pendente", [$"r_{osmar}"] = "Vai", [$"de_r_{osmar}"] = "Pendente" };
        Assert.DoesNotContain("erro", await Manda(site.Abrir(), rota, Com(campos, ("recado", "Que alegria"), ("de_recado", ""), ($"c_{osmar}", "Leite"), ($"de_c_{osmar}", ""))));
        Assert.Contains("erro=jarespondido", await Manda(site.Abrir(), rota, Com(campos, ("recado", "Oi"), ("de_recado", ""))));
        Assert.Contains("erro=jarespondido", await Manda(site.Abrir(), rota, Com(campos, ($"r_{dita}", "NaoVai"))));
        Assert.DoesNotContain("erro", await Manda(site.Abrir(), rota, campos));   // sem recado nem restrição novos, os que já estavam ficam
        c = await Primeiro(n, e, "convites");
        Assert.Equal(("Que alegria", "Vai", "Leite"), (S(c, "recado"), S(c.GetProperty("pessoas")[0], "resposta"), S(c.GetProperty("pessoas")[1], "restricao")));
    }

    /// <summary>O envio seguinte da mesma janela, que leva junto os que ficaram sem resposta.</summary>
    private static Dictionary<string, string> Depois(Dictionary<string, string> campos, params Dictionary<string, string>[] perdidos) => Com(campos, ("semResposta", JsonSerializer.Serialize(perdidos)));

    [Theory]
    [InlineData("orcamento", "itens", "fornecedor")]
    [InlineData("fornecedores", "fornecedores", "contato")]
    [InlineData("presentes", "presentes", "descricao")]
    public async Task Quem_esta_sozinho_nao_tem_conflito_consigo_depois_de_uma_queda(string rota, string lista, string campo)
    {
        var (n, e) = await site.Casal();
        Dictionary<string, string> ficha = rota switch
        {
            "orcamento" => new() { ["categoria"] = "Festa", ["descricao"] = "Bolo", ["previsto"] = "", ["porPessoa"] = "40,50", ["fixo"] = "100", ["minimo"] = "1", ["contato"] = "" },
            "fornecedores" => new() { ["novoItem"] = "Bolo", ["tipo"] = "outro", ["nome"] = "Lu Bolos", ["preco"] = "3000", ["porFora"] = "", ["porPessoa"] = "nao" },
            _ => new() { ["nome"] = "Panelas", ["valor"] = "100", ["partes"] = "3", ["lojaDe"] = "80", ["lojaAte"] = "90", ["link"] = "https://loja.exemplo.test/x", ["foto"] = "/presentes/panelas.webp" },
        };
        ficha[campo] = "";
        Assert.Contains(Salvo, await Manda(n, $"{e}/{rota}", ficha));
        ficha.Remove("novoItem");
        var x = await Primeiro(n, e, lista);
        var (ficha1, versao) = ($"{e}/{rota}/{S(x, "id")}", S(x, "versao"));
        var (a, b, c) = (Com(ficha, (campo, " Um "), ("versao", versao)), Com(ficha, (campo, "Dois"), ("versao", versao)), Com(ficha, (campo, "Três"), ("versao", versao)));

        await Manda(n, ficha1, a);   // gravou, e a resposta se perdeu
        Assert.Contains("erro=mudouaqui", await Manda(n, ficha1, b));   // sem dizer do envio anterior, parece outra pessoa
        Assert.Contains(Salvo, await Manda(n, ficha1, Depois(b, a)));
        Assert.Contains(Salvo, await Manda(n, ficha1, Depois(c, a, b)));
        Assert.Equal("Três", S(await Primeiro(n, e, lista), campo));
        // A outra pessoa mudou nesse intervalo: continua sendo acusado, e o que ela fez fica.
        await Manda(n, ficha1, Com(ficha, (campo, "Da outra")));
        Assert.Contains("erro=mudouaqui", await Manda(n, ficha1, Depois(b, a, c)));
        Assert.Equal("Da outra", S(await Primeiro(n, e, lista), campo));
        foreach (var lixo in new[] { "x", "[null]", "{}", "[1]", "[{\"nome\":null}]" }) Assert.Contains("erro=mudouaqui", await Manda(n, ficha1, Com(b, ("semResposta", lixo))));
    }

    [Fact]
    public async Task A_foto_que_subiu_sem_resposta_nao_trava_a_ficha_do_presente()
    {
        var (n, e) = await site.Casal();
        Dictionary<string, string> ficha = new() { ["nome"] = "Panelas", ["descricao"] = "", ["valor"] = "100", ["partes"] = "3", ["foto"] = "" };
        await Manda(n, e + "/presentes", ficha);
        var x = await Primeiro(n, e, "presentes");
        var (rota, versao) = ($"{e}/presentes/{S(x, "id")}", S(x, "versao"));
        using (var escopo = site.Services.CreateScope())
            await escopo.ServiceProvider.GetRequiredService<Plataforma.Web.Dados.AppDb>().Presentes.IgnoreQueryFilters().Where(p => p.Id == Guid.Parse(S(x, "id")!)).ExecuteUpdateAsync(s => s.SetProperty(p => p.Foto, "/e/foto-que-subiu"));
        var outra = Com(ficha, ("descricao", "Para a casa"), ("versao", versao));
        Assert.Contains("erro=mudouaqui", await Manda(n, rota, outra));
        Assert.Contains(Salvo, await Manda(n, rota, Com(outra, ("mandouFoto", "sim"))));
        await Manda(n, rota, Com(ficha, ("descricao", "Da outra")));
        Assert.Contains("erro=mudouaqui", await Manda(n, rota, Com(ficha, ("descricao", "Minha"), ("versao", versao), ("mandouFoto", "sim"))));
    }

    [Fact]
    public async Task O_contrato_que_gravou_sem_resposta_nao_vira_conflito()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Bolo", ["previsto"] = "900", ["minimo"] = "1" });
        var rota = $"{e}/orcamento/{S(await Primeiro(n, e, "itens"), "id")}/contrato";
        static Dictionary<string, string> De(int valor) => new() { ["antes"] = "", ["lista"] = $"[{{\"centavos\":{valor * 100},\"vence\":\"2090-01-10\",\"pago\":false}}]", ["ficou"] = $"{valor * 100}|||;{valor * 100},2090-01-10,," };
        Assert.Contains(Salvo, await Manda(n, rota, De(900)));
        Assert.Contains("erro=mudoupagamento", await Manda(n, rota, De(800)));
        Assert.Contains(Salvo, await Manda(n, rota, Depois(De(800), De(900))));
        Assert.Contains("erro=mudoupagamento", await Manda(n, rota, Depois(De(700), De(900))));
    }

    [Fact]
    public async Task O_convidado_completa_a_resposta_depois_de_uma_queda()
    {
        var (n, e, endereco) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        var (rota, dita, osmar) = ($"/c/{endereco}/{S(c, "codigo")}/presenca", S(c.GetProperty("pessoas")[0], "id"), S(c.GetProperty("pessoas")[1], "id"));
        Dictionary<string, string> campos = new() { [$"r_{dita}"] = "Vai", [$"de_r_{dita}"] = "Pendente", [$"r_{osmar}"] = "Vai", [$"de_r_{osmar}"] = "Pendente", ["de_recado"] = "", [$"de_c_{osmar}"] = "" };
        var primeiro = Com(campos, ("recado", "Oi"), ($"c_{osmar}", "Leite"));
        var segundo = Com(campos, ("recado", "Oi, gente"), ($"r_{osmar}", "NaoVai"), ($"c_{osmar}", ""));
        await Manda(site.Abrir(), rota, primeiro);
        Assert.DoesNotContain("erro", await Manda(site.Abrir(), rota, Depois(segundo, primeiro)));
        // Mudou de ideia de novo, sem mexer no que Seu Osmar não come: a restrição volta com ele.
        Assert.DoesNotContain("erro", await Manda(site.Abrir(), rota, Depois(primeiro, primeiro, segundo)));
        async Task<(string?, string?, string?)> Como() { var x = await Primeiro(n, e, "convites"); var p = x.GetProperty("pessoas")[1]; return (S(x, "recado"), S(p, "resposta"), S(p, "restricao")); }
        Assert.Equal(("Oi", "Vai", "Leite"), await Como());
        // Outra pessoa da família mudou no intervalo: isso ainda aparece.
        await Manda(site.Abrir(), rota, new() { [$"r_{dita}"] = "Vai", [$"r_{osmar}"] = "Vai", ["recado"] = "Da outra" });
        Assert.Contains("erro=jarespondido", await Manda(site.Abrir(), rota, Depois(segundo, primeiro)));
        Assert.Equal(("Da outra", "Vai", "Leite"), await Como());
    }

    [Fact]
    public async Task A_proposta_da_reuniao_depois_de_uma_queda()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/fornecedores", new() { ["novoItem"] = "Bolo", ["tipo"] = "bolo", ["nome"] = "Lu", ["porPessoa"] = "nao" });
        var rota = $"{e}/fornecedores/{S(await Primeiro(n, e, "fornecedores"), "id")}/proposta";
        static Dictionary<string, string> De(string preco) => new() { ["preco"] = preco, ["de_preco"] = "" };
        Assert.Contains(Salvo, await Manda(n, rota, De("5000")));
        Assert.Contains("erro=mudouproposta", await Manda(n, rota, De("4500")));
        Assert.Contains(Salvo, await Manda(n, rota, Depois(De("4500"), De("5.000,00"), De("5 mil"))));
        Assert.Contains("erro=mudouproposta", await Manda(n, rota, Depois(De("4000"), De("5000"))));
        foreach (var errado in new[] { "5 mil", "4500.00", "4,500" }) Assert.Contains("erro=valor", await Manda(n, rota, De(errado)));
    }

    [Fact]
    public async Task Um_campo_igual_nao_prova_que_a_resposta_e_da_mesma_pessoa()
    {
        foreach (var doCasal in new[] { false, true })
        {
            var (n, e, endereco) = await NoAr();
            var c = await Primeiro(n, e, "convites");
            var (publica, dita, osmar) = ($"/c/{endereco}/{S(c, "codigo")}/presenca", S(c.GetProperty("pessoas")[0], "id"), S(c.GetProperty("pessoas")[1], "id"));
            // Este envio nunca chegou. Enquanto isso, Seu Osmar respondeu "Vai" no aparelho dele e escreveu a alergia.
            Dictionary<string, string> perdido = new() { [$"r_{dita}"] = "Vai", [$"de_r_{dita}"] = "Pendente", [$"de_c_{dita}"] = "", [$"r_{osmar}"] = "Vai", [$"de_r_{osmar}"] = "Pendente", [$"de_c_{osmar}"] = "", ["de_recado"] = "", ["de_nome"] = S(c, "nome")!, [$"de_p_{dita}"] = S(c.GetProperty("pessoas")[0], "nome")!, [$"de_p_{osmar}"] = S(c.GetProperty("pessoas")[1], "nome")! };
            await Manda(site.Abrir(), publica, Com(perdido, ($"c_{osmar}", "camarão, alergia grave")));
            var (quem, rota) = doCasal ? (n, $"{e}/convites/{S(c, "id")}") : (site.Abrir(), publica);
            Assert.Contains(doCasal ? "erro=mudouconvite" : "erro=jarespondido", await Manda(quem, rota, Depois(Com(perdido, ($"r_{osmar}", "NaoVai")), perdido)));
            var p = (await Primeiro(n, e, "convites")).GetProperty("pessoas")[1];
            Assert.Equal(("Vai", "camarão, alergia grave"), (S(p, "resposta"), S(p, "restricao")));
            // Se o envio dela tivesse gravado tudo aquilo, seria a mesma pessoa mudando de ideia.
            Assert.DoesNotContain("erro", await Manda(quem, rota, Depois(Com(perdido, ($"r_{osmar}", "NaoVai")), Com(perdido, ($"c_{osmar}", "camarão, alergia grave")))));
        }
    }

    /// <summary>A resposta de uma pessoa se perdeu depois de gravar, o casal pôs mais alguém no convite e outra pessoa respondeu por ele, com a alergia.</summary>
    [Theory]
    [InlineData(false, "NaoVai", "")]
    [InlineData(false, "Vai", "leite")]
    [InlineData(true, "NaoVai", "")]
    [InlineData(true, "Vai", "leite")]
    public async Task Quem_entrou_depois_da_queda_continua_protegido(bool doCasal, string resposta, string restricao)
    {
        var (n, e, endereco) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        var (publica, doPainel) = ($"/c/{endereco}/{S(c, "codigo")}/presenca", $"{e}/convites/{S(c, "id")}");
        var (quem, rota, conflito) = doCasal ? (n, doPainel, "erro=mudouconvite") : (site.Abrir(), publica, "erro=jarespondido");
        async Task<JsonElement[]> Pessoas() => [.. (await Primeiro(n, e, "convites")).GetProperty("pessoas").EnumerateArray()];
        // O que a tela mostra de cada um, no formato do formulário.
        static Dictionary<string, string> Base(IEnumerable<JsonElement> pessoas, string nome) => Com(pessoas.Aggregate(new Dictionary<string, string>(), (x, p) =>
            Com(x, ($"de_r_{S(p, "id")}", S(p, "resposta")), ($"de_c_{S(p, "id")}", S(p, "restricao") ?? ""), ($"de_p_{S(p, "id")}", S(p, "nome")))), ("de_nome", nome), ("de_recado", ""));
        var antes = await Pessoas();
        var (dita, osmar) = (S(antes[0], "id"), S(antes[1], "id"));
        var perdido = Com(Base(antes, S(c, "nome")!), ($"r_{dita}", "Vai"), ($"r_{osmar}", "Vai"));

        Assert.DoesNotContain("erro", await Manda(quem, rota, perdido));   // gravou, e a resposta se perdeu
        Assert.Contains(Salvo, await Manda(n, doPainel, new() { ["novas"] = "Teo" }));
        var teo = S((await Pessoas())[2], "id");
        Assert.DoesNotContain("erro", await Manda(site.Abrir(), publica, new() { [$"r_{dita}"] = "Vai", [$"r_{osmar}"] = "Vai", [$"r_{teo}"] = "Vai", [$"c_{teo}"] = "camarão, alergia grave" }));

        // Esta tela viu o Teo ainda sem resposta.
        var agora = Com(perdido, ($"de_r_{teo}", "Pendente"), ($"de_c_{teo}", ""), ($"de_p_{teo}", "Teo"), ($"r_{teo}", resposta), ($"c_{teo}", restricao));
        async Task<(string?, string?)> Teo() { var p = (await Pessoas())[2]; return (S(p, "resposta"), S(p, "restricao")); }
        Assert.Contains(conflito, await Manda(quem, rota, agora));
        Assert.Contains(conflito, await Manda(quem, rota, Depois(agora, perdido)));
        Assert.Contains(conflito, await Manda(quem, rota, Depois(agora, perdido, Com(agora, ($"c_{teo}", "ovo")))));   // e outro envio com ele, que nunca chegou
        foreach (var lixo in new[] { "[{}]", "[{\"recado\":\"\"}]", $"[{{\"nome\":\"{S(c, "nome")}\"}}]" }) Assert.Contains(conflito, await Manda(quem, rota, Com(agora, ("semResposta", lixo))));
        Assert.Equal(("Vai", "camarão, alergia grave"), await Teo());

        // Quem estava no envio continua sendo da mesma pessoa, que pode mudar de ideia sem acusar ninguém.
        var soOsmar = Com(perdido, ($"r_{osmar}", "NaoVai"), ($"r_{teo}", "Vai"), ($"de_r_{teo}", "Pendente"), ($"de_c_{teo}", ""), ($"de_p_{teo}", "Teo"));
        Assert.Contains(conflito, await Manda(quem, rota, soOsmar));
        Assert.DoesNotContain("erro", await Manda(quem, rota, Depois(soOsmar, perdido)));
        Assert.Equal(("NaoVai", ("Vai", "camarão, alergia grave")), (S((await Pessoas())[1], "resposta"), await Teo()));
        // E se foi ela mesma quem respondeu pelo Teo em um envio que gravou, também.
        var comTeo = Com(soOsmar, ($"c_{teo}", "camarão, alergia grave"));
        Assert.DoesNotContain("erro", await Manda(quem, rota, Depois(Com(soOsmar, ($"r_{teo}", resposta), ($"c_{teo}", restricao)), perdido, comTeo)));
        Assert.Equal((resposta, restricao), (((await Teo()).Item1), (await Teo()).Item2 ?? ""));
    }

    [Fact]
    public async Task Um_envio_sem_ninguem_nao_prova_nada()
    {
        var (n, e, endereco) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        var respostas = c.GetProperty("pessoas").EnumerateArray().ToDictionary(p => $"r_{S(p, "id")}", _ => "Vai");
        // A tela mostrava outro recado e outro nome, que alguém já trocou.
        var recado = Com(respostas, ("recado", "Oi, gente"), ("de_recado", "Oi"));
        foreach (var vazio in new[] { "[{}]", "[{\"recado\":\"\"}]" }) Assert.Contains("erro=jarespondido", await Manda(site.Abrir(), $"/c/{endereco}/{S(c, "codigo")}/presenca", Com(recado, ("semResposta", vazio))));
        Dictionary<string, string> nome = new() { ["nome"] = "Avós", ["de_nome"] = "Vó e Vô" };
        Assert.Contains("erro=mudouconvite", await Manda(n, $"{e}/convites/{S(c, "id")}", Depois(nome, new Dictionary<string, string> { ["nome"] = S(c, "nome")! })));
    }

    [Fact]
    public async Task Preco_igual_e_por_fora_diferente_e_de_outra_pessoa()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/fornecedores", new() { ["novoItem"] = "Bolo", ["tipo"] = "bolo", ["nome"] = "Lu", ["porPessoa"] = "nao" });
        var rota = $"{e}/fornecedores/{S(await Primeiro(n, e, "fornecedores"), "id")}/proposta";
        Dictionary<string, string> perdido = new() { ["preco"] = "5000", ["de_preco"] = "", ["de_porFora"] = "0" };
        await Manda(n, rota, Com(perdido, ("porFora", "200")));
        Assert.Contains("erro=mudouproposta", await Manda(n, rota, Depois(Com(perdido, ("preco", "4500")), perdido)));
        Assert.Contains(Salvo, await Manda(n, rota, Depois(perdido, perdido)));   // o mesmo toque de novo não muda nada
        var f = await Primeiro(n, e, "fornecedores");
        Assert.Equal((500000, 20000), (f.GetProperty("preco").GetInt32(), f.GetProperty("porFora").GetInt32()));
        // Gravou, a resposta caiu, e a pessoa mudou de ideia: o preço novo vale, sem acusar outra pessoa.
        await Manda(n, rota, new() { ["preco"] = "5000", ["porFora"] = "0" });
        Assert.Contains(Salvo, await Manda(n, rota, Depois(Com(perdido, ("preco", "3000"), ("de_preco", "3000")), Com(perdido, ("de_preco", "3000")))));
        Assert.Equal(300000, (await Primeiro(n, e, "fornecedores")).GetProperty("preco").GetInt32());
    }

    [Fact]
    public async Task Nome_antigo_com_telefone_nao_trava_a_versao_do_salao()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/salao", new() { ["pecas"] = "[{\"tipo\":\"Redonda\",\"nome\":\"Mesa 1\",\"lugares\":8,\"x\":0,\"y\":0,\"giro\":0}]" });
        const string velho = "Tia Nice (11) 98765-4321";
        using (var escopo = site.Services.CreateScope())
            await escopo.ServiceProvider.GetRequiredService<Plataforma.Web.Dados.AppDb>().Pecas.IgnoreQueryFilters().Where(p => p.EventoId == Guid.Parse(e.Substring(3))).ExecuteUpdateAsync(s => s.SetProperty(p => p.Nome, velho));
        Assert.Contains(Salvo, await Manda(n, e + "/versoes", new() { ["nome"] = "No jardim" }));
        var v = await Primeiro(n, e, "versoes");
        var rota = $"{e}/versoes/{S(v, "id")}";
        static string Mesa(string nome, int x) => $"{{\"pecas\":[{{\"id\":\"a\",\"tipo\":\"Redonda\",\"nome\":\"{nome}\",\"lugares\":8,\"x\":{x},\"y\":0,\"giro\":0}}],\"lugares\":{{}}}}";
        Assert.Contains(Salvo, await Manda(n, rota, new() { ["desenho"] = Mesa(velho, 2), ["numero"] = v.GetProperty("numero").ToString() }));
        v = await Primeiro(n, e, "versoes");
        Assert.Contains("erro=nomecomchave", await Manda(n, rota, new() { ["desenho"] = Mesa("Pix (11) 91234-5678", 2), ["numero"] = v.GetProperty("numero").ToString() }));
    }

    [Fact]
    public async Task Apagar_um_item_enquanto_a_outra_pessoa_salva_o_fornecedor_dele_nao_falha()
    {
        var (n, e) = await site.Casal();
        for (var i = 0; i < 6; i++)
        {
            await Manda(n, e + "/fornecedores", new() { ["novoItem"] = "Bolo " + i, ["tipo"] = "bolo", ["nome"] = "Lu", ["preco"] = "900", ["porPessoa"] = "nao" });
            var f = await Primeiro(n, e, "fornecedores");
            var (rota, item) = ($"{e}/fornecedores/{S(f, "id")}", S(f, "itemId"));
            await Manda(n, rota + "/escolher", []);
            await Task.WhenAll(Enumerable.Range(0, 6).Select(k => k == 3 ? Mandar(n, $"{e}/orcamento/{item}/excluir", []) : Mandar(n, rota, new() { ["tipo"] = "bolo", ["nome"] = "Lu", ["preco"] = $"{1000 + k}", ["porPessoa"] = "nao" }))
                .Select(async r => Assert.NotEqual(HttpStatusCode.InternalServerError, (await r).StatusCode)));
        }
    }

    [Fact]
    public async Task Trocar_o_link_do_convite_fecha_o_antigo_e_guarda_a_resposta()
    {
        var (n, e, endereco) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        var (rota, velho) = ($"{e}/convites/{S(c, "id")}/link", S(c, "codigo")!);
        Assert.Contains(Salvo, await Manda(n, rota, new() { ["codigo"] = velho }));
        var novo = S(await Primeiro(n, e, "convites"), "codigo");
        Assert.NotEqual(velho, novo);
        Assert.Contains(Salvo, await Manda(n, rota, new() { ["codigo"] = velho }));   // o toque repetido não troca o que acabou de ser mandado
        Assert.Equal(novo, S(await Primeiro(n, e, "convites"), "codigo"));
        Assert.Equal(HttpStatusCode.NotFound, (await site.Abrir().Http.GetAsync($"/api/c/{endereco}/{velho}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Http.GetAsync($"/api/c/{endereco}/{novo}")).StatusCode);
    }

    [Fact]
    public async Task Nome_que_o_convidado_le_nao_leva_chave_pix()
    {
        var (n, e, _) = await NoAr();
        var c = await Primeiro(n, e, "convites");
        const string golpe = "Pix golpe@exemplo.com";
        var (rota, dita) = ($"{e}/convites/{S(c, "id")}", S(c.GetProperty("pessoas")[0], "id"));
        Assert.Contains("erro=nomecomchave", await Manda(n, e + "/convites", new() { ["lista"] = "Tia Nice\n" + golpe }));
        foreach (var campo in new[] { "nome", "novas", $"p_{dita}" }) Assert.Contains("erro=nomecomchave", await Manda(n, rota, new() { [campo] = golpe }));
        string Mesa(string nome) => JsonSerializer.Serialize(new[] { new { tipo = "Redonda", nome, lugares = 8, x = 0, y = 0, giro = 0 } });
        Assert.Contains("erro=nomecomchave", await Manda(n, e + "/salao", new() { ["pecas"] = Mesa(golpe) }));
        Assert.Contains(Salvo, await Manda(n, e + "/salao", new() { ["pecas"] = Mesa("Mesa 1") }));
        Assert.Contains("erro=nomecomchave", await Manda(n, $"{e}/salao/{S(await Primeiro(n, e, "salao"), "id")}", new() { ["nome"] = golpe }));
        Assert.Equal(1, (await Tudo(n, e)).GetProperty("convites").GetArrayLength());
    }

    [Fact]
    public async Task Convite_com_nomes_compridos_nao_perde_ninguem()
    {
        var (n, e) = await site.Casal();
        await Manda(n, e + "/convites", new() { ["lista"] = "Maria Aparecida de Albuquerque Cavalcanti, José Antônio Vasconcelos de Oliveira Filho, Ana\n" + string.Join(", ", Enumerable.Range(1, 20).Select(i => $"Convidado{i:00} da Silva")) });
        var l = (await Tudo(n, e)).GetProperty("convites");
        Assert.Equal("Maria, José e Ana", S(l[0], "nome"));
        Assert.Equal("Convidado01, Convidado02, Convidado03, Convidado04, Convidado05 e mais 15", S(l[1], "nome"));
    }

    [Fact]
    public async Task Senha_trocada_derruba_a_outra_sessao_na_hora_e_o_link_guardado()
    {
        var (n, e) = await site.Casal();
        var link = S((await Tudo(n, e)).GetProperty("evento"), "convite");
        var email = await site.NoBanco(async db => { var id = Guid.Parse(e.Split('/')[2]); return await db.Eventos.IgnoreQueryFilters().Where(x => x.Id == id).Select(x => x.Membros[0].Usuario!.Email!).SingleAsync(); });
        var outra = site.Abrir();
        await Manda(outra, "/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa" });
        Assert.Equal(HttpStatusCode.OK, (await outra.Http.GetAsync("/api" + e)).StatusCode);
        // O site ainda fora do ar só abre para quem cuida dele, e o buffet abre com o link que ela pode ter guardado.
        var x = "t-" + Guid.NewGuid().ToString("N")[..12];
        await Manda(n, e + "/site", new() { ["endereco"] = x });
        Assert.Equal(HttpStatusCode.OK, (await outra.Http.GetAsync("/api/c/" + x)).StatusCode);
        await Manda(n, e + "/buffet", new() { ["link"] = "sim" });
        var buffet = "/api/buffet/" + S(await Tudo(n, e), "buffet");

        await Manda(site.Abrir(), "/conta/esqueci", new() { ["email"] = email });
        var endereco = System.Text.RegularExpressions.Regex.Match((await site.EmailsPara(email)).Last(), @"/nova-senha\?u=(\S+)&t=(\S+)");
        Assert.Contains("senha-trocada", await Manda(site.Abrir(), "/conta/nova-senha", new() { ["u"] = endereco.Groups[1].Value, ["t"] = endereco.Groups[2].Value, ["senha"] = "outra frase boa" }));

        Assert.Equal(HttpStatusCode.Unauthorized, (await outra.Http.GetAsync("/api" + e)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Mandar(outra, e + "/convite/novo", [])).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Http.GetAsync("/api/c/" + x)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Http.GetAsync(buffet)).StatusCode);
        Assert.Contains("O link do buffet foi desligado", string.Concat(await site.EmailsPara(email, 2)));
        var estranho = site.Abrir();
        await estranho.CriarConta("Estranho");
        Assert.Contains("erro=link", await Manda(estranho, "/convite/" + link, []));
        var dona = site.Abrir();
        await Manda(dona, "/conta/entrar", new() { ["email"] = email, ["senha"] = "outra frase boa" });
        Assert.Equal(HttpStatusCode.OK, (await dona.Http.GetAsync("/api" + e)).StatusCode);
    }

    [Fact]
    public async Task Entrar_e_sair_sem_parar_tem_limite()
    {
        var (n, e) = await site.Casal("Dona");
        var par = site.Abrir();
        await par.CriarConta("Par");
        var dele = S(await Json(par, "/api/eu"), "id");
        for (var vez = 0; vez < 6; vez++)
        {
            Assert.DoesNotContain("erro", await Manda(par, "/convite/" + S((await Tudo(n, e)).GetProperty("evento"), "convite"), []));
            Assert.Contains(Salvo, await Manda(n, $"{e}/pessoas/{dele}/tirar", new() { ["senha"] = "uma frase boa" }));
            await Manda(n, e + "/convite/novo", []);
        }
        var link = "/convite/" + S((await Tudo(n, e)).GetProperty("evento"), "convite");
        Assert.Contains("erro=muitasentradas", await Manda(par, link, []));
        Assert.Equal(HttpStatusCode.OK, (await par.Http.GetAsync("/api" + link)).StatusCode);   // a recusa não gasta o link
    }

    [Fact]
    public async Task Enderecos_e_casamentos_de_uma_conta_tem_limite()
    {
        var (n, e, primeiro) = await NoAr();
        string Novo() => "t-" + Guid.NewGuid().ToString("N")[..12];
        for (var vez = 0; vez < 9; vez++) Assert.Contains(Salvo, await Manda(n, e + "/site", new() { ["endereco"] = Novo() }));
        Assert.Contains("erro=muitosenderecos", await Manda(n, e + "/site", new() { ["endereco"] = Novo() }));
        // Tirar do ar antes de trocar não abre outra porta.
        Assert.Contains(Salvo, await Manda(n, e + "/site", new() { ["publicado"] = "nao" }));
        Assert.Contains(Salvo, await Manda(n, e + "/site", new() { ["endereco"] = Novo() }));
        Assert.Contains("erro=muitosenderecos", await Manda(n, e + "/site", new() { ["publicado"] = "sim" }));
        Assert.Contains(Salvo, await Manda(n, e + "/site", new() { ["endereco"] = primeiro }));   // voltar a um que já é deles vale

        var (m, _) = await site.Casal();
        for (var vez = 1; vez < 20; vez++) Assert.DoesNotContain("erro", await Manda(m, "/eventos", new() { ["nome"] = "Outra", ["tipo"] = "Casamento" }));
        Assert.Contains("erro=muitoscasamentos", await Manda(m, "/eventos", new() { ["nome"] = "Mais uma", ["tipo"] = "Casamento" }));
    }

    [Theory]
    [InlineData("/painel", "/painel")]
    [InlineData("/\u00a0/outro", "/eventos")]
    [InlineData("/painel\u2028x", "/eventos")]
    public async Task O_destino_depois_de_entrar_so_aceita_endereco_simples(string voltar, string vai)
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        Assert.StartsWith(vai, await Manda(site.Abrir(), "/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa", ["voltar"] = voltar }));
    }

    [Fact]
    public async Task Apagar_a_conta_e_criar_de_novo_nao_devolve_os_chutes_do_codigo()
    {
        var email = $"{Guid.NewGuid():N}@exemplo.test";
        var chutes = 0;
        for (var conta = 0; conta < 4; conta++)
        {
            var n = site.Abrir();
            await Manda(n, "/conta/criar", new() { ["nome"] = "Lia", ["email"] = email, ["senha"] = "uma frase boa" });
            var certo = (await site.Codigos(email, conta + 1))[^1];
            for (var i = 0; i < 10; i++)
            {
                var r = await Manda(n, "/conta/confirmar", new() { ["codigo"] = certo == "000000" ? "111111" : "000000" });
                if (r.EndsWith("erro=codigo")) chutes++; else Assert.Contains("erro=codigotravadohoje", r);
            }
            if (conta == 0) for (var i = 0; i < 25; i++) Assert.EndsWith("erro=codigotravado", await Manda(n, "/conta/confirmar", new() { ["codigo"] = certo }));   // recusado sem conferir não gasta o dia
            await site.NoBanco(db => db.Users.Where(u => u.Email == email).ExecuteDeleteAsync());
        }
        Assert.Equal(30, chutes);
    }
}
