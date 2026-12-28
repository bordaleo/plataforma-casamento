using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dominio;

namespace Plataforma.Testes;

/// <summary>O mesmo site com os planos ligados e a troca de teste liberada.</summary>
public class SiteComPlanos : Site
{
    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        base.ConfigureWebHost(b);
        b.UseSetting("Planos:Ligados", "true");
        b.UseSetting("Planos:Teste", "true");
        b.UseSetting("Planos:PrecoCerimonia", "10.50");
    }
}

public class PlanosDoCasal(SiteComPlanos site) : IClassFixture<SiteComPlanos>
{
    private static string S(JsonElement e, string nome) => e.GetProperty(nome).GetString()!;
    private static async Task<JsonElement> Json(Navegador n, string caminho) => JsonDocument.Parse((await n.Ver(caminho)).Html).RootElement;
    private static async Task<string> Pede(Navegador n, string caminho, Dictionary<string, string> campos) => (await n.Enviar(caminho, campos)).Destino!.Split('?')[1];
    private static async Task Passar(Navegador n, string e, string plano) => Assert.Equal("aviso=salvo", await Pede(n, e + "/plano", new() { ["plano"] = plano }));

    [Theory]
    [InlineData(null, Plano.Gratis), InlineData("visual=classico", Plano.Gratis), InlineData("visual=azulejo&cor=1f2f55", Plano.Gratis), InlineData("cor=1f2f55", Plano.Gratis)]
    [InlineData("visual=jornal", Plano.Cerimonia), InlineData("letra=alta&visual=cinema", Plano.Cerimonia), InlineData("cor=1f2f55&visual=cor", Plano.FestaCompleta), InlineData("visual=cartaz&visual=cor", Plano.FestaCompleta)]
    public void Cada_visual_tem_o_seu_plano(string? visual, Plano plano) => Assert.Equal(plano, Planos.DoVisual(visual));

    [Theory]
    [InlineData("10.50", 1050L), InlineData("10,50", 1050L), InlineData("R$ 1.010,50", 101050L), InlineData("10", 1000L)]
    [InlineData(null, null), InlineData("", null), InlineData("dez reais", null), InlineData("-5", null), InlineData("0", null)]
    public void O_preco_mal_escrito_nao_derruba_nada(string? texto, long? centavos) => Assert.Equal(centavos, Planos.Centavos(texto));

    [Fact]
    public async Task Perder_o_plano_nao_trava_o_convite_nem_apaga_a_cara_guardada()
    {
        var (n, e) = await site.Casal("Rute");
        await Passar(n, e, "FestaCompleta");
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["endereco"] = "q-" + e[^12..], ["visual"] = "visual=cor&cor=0f5c47&letra=alta" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/ajustes", new() { ["cara"] = "tema=nossa&cor=1f2f55" }));
        await Passar(n, e, "Gratis");
        // Provou o Nosso modelo, trocou a cor e desistiu: sobra só o ajuste. O recado que veio junto é salvo, e o modelo guardado fica como estava.
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["visual"] = "cor=1f2f55", ["recado"] = "Oi" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["visual"] = "", ["recado"] = "Venham" }));
        Assert.Equal("erro=plano", await Pede(n, e + "/site", new() { ["visual"] = "visual=cor&cor=1f2f55" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/ajustes", new() { ["cara"] = "" }));
        var d = (await Json(n, "/api" + e)).GetProperty("evento");
        Assert.Equal(("Venham", JsonValueKind.Null, JsonValueKind.Null), (S(d, "recado"), d.GetProperty("visual").ValueKind, d.GetProperty("cara").ValueKind));
        await Passar(n, e, "FestaCompleta");
        d = (await Json(n, "/api" + e)).GetProperty("evento");
        Assert.Equal(("visual=cor&cor=0f5c47&letra=alta", "tema=nossa&cor=1f2f55"), (S(d, "visual"), S(d, "cara")));
        // Escolher de propósito um visual do próprio plano substitui.
        await Passar(n, e, "Gratis");
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["visual"] = "visual=azulejo" }));
        Assert.StartsWith("visual=azulejo", S((await Json(n, "/api" + e)).GetProperty("evento"), "visual"));
    }

    [Fact]
    public async Task Cada_plano_guarda_so_os_seus_visuais_e_a_recusa_nao_muda_nada()
    {
        var (n, e) = await site.Casal("Lia");
        var d = await Json(n, "/api" + e);
        Assert.Equal(("Gratis", true, true), (S(d.GetProperty("evento"), "plano"), d.GetProperty("evento").GetProperty("assinatura").GetBoolean(), d.GetProperty("planos").GetProperty("ligados").GetBoolean()));
        Assert.Equal(1050, d.GetProperty("planos").GetProperty("precos").GetProperty("cerimonia").GetInt64());
        Assert.Equal(JsonValueKind.Null, d.GetProperty("planos").GetProperty("precos").GetProperty("festaCompleta").ValueKind);

        Dictionary<string, string> Com(string visual) => new() { ["endereco"] = "p-" + e[^12..], ["visual"] = visual, ["recado"] = "Oi " + visual };
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", Com("visual=azulejo")));
        foreach (var caro in new[] { "visual=jornal", "visual=cinema", "visual=cor&cor=1f2f55" }) Assert.Equal("erro=plano", await Pede(n, e + "/site", Com(caro)));
        d = (await Json(n, "/api" + e)).GetProperty("evento");
        Assert.Equal(("visual=azulejo", "Oi visual=azulejo"), (S(d, "visual"), S(d, "recado")));

        await Passar(n, e, "Cerimonia");
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", Com("visual=jornal")));
        Assert.Equal("erro=plano", await Pede(n, e + "/site", Com("visual=cor")));
        Assert.False((await Json(n, "/api" + e)).GetProperty("evento").GetProperty("assinatura").GetBoolean());

        await Passar(n, e, "FestaCompleta");
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", Com("visual=cor&cor=1f2f55")));
    }

    [Fact]
    public async Task Sem_o_plano_o_que_foi_guardado_some_da_tela_mas_volta_inteiro()
    {
        var (n, e) = await site.Casal("Nina");
        Assert.Equal("erro=plano", await Pede(n, e + "/ajustes", new() { ["cara"] = "tema=nossa" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/ajustes", new() { ["cara"] = "" }));   // voltar às cores da casa é de todos
        await Passar(n, e, "FestaCompleta");
        Assert.Equal("aviso=salvo", await Pede(n, e + "/ajustes", new() { ["cara"] = "tema=nossa&cor=1f2f55" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["endereco"] = "v-" + e[^12..], ["visual"] = "visual=cor&letra=alta", ["publicado"] = "sim" }));
        await Passar(n, e, "Gratis");
        var d = (await Json(n, "/api" + e)).GetProperty("evento");
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (d.GetProperty("cara").ValueKind, d.GetProperty("visual").ValueKind));
        var c = (await Json(site.Abrir(), "/api/c/v-" + e[^12..])).GetProperty("casamento");
        Assert.Equal((JsonValueKind.Null, true), (c.GetProperty("visual").ValueKind, c.GetProperty("assinatura").GetBoolean()));
        await Passar(n, e, "FestaCompleta");
        d = (await Json(n, "/api" + e)).GetProperty("evento");
        Assert.Equal(("tema=nossa&cor=1f2f55", "visual=cor&letra=alta"), (S(d, "cara"), S(d, "visual")));
        c = (await Json(site.Abrir(), "/api/c/v-" + e[^12..])).GetProperty("casamento");
        Assert.Equal(("visual=cor&letra=alta", false), (S(c, "visual"), c.GetProperty("assinatura").GetBoolean()));
    }

    [Fact]
    public async Task O_convidado_so_ve_o_mapa_e_escolhe_a_cadeira_na_festa_completa()
    {
        var (n, e) = await site.Casal("Rosa");
        var endereco = "m-" + e[^12..];
        await n.Enviar(e + "/convites", new() { ["lista"] = "Tia Nice" });
        await n.Enviar(e + "/salao", new() { ["pecas"] = """[{"tipo":"Redonda","nome":"Mesa 1","lugares":4,"x":1,"y":1,"giro":0}]""" });
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["endereco"] = endereco, ["publicado"] = "sim" }));
        var d = await Json(n, "/api" + e);
        var (mesa, pessoa) = (S(d.GetProperty("salao")[0], "id"), S(d.GetProperty("convites")[0].GetProperty("pessoas")[0], "id"));
        var convite = $"/c/{endereco}/{S(d.GetProperty("convites")[0], "codigo")}";
        var dela = site.Abrir();
        await dela.Enviar(convite + "/presenca", new() { ["r_" + pessoa] = "Vai" });

        Assert.Equal("erro=plano", await Pede(n, e + "/salao/regras", new() { ["escolher"] = "sim", ["nomes"] = "nao" }));
        Assert.Equal("erro=plano", await Pede(n, e + "/salao/regras", new() { ["nomes"] = "sim" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/salao/regras", new() { ["escolher"] = "nao", ["nomes"] = "nao" }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", new() { ["l_" + pessoa] = mesa + ":0" }));   // o casal marca os lugares em qualquer plano
        await Passar(n, e, "Cerimonia");
        Assert.Equal(JsonValueKind.Null, (await Json(dela, "/api" + convite)).GetProperty("salao").ValueKind);

        await Passar(n, e, "FestaCompleta");
        Assert.Equal("aviso=salvo", await Pede(n, e + "/salao/regras", new() { ["escolher"] = "sim" }));
        Assert.True((await Json(dela, "/api" + convite)).GetProperty("salao").GetProperty("escolher").GetBoolean());
        Assert.Equal("aviso=salvo", await Pede(dela, convite + "/lugares", new() { ["l_" + pessoa] = mesa + ":1" }));
        await Passar(n, e, "Gratis");
        Assert.Equal("erro=escolha", await Pede(dela, convite + "/lugares", new() { ["l_" + pessoa] = mesa + ":2" }));
    }

    [Fact]
    public async Task So_o_casal_troca_o_proprio_plano()
    {
        var (n, e) = await site.Casal("Bel");
        Assert.Equal("erro=texto", await Pede(n, e + "/plano", new() { ["plano"] = "2" }));
        var (outra, _) = await site.Casal("Intrusa");
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Enviar(e + "/plano", new() { ["plano"] = "FestaCompleta" })).Status);
        Assert.Equal("Gratis", S((await Json(n, "/api" + e)).GetProperty("evento"), "plano"));
    }
}

[Collection("site")]
public class PlanosDesligados(Site site)
{
    [Fact]
    public async Task Sem_a_venda_aberta_tudo_e_liberado_e_quem_chega_guarda_a_festa_completa()
    {
        var (n, e) = await site.Casal("Ana");
        var id = Guid.Parse(e[3..]);
        Assert.Equal(Plano.FestaCompleta, await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).Select(x => x.Plano).SingleAsync()));
        await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(x => x.SetProperty(y => y.Plano, Plano.Gratis)));
        Assert.Contains("aviso=salvo", (await n.Enviar(e + "/ajustes", new() { ["cara"] = "tema=nossa" })).Destino);
        Assert.Contains("erro=semcompra", (await n.Enviar(e + "/plano", new() { ["plano"] = "FestaCompleta" })).Destino);
        var d = JsonDocument.Parse((await n.Ver("/api" + e)).Html).RootElement;
        Assert.Equal(("FestaCompleta", true, false), (d.GetProperty("evento").GetProperty("plano").GetString(), d.GetProperty("evento").GetProperty("assinatura").GetBoolean(), d.GetProperty("planos").GetProperty("ligados").GetBoolean()));
    }
}
