using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Plataforma.Nucleo;
using Plataforma.Web.Servicos;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Valor livre, link da loja, lembrete na agenda e presente solto.</summary>
public partial class ConvidadosEPresentes
{
    [Fact]
    public async Task No_valor_livre_cada_um_escolhe_e_o_minimo_vale()
    {
        var (dona, e, pagina, _) = await Festa();
        Assert.Contains("aviso=salvo", Para(await Mandar(dona, e + "/presentes", new() { ["nome"] = "Quanto quiser", ["valor"] = "20", ["partes"] = "1", ["livre"] = "sim", ["lojaDe"] = "10", ["lojaAte"] = "30" })));
        var p = (await Json(dona, "/api" + e)).GetProperty("presentes").EnumerateArray().Single(x => S(x, "nome") == "Quanto quiser");
        Assert.True(p.GetProperty("valorLivre").GetBoolean());
        Assert.Equal(JsonValueKind.Null, p.GetProperty("loja").ValueKind);
        var caminho = $"{pagina}/presentes/{S(p, "id")}";
        var tio = site.Abrir();
        Task<HttpResponseMessage> Dar(string quanto) => Mandar(tio, caminho, new() { ["partes"] = "1", ["mes"] = "2089-05", ["quanto"] = quanto });
        Assert.Contains("erro=quantolivre", Para(await Dar("19,99")));
        Assert.Contains("erro=quantolivre", Para(await Dar("50.000,01")));
        Assert.Contains("erro=valor", Para(await Dar("-30")));
        Assert.Contains("erro=precomudou", Para(await Mandar(tio, caminho, new() { ["partes"] = "9", ["mes"] = "2089-05" })));   // sem dizer quanto
        Assert.Contains("aviso=prometido", Para(await Dar("137,50")));
        var x = (await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas").EnumerateArray().Single(y => S(y, "presente") == "Quanto quiser");
        Assert.Equal(13750, x.GetProperty("valor").GetInt64());
        Assert.Contains("erro=minimolivre", Para(await Mandar(dona, e + "/presentes", new() { ["nome"] = "Alto", ["valor"] = "60.000", ["partes"] = "1", ["livre"] = "sim" })));
        // Em presente de valor fixo, "quanto" não muda o preço.
        var fixo = (await Json(dona, "/api" + e)).GetProperty("presentes")[0];
        Assert.Contains("erro=precomudou", Para(await Mandar(tio, $"{pagina}/presentes/{S(fixo, "id")}", new() { ["partes"] = "1", ["mes"] = "2089-05", ["quanto"] = "1" })));
    }

    [Fact]
    public async Task Soltar_so_vale_para_quem_nao_avisou_e_so_no_proprio_casamento()
    {
        var (dona, e, pagina, d) = await Festa();
        var presente = S(d.GetProperty("presentes")[0], "id");
        var tio = site.Abrir();
        async Task<string> Nova() { Para(await Mandar(tio, $"{pagina}/presentes/{presente}", new() { ["partes"] = "1", ["mes"] = "2089-05" })); return S((await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0], "id"); }
        var id = await Nova();
        var (outra, e2) = await site.Casal("Outra");
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(outra, $"{e2}/promessas/{id}/soltar", [])).StatusCode);
        Assert.NotEqual(HttpStatusCode.NoContent, (await Mandar(outra, $"{e}/promessas/{id}/soltar", [])).StatusCode);
        Para(await Mandar(tio, $"{pagina}/promessas/{id}/paguei", new() { ["paguei"] = "sim" }));
        Assert.Contains("erro=avisou", Para(await Mandar(dona, $"{e}/promessas/{id}/soltar", [])));
        Para(await Mandar(dona, $"{e}/promessas/{id}", new() { ["recebido"] = "procurar" }));
        Assert.Contains("erro=avisou", Para(await Mandar(dona, $"{e}/promessas/{id}/soltar", [])));   // procurado e não achado: pode ter sido pago
        await site.NoBanco(db => db.Promessas.IgnoreQueryFilters().Where(x => x.Id == Guid.Parse(id)).ExecuteUpdateAsync(s => s.SetProperty(x => x.NaoAchadaEm, (DateTime?)null)));
        Assert.Contains("aviso=salvo", Para(await Mandar(dona, $"{e}/promessas/{id}/soltar", [])));
        Assert.Empty((await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas").EnumerateArray());
    }

    [Fact]
    public async Task O_lembrete_e_de_quem_prometeu_e_o_link_da_loja_nao_vai_ao_convidado()
    {
        var (dona, e, pagina, d) = await Festa();
        var p = d.GetProperty("presentes")[0];
        Para(await Mandar(dona, $"{e}/presentes/{S(p, "id")}", new() { ["nome"] = "Jogo; de, panelas", ["valor"] = "100", ["partes"] = "9", ["link"] = "https://loja.exemplo.test/panela?x=1" }));
        Assert.Equal("https://loja.exemplo.test/panela?x=1", S((await Json(dona, "/api" + e)).GetProperty("presentes")[0], "link"));
        var tio = site.Abrir();
        Assert.DoesNotContain("loja.exemplo.test", await tio.Http.GetStringAsync("/api" + pagina));
        Para(await Mandar(tio, $"{pagina}/presentes/{S(p, "id")}", new() { ["partes"] = "1", ["mes"] = "2089-05" }));
        var id = S((await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0], "id");
        var r = await tio.Http.GetAsync($"{pagina}/promessas/{id}/lembrete.ics");
        Assert.Equal("text/calendar", r.Content.Headers.ContentType!.MediaType);
        var ics = (await r.Content.ReadAsStringAsync()).Replace("\r\n ", "");
        Assert.Contains("DTSTART;VALUE=DATE:20890506", ics);
        Assert.Contains("Jogo\\; de\\, panelas", ics);
        Assert.Contains(pagina + "#meus-presentes", ics);
        var outro = $"/c/{pagina.Split('/')[2]}/{S(d.GetProperty("convites")[1], "codigo")}";
        Assert.Equal(HttpStatusCode.NotFound, (await tio.Http.GetAsync($"{outro}/promessas/{id}/lembrete.ics")).StatusCode);
    }

    [Fact]
    public async Task O_link_da_loja_nao_deixa_o_servidor_visitar_a_rede_interna()
    {
        var (dona, e, _, _) = await Festa();
        foreach (var ruim in new[] { "", "http://loja.exemplo.com/x", "https://127.0.0.1/", "https://[::1]/", "https://loja.com:8443/", "https://eu:senha@loja.com/", "https://localhost/", "file:///c:/x", "javascript:alert(1)" })
            Assert.Contains("erro=linkdaloja", Para(await Mandar(dona, e + "/presentes/link", new() { ["link"] = ruim })));
        // O nome é aceito, mas aponta para dentro: quem barra é a hora de conectar.
        using var http = new HttpClient(LojaPorLink.Conexao());
        await Assert.ThrowsAnyAsync<HttpRequestException>(() => http.GetAsync("https://localhost/"));
        Assert.NotEqual(HttpStatusCode.OK, (await Mandar(site.Abrir(), e + "/presentes/link", new() { ["link"] = "https://loja.com/" })).StatusCode);
    }
}

public class LeituraDaLoja
{
    private static PaginaDeLoja Ler(string html) => PaginaDeLoja.Ler(html, new("https://loja.exemplo.com/p/1"));

    [Fact]
    public void Le_a_ficha_do_produto_mesmo_dentro_de_uma_lista()
    {
        var x = Ler("""<script type="application/ld+json">{quebrado</script><script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Product"],"name":"Panela &amp; tampa","image":["//img.exemplo.com/a.jpg"],"offers":{"@type":"Offer","price":"1.299,90","priceCurrency":"BRL"}}]}</script>""");
        Assert.Equal(("Panela & tampa", 1299.90m, "https://img.exemplo.com/a.jpg"), (x.Nome, x.Preco, x.Foto!.ToString()));
        Assert.Null(Ler("""<script type="application/ld+json">{"@type":"Product","name":"X","offers":{"price":10,"priceCurrency":"USD"}}</script>""").Preco);
        Assert.Null(Ler("""<script type="application/ld+json">{"@type":"Product","name":"X","offers":{"price":10,"priceCurrency":"USD"}}</script><meta property="product:price:amount" content="10">""").Preco);
        Assert.Null(Ler("""<meta property="og:title" content="X"><meta property="product:price:amount" content="10"><meta property="product:price:currency" content="USD">""").Preco);
        Assert.Equal(89.9m, Ler("""<script type="application/ld+json">{"@type":"Product","name":"X","offers":{"price":89.9000,"priceCurrency":"BRL"}}</script>""").Preco);
        Assert.Equal("Copo", Ler("""<script type="application/ld+json">{"@type":"Product","name":"Panela \ud83d"}</script><meta property="og:title" content="Copo">""").Nome);
        x = Ler("""<meta content='Copo' property='og:title'><meta property="og:image" content="/i.png"><meta property="product:price:amount" content="89.9">""");
        Assert.Equal(("Copo", 89.9m, "https://loja.exemplo.com/i.png"), (x.Nome, x.Preco, x.Foto!.ToString()));
        Assert.Equal(new PaginaDeLoja(null, null, null), Ler("<h1>Robôs não entram</h1>"));
    }

    [Theory]
    [InlineData("1299.9", 1299.9)] [InlineData("R$ 1.299,90", 1299.9)] [InlineData("1.299", 1299)] [InlineData("1,299.00", 1299)] [InlineData("340", 340)] [InlineData("89.9000", 89.9)]
    public void Entende_o_preco_como_cada_loja_escreve(string texto, double certo) =>
        Assert.Equal((decimal)certo, Ler($"<meta property=\"og:price:amount\" content=\"{texto}\">").Preco);

    [Fact]
    public void Pagina_feita_para_travar_nao_prende_o_servidor()
    {
        var relogio = System.Diagnostics.Stopwatch.StartNew();
        string Repetir(string t) => string.Concat(Enumerable.Repeat(t, 4 * 1024 * 1024 / t.Length));
        foreach (var mau in new[] { "<meta aaaaaaaaaaaaaaaaaaaaa", "<script ld+json", "<script type=ld+json>", "<meta a=\"", "<meta " + new string('a', 3900) + ">", "<meta" + new string(' ', 3900) + "=>" }) Ler(Repetir(mau));
        Assert.True(relogio.Elapsed < TimeSpan.FromSeconds(8), relogio.Elapsed.ToString());
    }

    [Theory]
    [InlineData("8.8.8.8", true)] [InlineData("2606:4700::1111", true)] [InlineData("127.0.0.1", false)] [InlineData("10.1.2.3", false)] [InlineData("172.20.0.1", false)] [InlineData("192.168.0.1", false)]
    [InlineData("169.254.169.254", false)] [InlineData("100.64.0.1", false)] [InlineData("0.0.0.0", false)] [InlineData("::1", false)] [InlineData("::ffff:10.0.0.1", false)] [InlineData("fd00::1", false)]
    [InlineData("fe80::1", false)] [InlineData("64:ff9b::a00:1", false)] [InlineData("2002:a00:1::", false)] [InlineData("2001:0:1::", false)]
    public void So_a_internet_aberta_e_visitada(string ip, bool pode) => Assert.Equal(pode, PaginaDeLoja.Publico(IPAddress.Parse(ip)));
}
