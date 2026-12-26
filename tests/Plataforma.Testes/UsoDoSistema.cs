using System.Net;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace Plataforma.Testes;

[Collection("site")]
public class UsoDoSistema(Site site)
{
    [Fact]
    public async Task Paginas_publicas_abrem()
    {
        var n = site.Abrir();
        foreach (var p in new[] { "/", "/entrar", "/criar-conta", "/esqueci-a-senha", "/nova-senha", "/saude" })
            Assert.Equal(HttpStatusCode.OK, (await n.Ver(p)).Status);
        var r = await n.Ver("/nao-existe");
        Assert.Equal(HttpStatusCode.NotFound, r.Status);
        Assert.Contains("Esta página não existe", r.Html);
    }

    [Fact]
    public async Task Formulario_sem_codigo_de_seguranca_e_recusado()
    {
        var (n, evento) = await site.Casal();
        var r = await n.Http.PostAsync(evento + "/aportes", new FormUrlEncodedContent(new Dictionary<string, string> { ["quem"] = "x", ["valor"] = "10", ["data"] = "2026-01-01" }));
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Theory]
    [InlineData("https://golpe.test")]
    [InlineData("//golpe.test")]
    [InlineData("/\\golpe.test")]
    public async Task Login_nunca_leva_para_outro_site(string voltar)
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        await n.Enviar("/eventos/novo", "/conta/sair", []);
        var r = await n.Enviar("/entrar", "/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa", ["voltar"] = voltar });
        Assert.Equal("/eventos", r.Destino);
    }

    [Fact]
    public async Task Cinco_senhas_erradas_travam_a_conta()
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        var outro = site.Abrir();
        for (var i = 0; i < 5; i++)
            Assert.Contains("erro=login", (await outro.Enviar("/entrar", "/conta/entrar", new() { ["email"] = email, ["senha"] = "errada" })).Destino);
        Assert.Contains("erro=login", (await outro.Enviar("/entrar", "/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa" })).Destino);
    }

    [Fact]
    public async Task Trocar_a_senha_pelo_email_simulado()
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        await n.Enviar("/esqueci-a-senha", "/conta/esqueci", new() { ["email"] = email });
        var texto = Directory.GetFiles(site.PastaDeEmails).Select(File.ReadAllText).Single(t => t.Contains(email));
        Assert.StartsWith("SIMULADO", texto);
        var link = Regex.Match(texto, @"/nova-senha\?u=(\S+)&t=(\S+)");
        var campos = new Dictionary<string, string> { ["u"] = link.Groups[1].Value, ["t"] = link.Groups[2].Value, ["senha"] = "outra frase boa" };
        var visitante = site.Abrir();
        Assert.Contains("aviso=senha-trocada", (await visitante.Enviar(link.Value, "/conta/nova-senha", new(campos))).Destino);
        Assert.Contains("erro=link", (await visitante.Enviar(link.Value, "/conta/nova-senha", new(campos))).Destino); // só vale uma vez
        Assert.Equal("/eventos", (await visitante.Enviar("/entrar", "/conta/entrar", new() { ["email"] = email, ["senha"] = "outra frase boa" })).Destino);
    }

    [Fact]
    public async Task Do_dinheiro_guardado_ao_contrato_pago()
    {
        var (n, evento) = await site.Casal(meta: "10.000");
        await n.Enviar(evento + "/aportes", evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "2.500,50", ["data"] = "2026-01-01" });
        var item = (await n.Enviar(evento + "/orcamento", evento + "/orcamento", new() { ["categoria"] = "Local", ["descricao"] = "Salão", ["previsto"] = "900" })).Destino!.Split('?')[0];
        await n.Enviar(item, item + "/contrato", new() { ["valor"] = "1.000", ["entrada"] = "100", ["parcelas"] = "7", ["primeira"] = "2027-01-31" });

        var parcelas = await site.NoBanco(db => db.Parcelas.IgnoreQueryFilters().Where(p => p.ItemId == Guid.Parse(item.Split('/', 5)[4])).OrderBy(p => p.Numero).ToListAsync());
        Assert.Equal(8, parcelas.Count);
        Assert.Equal(1000m, parcelas.Sum(p => p.Valor));
        Assert.Equal(new DateOnly(2027, 2, 28), parcelas[1].Vencimento);

        await n.Enviar(item, $"{evento}/parcelas/{parcelas[0].Id}", new() { ["pago"] = "sim", ["voltar"] = item });
        var painel = (await n.Ver(evento)).Html;
        Assert.Contains("R$ 2.400,50", painel);   // disponível = 2.500,50 - 100
        Assert.Contains("25% de R$ 10.000,00", painel);

        // Com parcela paga, o contrato e o item ficam protegidos.
        Assert.Contains("erro=pago", (await n.Enviar(item, item + "/contrato", new() { ["valor"] = "1", ["parcelas"] = "1", ["primeira"] = "2027-01-31" })).Destino);
        Assert.Contains("erro=pago", (await n.Enviar(item, item + "/excluir", [])).Destino);
    }

    [Theory]
    [InlineData("0", "erro=valor")]
    [InlineData("-5", "erro=valor")]
    [InlineData("1.5", "erro=valor")]
    [InlineData("999999999999", "erro=valor")]
    [InlineData("0,01", "?novo=")]
    [InlineData("100000000", "?novo=")]
    public async Task Valores_no_limite(string valor, string esperado)
    {
        var (n, evento) = await site.Casal();
        var r = await n.Enviar(evento + "/aportes", evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = valor, ["data"] = "2026-01-01" });
        Assert.Contains(esperado, r.Destino);
        Assert.Equal(HttpStatusCode.OK, (await n.Ver(evento)).Status);
    }

    [Fact]
    public async Task Painel_com_meta_zero_data_passada_e_meta_batida()
    {
        var (n, evento) = await site.Casal(meta: "");
        Assert.Contains("Faltam duas respostas", (await n.Ver(evento)).Html);

        await n.Enviar(evento + "/ajustes", evento + "/ajustes", new() { ["nome"] = "Festa", ["data"] = "2020-01-01", ["meta"] = "100" });
        Assert.Contains("A data já passou", (await n.Ver(evento)).Html);

        await n.Enviar(evento + "/aportes", evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "150", ["data"] = "2020-01-01" });
        Assert.Contains("Meta batida", (await n.Ver(evento)).Html);
    }

    [Fact]
    public async Task Texto_malicioso_aparece_como_texto()
    {
        var (n, evento) = await site.Casal();
        await n.Enviar(evento + "/ajustes", evento + "/ajustes", new() { ["nome"] = "<script>alert(1)</script>", ["data"] = "", ["meta"] = "" });
        var bruto = await n.Http.GetStringAsync(evento);
        Assert.DoesNotContain("<script>alert", bruto);
        Assert.Contains("&lt;script&gt;alert", bruto);
    }

    [Fact]
    public async Task Cada_valor_guardado_coloca_alguem_a_mesa()
    {
        var (n, evento) = await site.Casal(meta: "10.000");
        async Task<string> Item(string nome, string valor, string unidades = "", string nomes = "") => (await n.Enviar(evento + "/orcamento", evento + "/orcamento",
            new() { ["categoria"] = "Festa", ["descricao"] = nome, ["previsto"] = valor, ["unidades"] = unidades, ["nomes"] = nomes })).Destino!.Split('?')[0];
        async Task<string> Guardar(string valor) => (await n.Ver((await n.Enviar(evento + "/aportes", evento + "/aportes",
            new() { ["quem"] = "Lia", ["valor"] = valor, ["data"] = "2026-01-01" })).Destino!)).Html;

        await Item("Jantar", "1.000", "10", "Vó Lourdes\nTio Zeca");
        var bolo = await Item("Bolo", "300");
        Assert.Contains("Com mais R$ 100,00, entra Vó Lourdes.", (await n.Ver(evento)).Html);
        Assert.Contains("entrou na festa: Vó Lourdes.", await Guardar("120"));
        Assert.Contains("Com mais R$ 80,00, entra Tio Zeca.", (await n.Ver(evento)).Html);

        // Mudou a prioridade: o bolo passa na frente e o dinheiro vai para ele.
        await n.Enviar(bolo, bolo + "/mover", new() { ["para"] = "cima" });
        Assert.Contains("Com mais R$ 180,00, Bolo fica coberto.", (await n.Ver(evento)).Html);
        Assert.Contains("entrou na festa: Bolo; Vó Lourdes, Tio Zeca e mais 8 em Jantar.", await Guardar("1.180"));
        Assert.Contains("a festa inteira já cabe", (await n.Ver(evento)).Html);
    }

    [Fact]
    public async Task Demonstracao_do_convidado_avisa_que_e_simulada()
    {
        const string pagina = "/demonstracao/convidado";
        var n = site.Abrir();
        Assert.Contains("Nenhum pagamento acontece", (await n.Ver(pagina)).Html);
        var r = await n.Enviar(pagina, pagina, new() { ["celia"] = "vou", ["osvaldo"] = "nao", ["valor"] = "35", ["quando"] = "mar" });
        var html = (await n.Ver(r.Destino!)).Html;
        Assert.Contains("Pagamento simulado", html);
        Assert.Contains("R$ 35,00 previstos para março", html);
        Assert.Contains("1 de 2 confirmado", html);
        Assert.Contains("erro=valor", (await n.Enviar(pagina, pagina, new() { ["celia"] = "vou", ["osvaldo"] = "vou", ["valor"] = "-1" })).Destino);
        Assert.Contains("erro=texto", (await n.Enviar(pagina, pagina, new() { ["valor"] = "" })).Destino);
        // Sem conexão constante com o servidor: a página do convidado não carrega o Blazor.
        Assert.DoesNotContain("blazor", (await n.Ver(pagina)).Html);
    }

    /// <summary>O simulador recebe os dados do servidor. Um tipo que o navegador não conhece deixa a tela parada, sem erro no servidor.</summary>
    [Fact]
    public async Task Os_dados_do_simulador_chegam_ao_navegador()
    {
        var (n, evento) = await site.Casal();
        var item = (await n.Enviar(evento + "/orcamento", evento + "/orcamento", new() { ["categoria"] = "Local", ["descricao"] = "Salão", ["previsto"] = "900" })).Destino!.Split('?')[0];
        await n.Enviar(item, item + "/contrato", new() { ["valor"] = "900", ["parcelas"] = "3", ["primeira"] = "2089-02-10" });
        var marcador = System.Text.RegularExpressions.Regex.Match(await n.Http.GetStringAsync(evento + "/podemos-fechar"), "\"parameterDefinitions\":\"([^\"]+)\"");
        Assert.True(marcador.Success);
        var json = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(marcador.Groups[1].Value));
        Assert.Contains("Compromissos", json);
        Assert.Contains("Plataforma.Nucleo.Pagamento[]", json);
        Assert.DoesNotContain("Plataforma.Web", json);
    }

    [Fact]
    public async Task Dinheiro_prometido_nao_conta_como_guardado()
    {
        var (n, evento) = await site.Casal();
        var r = await n.Enviar(evento + "/aportes", evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "10.000", ["data"] = "2090-01-01" });
        Assert.Contains("erro=futuro", r.Destino);
        Assert.Contains("Já guardado: R$ 0,00", (await n.Ver(evento + "/aportes")).Html);
    }

    [Fact]
    public async Task Cabecalhos_de_protecao_em_todas_as_paginas()
    {
        foreach (var pagina in new[] { "/", "/entrar", "/nao-existe", "/demonstracao/convidado" })
        {
            var r = await site.Abrir().Http.GetAsync(pagina);
            var csp = r.Headers.GetValues("Content-Security-Policy").Single();
            Assert.Contains("frame-ancestors 'none'", csp);
            Assert.DoesNotContain("unsafe-inline", csp);
        }
    }
}
