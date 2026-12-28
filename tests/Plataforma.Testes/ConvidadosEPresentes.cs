using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Do convite à resposta e do presente prometido ao dinheiro guardado, pelos dois lados.</summary>
[Collection("site")]
public partial class ConvidadosEPresentes(Site site)
{
    private static string S(JsonElement e, string campo) => e.GetProperty(campo).GetString()!;

    private static Task<HttpResponseMessage> Publicar(Navegador n, string e, string endereco, string no = "sim", string ate = "") =>
        Mandar(n, e + "/site", new() { ["endereco"] = endereco, ["hora"] = "16:30", ["local"] = "Sítio", ["confirmarAte"] = ate, ["publicado"] = no });

    /// <summary>Casal com jantar de R$ 100 por pessoa, um convite de duas pessoas, um presente de 3 partes e o site no ar.</summary>
    private async Task<(Navegador Dona, string E, string Pagina, JsonElement Painel)> Festa()
    {
        var (n, e) = await site.Casal("Dona");
        var endereco = "t-" + Guid.NewGuid().ToString("N")[..12];
        Para(await Mandar(n, e + "/orcamento", new() { ["categoria"] = "Festa", ["descricao"] = "Jantar", ["previsto"] = "", ["porPessoa"] = "100" }));
        Para(await Mandar(n, e + "/convites", new() { ["lista"] = "Vó Dita, Seu Osmar\n\nTia Nice" }));
        Para(await Mandar(n, e + "/presentes", new() { ["nome"] = "Um lugar", ["valor"] = "100", ["partes"] = "3" }));
        Assert.Contains("aviso=salvo", Para(await Publicar(n, e, endereco)));
        var d = await Json(n, "/api" + e);
        return (n, e, $"/c/{endereco}/{S(d.GetProperty("convites")[0], "codigo")}", d);
    }

    [Fact]
    public async Task O_visual_escolhido_chega_ao_convidado_e_so_muda_quando_vem()
    {
        var (n, e, pagina, _) = await Festa();
        async Task<string?> NoConvite() => (await Json(site.Abrir(), "/api" + pagina)).GetProperty("casamento").GetProperty("visual").GetString();
        Assert.Null(await NoConvite());
        const string cor = "visual=cor&cor=1f2f55&cor2=d8c3a0&letra=classica";
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["visual"] = cor })));
        Assert.Equal(cor, await NoConvite());
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["traje"] = "Leve" })));
        foreach (var ruim in new[] { "visual=\"><script>", "cor=url(x)", "visual", "visual=cor&", "Visual=Cor", string.Join('&', Enumerable.Range(10, 15).Select(i => $"inventada{i}=marcante")) })
            Assert.Contains("erro=visual", Para(await Mandar(n, e + "/site", new() { ["visual"] = ruim })));
        Assert.Equal(cor, await NoConvite());
        Assert.Equal(cor, (await Json(n, "/api" + e)).GetProperty("evento").GetProperty("visual").GetString());
        // A outra pessoa, com a tela aberta desde antes, manda só o que mexeu: a cor fica.
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["visual"] = "estampa=xadrez&cor2=sem" })));
        Assert.Equal("visual=cor&cor=1f2f55&cor2=sem&letra=classica&estampa=xadrez", await NoConvite());
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["visual"] = "" })));
        Assert.Null(await NoConvite());
    }

    [Fact]
    public async Task A_cara_do_painel_e_so_do_casal_e_junta_o_que_cada_um_mudou()
    {
        var (n, e, pagina, d) = await Festa();
        async Task<string?> NoPainel() => (await Json(n, "/api" + e)).GetProperty("evento").GetProperty("cara").GetString();
        var nome = S(d.GetProperty("evento"), "nome");
        Assert.Null(await NoPainel());
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/ajustes", new() { ["cara"] = "tema=nossa&cor=1f2f55&letra=classica" })));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/ajustes", new() { ["cara"] = "semn=1&cor=0f5c47" })));
        Assert.Equal("tema=nossa&cor=0f5c47&letra=classica&semn=1", await NoPainel());
        foreach (var ruim in new[] { "cor=\"><script>", "cor=url(x)", "tema", string.Join('&', Enumerable.Range(10, 15).Select(i => $"inventada{i}=marcante")) })
            Assert.Contains("erro=cara", Para(await Mandar(n, e + "/ajustes", new() { ["cara"] = ruim })));
        // Trocar só a meta não mexe nas cores, e trocar as cores não mexeu no nome.
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/ajustes", new() { ["meta"] = "20.000" })));
        Assert.Equal("tema=nossa&cor=0f5c47&letra=classica&semn=1", await NoPainel());
        Assert.Equal(nome, S((await Json(n, "/api" + e)).GetProperty("evento"), "nome"));
        // O convidado não recebe a cara do painel, e outro casal não muda a deste.
        Assert.False((await Json(site.Abrir(), "/api" + pagina)).GetProperty("casamento").TryGetProperty("cara", out _));
        Assert.DoesNotContain("tema=nossa", (await site.Abrir().Ver("/api" + pagina)).Html);
        var (outro, _, _, _) = await Festa();
        await Mandar(outro, e + "/ajustes", new() { ["cara"] = "tema=casa" });
        Assert.Equal("tema=nossa&cor=0f5c47&letra=classica&semn=1", await NoPainel());
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/ajustes", new() { ["cara"] = "" })));
        Assert.Null(await NoPainel());
    }

    [Fact]
    public async Task A_lista_manda_no_jantar_e_quem_nao_vai_libera_o_lugar()
    {
        var (dona, e, pagina, d) = await Festa();
        Assert.Equal(["Vó Dita e Seu Osmar", "Tia Nice"], d.GetProperty("convites").EnumerateArray().Select(c => S(c, "nome")));
        Assert.Equal(30_000, d.GetProperty("itens")[0].GetProperty("previsto").GetInt64());
        Assert.Equal(3, d.GetProperty("itens")[0].GetProperty("unidades").GetInt32());

        var avo = site.Abrir();   // sem conta
        var convite = (await Json(avo, "/api" + pagina)).GetProperty("convite");
        var ids = convite.GetProperty("pessoas").EnumerateArray().Select(p => S(p, "id")).ToArray();
        Assert.Contains("erro=resposta", Para(await Mandar(avo, pagina + "/presenca", new() { [$"r_{ids[0]}"] = "Vai", [$"r_{ids[1]}"] = "Pendente" })));
        Assert.Contains("aviso=respondido", Para(await Mandar(avo, pagina + "/presenca", new() { [$"r_{ids[0]}"] = "Vai", [$"c_{ids[0]}"] = "glúten", [$"r_{ids[1]}"] = "NaoVai", ["recado"] = "Chego cedo" })));

        d = await Json(dona, "/api" + e);
        Assert.Equal("glúten", S(d.GetProperty("convites")[0].GetProperty("pessoas")[0], "restricao"));
        Assert.Equal("Chego cedo", S(d.GetProperty("convites")[0], "recado"));
        Assert.Equal(20_000, d.GetProperty("itens")[0].GetProperty("previsto").GetInt64());
        Assert.Equal(["Vó Dita", "Tia Nice"], d.GetProperty("itens")[0].GetProperty("nomes").EnumerateArray().Select(x => x.GetString()!));
    }

    [Fact]
    public async Task Promessa_so_vira_dinheiro_quando_chega_e_da_para_desfazer()
    {
        var (dona, e, pagina, d) = await Festa();
        var presente = S(d.GetProperty("presentes")[0], "id");
        var tio = site.Abrir();
        var envio = Guid.NewGuid().ToString();
        Dictionary<string, string> Campos(string partes, string mes) => new() { ["id"] = envio, ["partes"] = partes, ["mes"] = mes, ["recado"] = "Com carinho" };
        Assert.Contains("erro=mes", Para(await Mandar(tio, $"{pagina}/presentes/{presente}", Campos("1", "2090-06"))));
        Assert.Contains("erro=mes", Para(await Mandar(tio, $"{pagina}/presentes/{presente}", Campos("1", "2020-01"))));
        Assert.Contains("erro=acabou", Para(await Mandar(tio, $"{pagina}/presentes/{presente}", Campos("4", "2089-05"))));
        for (var i = 0; i < 2; i++) Assert.Contains("aviso=prometido", Para(await Mandar(tio, $"{pagina}/presentes/{presente}", Campos("2", "2089-05"))));

        d = await Json(dona, "/api" + e);
        Assert.Equal(0, d.GetProperty("aportes").GetArrayLength());
        var promessa = d.GetProperty("presentes")[0].GetProperty("promessas").EnumerateArray().Single();
        Assert.Equal(20_000, promessa.GetProperty("valor").GetInt64());
        var convite = S(d.GetProperty("convites")[0], "id");
        Assert.Contains("erro=promessa", Para(await Mandar(dona, $"{e}/convites/{convite}/excluir", [])));
        Assert.Contains("erro=promessa", Para(await Mandar(dona, $"{e}/presentes/{presente}/excluir", [])));
        Assert.Contains("erro=partes", Para(await Mandar(dona, $"{e}/presentes/{presente}", new() { ["nome"] = "Um lugar", ["valor"] = "100", ["partes"] = "1" })));

        for (var i = 0; i < 2; i++) Para(await Mandar(dona, $"{e}/promessas/{S(promessa, "id")}", new() { ["recebido"] = "sim" }));
        var aporte = (await Json(dona, "/api" + e)).GetProperty("aportes").EnumerateArray().Single();
        Assert.Equal(20_000, aporte.GetProperty("valor").GetInt64());
        Assert.True(aporte.GetProperty("presente").GetBoolean());
        Assert.Contains("erro=recebido", Para(await Mandar(tio, $"{pagina}/promessas/{S(promessa, "id")}/desistir", [])));

        Para(await Mandar(dona, $"{e}/aportes/{S(aporte, "id")}/excluir", []));   // apagar o valor reabre a promessa
        Assert.Contains("aviso=desfeito", Para(await Mandar(tio, $"{pagina}/promessas/{S(promessa, "id")}/desistir", [])));
        Assert.Equal(0, (await Json(dona, "/api" + e)).GetProperty("presentes")[0].GetProperty("promessas").GetArrayLength());
    }

    [Fact]
    public async Task Promessas_ao_mesmo_tempo_nao_passam_do_total()
    {
        var (dona, e, pagina, d) = await Festa();
        var caminho = $"{pagina}/presentes/{S(d.GetProperty("presentes")[0], "id")}";
        var r = await Task.WhenAll(Enumerable.Range(0, 6).Select(async _ => Para(await Mandar(site.Abrir(), caminho, new() { ["partes"] = "1", ["mes"] = "2089-05" }))));
        Assert.Equal(3, r.Count(x => x.Contains("aviso=prometido")));
        Assert.Equal(3, r.Count(x => x.Contains("erro=acabou")));
        Assert.Equal(3, (await Json(dona, "/api" + e)).GetProperty("presentes")[0].GetProperty("promessas").GetArrayLength());
    }

    [Fact]
    public async Task Site_fora_do_ar_so_abre_para_o_casal_e_o_prazo_fecha_a_resposta()
    {
        var (dona, e, pagina, d) = await Festa();
        var endereco = pagina.Split('/')[2];
        var pessoas = d.GetProperty("convites")[0].GetProperty("pessoas").EnumerateArray().ToDictionary(p => "r_" + S(p, "id"), _ => "Vai");
        Para(await Publicar(dona, e, endereco, ate: "2020-01-01"));
        Assert.Contains("erro=prazo", Para(await Mandar(site.Abrir(), pagina + "/presenca", new(pessoas))));
        Para(await Publicar(dona, e, endereco, no: ""));
        Assert.Equal(HttpStatusCode.NotFound, (await site.Abrir().Http.GetAsync("/api" + pagina)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(site.Abrir(), pagina + "/presenca", new(pessoas))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await dona.Http.GetAsync("/api" + pagina)).StatusCode);
    }

    [Fact]
    public async Task Salvar_o_convite_nao_apaga_a_resposta_que_chegou_e_repetir_nao_duplica()
    {
        var (dona, e, pagina, d) = await Festa();
        var c = d.GetProperty("convites")[0];
        var ids = c.GetProperty("pessoas").EnumerateArray().Select(p => S(p, "id")).ToArray();
        Para(await Mandar(site.Abrir(), pagina + "/presenca", new() { [$"r_{ids[0]}"] = "Vai", [$"c_{ids[0]}"] = "glúten", [$"r_{ids[1]}"] = "Vai" }));
        // A janela do casal estava aberta desde antes da resposta e manda só o que ele mudou.
        var envio = Guid.NewGuid().ToString();
        for (var i = 0; i < 2; i++)
            Para(await Mandar(dona, $"{e}/convites/{S(c, "id")}", new() { ["id"] = envio, ["nome"] = "Avós", [$"p_{ids[0]}"] = "Vó Dita", [$"p_{ids[1]}"] = "Vô Osmar", ["novas"] = "Bento" }));
        c = (await Json(dona, "/api" + e)).GetProperty("convites")[0];
        Assert.Equal(["Vó Dita:Vai", "Vô Osmar:Vai", "Bento:Pendente"], c.GetProperty("pessoas").EnumerateArray().Select(p => $"{S(p, "nome")}:{S(p, "resposta")}"));
        Assert.Equal("glúten", S(c.GetProperty("pessoas")[0], "restricao"));
        // Quem estava com a página aberta sem o Bento é avisado.
        Assert.Contains("erro=mudou", Para(await Mandar(site.Abrir(), pagina + "/presenca", new() { [$"r_{ids[0]}"] = "Vai", [$"r_{ids[1]}"] = "Vai" })));
    }

    [Fact]
    public async Task Mudar_o_endereco_mantem_os_links_antigos_e_ninguem_mais_os_usa()
    {
        var (dona, e, pagina, _) = await Festa();
        var velho = pagina.Split('/')[2];
        Para(await Publicar(dona, e, velho + "-b"));
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Http.GetAsync("/api" + pagina)).StatusCode);
        var (outra, dela, _, _) = await Festa();
        Assert.Contains("erro=enderecousado", Para(await Publicar(outra, dela, velho)));
        Assert.Contains("aviso=salvo", Para(await Publicar(dona, e, velho)));   // o próprio casal pode voltar atrás

        // Tirar o site do ar antes de trocar também não solta o endereço.
        var outro = velho + "-c";
        Para(await Publicar(dona, e, velho, no: ""));
        Para(await Publicar(dona, e, outro, no: ""));
        Para(await Publicar(dona, e, outro));
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Http.GetAsync("/api" + pagina)).StatusCode);
        Assert.Contains("erro=enderecousado", Para(await Publicar(outra, dela, velho)));
    }

    [Fact]
    public async Task Site_no_ar_nao_fica_sem_data_e_o_prazo_nao_passa_da_festa()
    {
        var (dona, e, pagina, _) = await Festa();
        var endereco = pagina.Split('/')[2];
        Assert.Contains("erro=semdata", Para(await Mandar(dona, e + "/ajustes", new() { ["nome"] = "Lia e Rui", ["data"] = "", ["meta"] = "1" })));
        Assert.Contains("erro=prazodepois", Para(await Publicar(dona, e, endereco, ate: "2090-06-01")));
        Para(await Publicar(dona, e, endereco, ate: "2090-05-01"));
        Para(await Mandar(dona, e + "/ajustes", new() { ["nome"] = "Lia e Rui", ["data"] = "2090-04-10", ["meta"] = "1" }));
        Assert.Equal("2090-04-10", S((await Json(dona, "/api" + e)).GetProperty("evento"), "confirmarAte"));
        Assert.Contains("erro=pessoas", Para(await Mandar(dona, e + "/convites", new() { ["lista"] = string.Join(',', Enumerable.Range(1, 21)) })));
    }

    [Fact]
    public async Task Convite_de_um_casal_nao_abre_no_site_de_outro()
    {
        var (_, _, minha, _) = await Festa();
        var (outra, e, dela, d) = await Festa();
        var misto = $"/c/{dela.Split('/')[2]}/{minha.Split('/')[3]}";
        Assert.Equal(HttpStatusCode.NotFound, (await site.Abrir().Http.GetAsync("/api" + misto)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(site.Abrir(), misto + "/presenca", [])).StatusCode);
        // O presente da outra festa também não vale pelo meu convite.
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(site.Abrir(), $"{minha}/presentes/{S(d.GetProperty("presentes")[0], "id")}", new() { ["partes"] = "1", ["mes"] = "2089-05" })).StatusCode);
        Assert.Contains("erro=enderecousado", Para(await Publicar(outra, e, minha.Split('/')[2])));
        // Sem o código do convite, nada de nome de convidado.
        var publico = await (await site.Abrir().Http.GetAsync("/api/c/" + dela.Split('/')[2])).Content.ReadAsStringAsync();
        Assert.DoesNotContain("Osmar", publico);
    }
}
