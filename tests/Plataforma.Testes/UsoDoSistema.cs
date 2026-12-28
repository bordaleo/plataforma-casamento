using System.Net;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Plataforma.Web.Servicos;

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
    public async Task A_senha_nova_entra_mesmo_depois_de_errar_cinco_vezes()
    {
        var email = await site.Abrir().CriarConta("Lia");
        var v = site.Abrir();
        for (var i = 0; i < 5; i++) await v.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "senha errada" });
        await v.Enviar("/conta/esqueci", new() { ["email"] = email });
        var link = Regex.Match(Assert.Single(await site.EmailsPara(email)), @"/nova-senha\?u=(\S+)&t=(\S+)");
        Assert.Contains("aviso=senha-trocada", (await v.Enviar("/conta/nova-senha", new() { ["u"] = link.Groups[1].Value, ["t"] = link.Groups[2].Value, ["senha"] = "outra frase boa" })).Destino);
        Assert.Equal("/eventos", (await v.Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "outra frase boa" })).Destino);
        // Um link qualquer não solta conta nenhuma.
        var outra = await site.Abrir().CriarConta("Bia");
        for (var i = 0; i < 5; i++) await v.Enviar("/conta/entrar", new() { ["email"] = outra, ["senha"] = "senha errada" });
        var id = await site.NoBanco(db => db.Users.Where(u => u.Email == outra).Select(u => u.Id).SingleAsync());
        Assert.Contains("erro=link", (await v.Enviar("/conta/nova-senha", new() { ["u"] = id, ["t"] = link.Groups[2].Value, ["senha"] = "outra frase boa" })).Destino);
        Assert.Contains("erro=login", (await v.Enviar("/conta/entrar", new() { ["email"] = outra, ["senha"] = "uma frase boa" })).Destino);
    }

    [Fact]
    public async Task Pedir_senha_muitas_vezes_nao_lota_a_caixa_e_a_resposta_e_sempre_a_mesma()
    {
        var (alvo, outra) = (await site.Abrir().CriarConta("Lia"), await site.Abrir().CriarConta("Bia"));
        foreach (var email in new[] { alvo, alvo.ToUpperInvariant(), alvo, alvo, alvo, "ninguem@exemplo.test", outra })
            Assert.Equal("/entrar?aviso=email-enviado", (await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = email })).Destino);
        await site.EmailsPara(outra);   // saem na ordem: quando este chega, os de antes já saíram
        Assert.Equal(3, (await site.EmailsPara(alvo)).Length);
    }

    [Fact]
    public async Task Servico_de_email_parado_ou_quebrado_nao_segura_a_pagina()
    {
        var (primeira, segunda) = (await site.Abrir().CriarConta("Lia"), await site.Abrir().CriarConta("Bia"));
        var servico = new EmailParado();
        await using var lento = site.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IEnviaEmail>(servico)));
        var n = new Navegador(lento.CreateClient(new() { AllowAutoRedirect = false }));
        foreach (var email in new[] { primeira, segunda })
            Assert.Equal("/entrar?aviso=email-enviado", (await n.Enviar("/conta/esqueci", new() { ["email"] = email }).WaitAsync(TimeSpan.FromSeconds(10))).Destino);
        servico.Solta.SetResult();   // o primeiro quebra, e o segundo sai mesmo assim
        Assert.Equal(segunda, await servico.Saiu.Task.WaitAsync(TimeSpan.FromSeconds(10)));
    }

    [Fact]
    public async Task Email_de_senha_que_nao_saiu_nao_gasta_a_vez()
    {
        var email = await site.Abrir().CriarConta("Lia");
        var servico = new EmailFora();
        await using var fora = site.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IEnviaEmail>(servico)));
        var n = new Navegador(fora.CreateClient(new() { AllowAutoRedirect = false }));
        async Task Pedir(int tentativas)
        {
            await n.Enviar("/conta/esqueci", new() { ["email"] = email });
            for (var i = 0; i < 200 && servico.Tentou < tentativas; i++) await Task.Delay(30);
        }
        for (var i = 1; i <= 4; i++) await Pedir(i);
        await Task.Delay(100);   // a vez volta logo depois da falha
        servico.NoAr = true;
        await Pedir(5);
        Assert.Equal(5, servico.Tentou);
    }

    private class EmailFora : IEnviaEmail
    {
        public volatile bool NoAr;
        public volatile int Tentou;
        public Task Enviar(Email email, CancellationToken ct = default)
        {
            Tentou++;
            return NoAr ? Task.CompletedTask : throw new HttpRequestException("fora do ar");
        }
    }

    private class EmailParado : IEnviaEmail
    {
        public readonly TaskCompletionSource Solta = new();
        public readonly TaskCompletionSource<string> Saiu = new();
        private int vezes;
        public async Task Enviar(Email email, CancellationToken ct = default)
        {
            await Solta.Task;
            if (++vezes == 1) throw new TaskCanceledException("Passou do tempo.");
            Saiu.TrySetResult(email.Para);
        }
    }

    [Theory]
    [InlineData("o'brien")] [InlineData("ana+festa")] [InlineData("a&b")]
    public async Task Email_com_sinal_antes_do_arroba_cria_conta_e_entra(string nome)
    {
        var (n, email) = (site.Abrir(), $"{nome}{Guid.NewGuid():N}@exemplo.test");
        Assert.Equal("/confirmar-email?voltar=%2Feventos&aviso=codigo", (await n.Enviar("/conta/criar", new() { ["nome"] = "Lia", ["email"] = email, ["senha"] = "uma frase boa" })).Destino);
        Assert.Equal("/eventos", (await site.Abrir().Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa" })).Destino);
    }

    [Fact]
    public async Task Trocar_a_senha_pelo_email_simulado()
    {
        var n = site.Abrir();
        var email = await n.CriarConta("Lia");
        await n.Enviar("/conta/esqueci", new() { ["email"] = email });
        var texto = Assert.Single(await site.EmailsPara(email));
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
        await n.Enviar(item + "/contrato", PainelNovo.Plano(1000, 100, 7, "2027-01-31"));

        var parcelas = await site.NoBanco(db => db.Parcelas.IgnoreQueryFilters().Where(p => p.ItemId == Guid.Parse(item.Split('/', 5)[4])).OrderBy(p => p.Numero).ToListAsync());
        Assert.Equal(8, parcelas.Count);
        Assert.Equal(1000m, parcelas.Sum(p => p.Valor));
        Assert.Equal(new DateOnly(2027, 2, 28), parcelas[1].Vencimento);

        await n.Enviar($"{evento}/parcelas/{parcelas[0].Id}", new() { ["pago"] = "sim", ["voltar"] = item });
        var painel = await PainelNovo.Json(n, "/api" + evento);
        Assert.Equal(250_050, painel.GetProperty("aportes")[0].GetProperty("valor").GetInt64());
        Assert.Equal(10_000, painel.GetProperty("itens")[0].GetProperty("parcelas").EnumerateArray().Where(p => p.GetProperty("pagoEm").ValueKind != System.Text.Json.JsonValueKind.Null).Sum(p => p.GetProperty("valor").GetInt64()));

        // Com parcela paga, o contrato e o item ficam protegidos de uma tela que ainda não viu o pagamento.
        var visto = "100000|||;" + string.Join(';', parcelas.Select(p => $"{(long)(p.Valor * 100)},{p.Vencimento:yyyy-MM-dd},,"));
        Assert.Contains("erro=mudoupagamento", (await n.Enviar(item + "/contrato", PainelNovo.Plano(1, 0, 1, "2027-01-31", visto))).Destino);
        Assert.Contains("erro=pago", (await n.Enviar(item + "/contrato/excluir", new() { ["antes"] = visto })).Destino);
        var ficou = (await PainelNovo.Json(n, "/api" + evento)).GetProperty("itens")[0];
        Assert.Equal((100_000, 8), (ficou.GetProperty("contratado").GetInt64(), ficou.GetProperty("parcelas").GetArrayLength()));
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
        Assert.True((await site.Abrir().Http.GetAsync("/api/eu")).Headers.CacheControl!.NoStore);
    }
}
