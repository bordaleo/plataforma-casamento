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
        foreach (var p in new[] { "/", "/entrar", "/painel", "/convite/qualquer", "/saude" })
            Assert.Equal(HttpStatusCode.OK, (await n.Ver(p)).Status);
        var r = await n.Ver("/nao-existe");
        Assert.Equal(HttpStatusCode.NotFound, r.Status);
        Assert.Contains("página 404", r.Html);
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
        await n.Enviar("/conta/sair", []);
        var r = await n.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa", ["voltar"] = voltar });
        Assert.Equal("/eventos", r.Destino);
    }

    [Fact]
    public async Task Cinco_senhas_erradas_travam_a_conta()
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        var outro = site.Abrir();
        for (var i = 0; i < 5; i++)
            Assert.Contains("erro=login", (await outro.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "errada" })).Destino);
        Assert.Contains("erro=login", (await outro.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa" })).Destino);
    }

    [Fact]
    public async Task Trocar_a_senha_pelo_email_simulado()
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        await n.Enviar("/conta/esqueci", new() { ["email"] = email });
        var texto = Directory.GetFiles(site.PastaDeEmails).Select(File.ReadAllText).Single(t => t.Contains(email));
        Assert.StartsWith("SIMULADO", texto);
        var link = Regex.Match(texto, @"/nova-senha\?u=(\S+)&t=(\S+)");
        var campos = new Dictionary<string, string> { ["u"] = link.Groups[1].Value, ["t"] = link.Groups[2].Value, ["senha"] = "outra frase boa" };
        var visitante = site.Abrir();
        Assert.Contains("aviso=senha-trocada", (await visitante.Enviar("/conta/nova-senha", new(campos))).Destino);
        Assert.Contains("erro=link", (await visitante.Enviar("/conta/nova-senha", new(campos))).Destino); // só vale uma vez
        Assert.Equal("/eventos", (await visitante.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "outra frase boa" })).Destino);
    }

    [Fact]
    public async Task Do_dinheiro_guardado_ao_contrato_pago()
    {
        var (n, evento) = await site.Casal(meta: "10.000");
        await n.Enviar(evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "2.500,50", ["data"] = "2026-01-01" });
        var item = (await n.Enviar(evento + "/orcamento", new() { ["categoria"] = "Local", ["descricao"] = "Salão", ["previsto"] = "900" })).Destino!.Split('?')[0];
        await n.Enviar(item + "/contrato", new() { ["valor"] = "1.000", ["entrada"] = "100", ["parcelas"] = "7", ["primeira"] = "2027-01-31" });

        var parcelas = await site.NoBanco(db => db.Parcelas.IgnoreQueryFilters().Where(p => p.ItemId == Guid.Parse(item.Split('/', 5)[4])).OrderBy(p => p.Numero).ToListAsync());
        Assert.Equal(8, parcelas.Count);
        Assert.Equal(1000m, parcelas.Sum(p => p.Valor));
        Assert.Equal(new DateOnly(2027, 2, 28), parcelas[1].Vencimento);

        await n.Enviar($"{evento}/parcelas/{parcelas[0].Id}", new() { ["pago"] = "sim", ["voltar"] = item });
        var painel = await PainelNovo.Json(n, "/api" + evento);
        Assert.Equal(250_050, painel.GetProperty("aportes")[0].GetProperty("valor").GetInt64());
        Assert.Equal(10_000, painel.GetProperty("itens")[0].GetProperty("parcelas").EnumerateArray().Where(p => p.GetProperty("pagoEm").ValueKind != System.Text.Json.JsonValueKind.Null).Sum(p => p.GetProperty("valor").GetInt64()));

        // Com parcela paga, o contrato e o item ficam protegidos.
        Assert.Contains("erro=pago", (await n.Enviar(item + "/contrato", new() { ["valor"] = "1", ["parcelas"] = "1", ["primeira"] = "2027-01-31" })).Destino);
        Assert.Contains("erro=pago", (await n.Enviar(item + "/excluir", [])).Destino);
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
        var r = await n.Enviar(evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = valor, ["data"] = "2026-01-01" });
        Assert.Contains(esperado, r.Destino);
        Assert.Equal(HttpStatusCode.OK, (await n.Ver("/api" + evento)).Status);
    }

    [Fact]
    public async Task Evento_aceita_meta_vazia_e_data_que_ja_passou()
    {
        var (n, evento) = await site.Casal(meta: "");
        Assert.Equal(0, (await PainelNovo.Json(n, "/api" + evento)).GetProperty("evento").GetProperty("meta").GetInt64());
        await n.Enviar(evento + "/ajustes", new() { ["nome"] = "Festa", ["data"] = "2020-01-01", ["meta"] = "100" });
        var e = (await PainelNovo.Json(n, "/api" + evento)).GetProperty("evento");
        Assert.Equal(("2020-01-01", 10_000), (e.GetProperty("data").GetString(), e.GetProperty("meta").GetInt64()));
    }

    [Fact]
    public async Task Texto_malicioso_aparece_como_texto_na_pagina_do_convite()
    {
        var (n, evento) = await site.Casal();
        var endereco = "t-" + Guid.NewGuid().ToString("N")[..12];
        await n.Enviar(evento + "/ajustes", new() { ["nome"] = "<script>alert(1)</script>", ["data"] = "2090-05-10", ["meta"] = "" });
        await n.Enviar(evento + "/site", new() { ["endereco"] = endereco, ["local"] = "\"><img src=x>", ["publicado"] = "sim" });
        var bruto = await site.Abrir().Http.GetStringAsync("/c/" + endereco);
        Assert.DoesNotContain("<script>alert", bruto);
        Assert.DoesNotContain("<img", bruto);
        Assert.Contains("&lt;script&gt;alert", bruto);
        // Os dados em JSON nunca são lidos como página pelo navegador.
        var dados = await n.Http.GetAsync("/api" + evento);
        Assert.Equal("application/json", dados.Content.Headers.ContentType!.MediaType);
        Assert.Equal("nosniff", dados.Headers.GetValues("X-Content-Type-Options").Single());
    }

    [Fact]
    public async Task Mudar_a_prioridade_muda_a_ordem_do_painel()
    {
        var (n, evento) = await site.Casal();
        async Task<string> Item(string nome) => (await n.Enviar(evento + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = nome, ["previsto"] = "300" })).Destino!.Split('?')[0];
        async Task<string> Ordem() => string.Join(",", (await PainelNovo.Json(n, "/api" + evento)).GetProperty("itens").EnumerateArray().Select(i => i.GetProperty("nome").GetString()));
        await Item("Jantar");
        var bolo = await Item("Bolo");
        Assert.Equal("Jantar,Bolo", await Ordem());
        await n.Enviar(bolo + "/mover", new() { ["para"] = "cima" });
        Assert.Equal("Bolo,Jantar", await Ordem());
    }

    [Fact]
    public async Task Dinheiro_prometido_nao_conta_como_guardado()
    {
        var (n, evento) = await site.Casal();
        var r = await n.Enviar(evento + "/aportes", new() { ["quem"] = "Lia", ["valor"] = "10.000", ["data"] = "2090-01-01" });
        Assert.Contains("erro=futuro", r.Destino);
        Assert.Equal(0, (await PainelNovo.Json(n, "/api" + evento)).GetProperty("aportes").GetArrayLength());
    }

    [Fact]
    public async Task Cabecalhos_de_protecao_em_todas_as_paginas()
    {
        foreach (var pagina in new[] { "/", "/entrar", "/nao-existe", "/api/eu" })
        {
            var r = await site.Abrir().Http.GetAsync(pagina);
            var csp = r.Headers.GetValues("Content-Security-Policy").Single();
            Assert.Contains("frame-ancestors 'none'", csp);
            Assert.DoesNotContain("unsafe-inline", csp);
        }
    }
}
