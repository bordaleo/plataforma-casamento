using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>Os dois mexendo ao mesmo tempo, promessas avisadas e envios repetidos: nada some calado.</summary>
public partial class ConvidadosEPresentes
{
    private async Task<JsonElement> DoEvento(Navegador n, string e) => (await Json(n, "/api" + e)).GetProperty("evento");

    [Fact]
    public async Task Formulario_velho_do_site_nao_tira_do_ar_o_que_o_outro_publicou()
    {
        var (n, e) = await site.Casal();
        var x = "t-" + Guid.NewGuid().ToString("N")[..12];
        Para(await Publicar(n, e, x, "nao"));
        Para(await Publicar(n, e, x));
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Ver("/api/c/" + x)).Status);
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["endereco"] = x, ["traje"] = "Leve" })));
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Ver("/api/c/" + x)).Status);
    }

    [Fact]
    public async Task O_site_so_muda_no_campo_que_veio_e_vazio_apaga()
    {
        var (n, e) = await site.Casal();
        // Antes de escolher um endereço, dá para escrever o resto. Para ir ao ar, ele é preciso.
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["recado"] = "Venham" })));
        Assert.Contains("erro=endereco", Para(await Mandar(n, e + "/site", new() { ["publicado"] = "sim" })));
        Para(await Publicar(n, e, "t-" + Guid.NewGuid().ToString("N")[..12], ate: "2090-05-01"));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["traje"] = "Leve" })));
        var v = await DoEvento(n, e);
        Assert.Equal(("16:30", "Sítio", "2090-05-01", "Leve", "Venham", true), (S(v, "hora"), S(v, "local"), S(v, "confirmarAte"), S(v, "traje"), S(v, "recado"), v.GetProperty("publicado").GetBoolean()));
        Para(await Mandar(n, e + "/site", new() { ["hora"] = "", ["traje"] = "", ["confirmarAte"] = "" }));
        v = await DoEvento(n, e);
        Assert.Equal([JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.String], new[] { "hora", "traje", "confirmarAte", "local" }.Select(k => v.GetProperty(k).ValueKind));
        Assert.Contains("erro=hora", Para(await Mandar(n, e + "/site", new() { ["hora"] = "25:00", ["local"] = "Outro" })));
        Assert.Contains("erro=endereco", Para(await Mandar(n, e + "/site", new() { ["endereco"] = "" })));
        Assert.Equal("Sítio", S(await DoEvento(n, e), "local"));   // a recusa não grava nada pela metade
        Para(await Mandar(n, e + "/site", new() { ["publicado"] = "nao" }));
        Assert.False((await DoEvento(n, e)).GetProperty("publicado").GetBoolean());
    }

    /// <summary>A conta montada no site chega depois de o casal já ter anotado onde guarda.</summary>
    [Fact]
    public async Task O_valor_por_mes_do_site_so_completa_o_que_falta()
    {
        var (n, e) = await site.Casal();
        async Task<string> Ver() { var v = (await Json(n, "/api" + e)).GetProperty("evento"); return $"{v.GetProperty("porMes")} {v.GetProperty("ondeGuarda")} {v.GetProperty("rende")} {v.GetProperty("porcentoDoCdi")}"; }
        async Task DoSite() => Para(await Mandar(n, e + "/guardar", new() { ["porMes"] = "500", ["onde"] = "", ["rende"] = "NaoInformado", ["soSeFaltar"] = "sim" }));
        Para(await Mandar(n, e + "/guardar", new() { ["porMes"] = "0", ["onde"] = "Nubank", ["rende"] = "Cdi", ["porcento"] = "110" }));
        await DoSite();
        Assert.Equal("50000 Nubank Cdi 110.00", await Ver());   // faltava só o valor
        Para(await Mandar(n, e + "/guardar", new() { ["porMes"] = "900", ["onde"] = "Nubank", ["rende"] = "Cdi", ["porcento"] = "110" }));
        await DoSite();
        Assert.Equal("90000 Nubank Cdi 110.00", await Ver());
    }

    [Fact]
    public async Task Chave_Pix_nao_entra_no_nome_no_local_nem_no_traje()
    {
        var (n, e) = await site.Casal();
        foreach (var (rota, campo) in new[] { ("/site", "local"), ("/site", "enderecoDoLocal"), ("/site", "traje"), ("/ajustes", "nome") })
        {
            Assert.Contains("erro=pixnotexto", Para(await Mandar(n, e + rota, new() { [campo] = "Pix 31988887777" })));
            Assert.DoesNotContain("erro=", Para(await Mandar(n, e + rota, new() { [campo] = "Sítio Boa Hora, Rua das Flores, 1200" })));
        }
        Assert.Contains("erro=pixnotexto", (await n.Enviar("/eventos", new() { ["nome"] = "Lia, Pix 31988887777", ["tipo"] = "Casamento", ["data"] = "", ["meta"] = "" })).Destino);
    }

    [Fact]
    public async Task Endereco_so_sugerido_nao_troca_o_que_ja_esta_gravado()
    {
        var (n, e) = await site.Casal();
        string Novo() => "t-" + Guid.NewGuid().ToString("N")[..12];
        var (sugerido, outro, digitado) = (Novo(), Novo(), Novo());
        async Task<string> Diz(string endereco, string traje, string sugerido) => Para(await Mandar(n, e + "/site", new() { ["endereco"] = endereco, ["sugerido"] = sugerido, ["traje"] = traje }));
        async Task<(string, string)> Ficou() { var v = await DoEvento(n, e); return (S(v, "endereco"), S(v, "traje")); }
        Assert.Contains("aviso=salvo", await Diz(sugerido, "Leve", "sim"));   // ninguém tinha escolhido: vale a sugestão
        Assert.Equal((sugerido, "Leve"), await Ficou());
        Assert.Contains("aviso=salvo", await Diz(outro, "Esporte", "sim"));
        Assert.Equal((sugerido, "Esporte"), await Ficou());
        Assert.Contains("aviso=salvo", await Diz("", "Longo", "sim"));   // nome sem letras não gera sugestão, e isso não impede de salvar o resto
        Assert.Equal((sugerido, "Longo"), await Ficou());
        Assert.Contains("aviso=salvo", await Diz(digitado, "Longo", "nao"));
        Assert.Equal((digitado, "Longo"), await Ficou());
    }

    [Fact]
    public async Task Os_dois_salvando_o_site_ao_mesmo_tempo_nao_perdem_nada()
    {
        var (n, e) = await site.Casal();
        var (id, escolhido) = (Guid.Parse(e.Split('/')[2]), "t-" + Guid.NewGuid().ToString("N")[..12]);
        // Quantos pedidos este banco está fazendo esperar. O teste só segue quando vê o pedido parado, sem contar com a sorte.
        async Task Esperando(int quantos, Task pedido)
        {
            for (var fim = DateTime.UtcNow.AddSeconds(20); ; await Task.Delay(20))
            {
                if (await site.NoBanco(db => db.Database.SqlQuery<int>($"select count(*)::int as \"Value\" from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'").SingleAsync()) == quantos) return;
                Assert.False(pedido.IsCompleted, "O pedido terminou sem esperar a vez.");
                Assert.True(DateTime.UtcNow < fim, $"Não vi {quantos} pedidos esperando.");
            }
        }
        var (um, dois) = await site.NoBanco(async db =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {id} for update");
            var um = Mandar(n, e + "/site", new() { ["endereco"] = escolhido, ["traje"] = "Leve" });
            await Esperando(1, um);
            var dois = Mandar(n, e + "/site", new() { ["endereco"] = "sugerido-" + escolhido, ["sugerido"] = "sim", ["local"] = "Sítio" });
            await Esperando(2, dois);
            await t.CommitAsync();
            return (um, dois);
        });
        foreach (var r in await Task.WhenAll(um, dois)) Assert.Contains("aviso=salvo", Para(r));
        var v = await DoEvento(n, e);
        Assert.Equal((escolhido, "Leve", "Sítio"), (S(v, "endereco"), S(v, "traje"), S(v, "local")));
    }

    [Fact]
    public async Task Chave_Pix_nao_entra_pelo_texto_livre_e_o_texto_antigo_fica()
    {
        var (n, e) = await site.Casal();
        Task<HttpResponseMessage> Diz(string como, string traje = "Leve") => Mandar(n, e + "/site", new() { ["comoPresentear"] = como, ["traje"] = traje });
        Assert.Contains("erro=pixnotexto", Para(await Diz("Pix: lia@exemplo.test")));
        Assert.Equal(JsonValueKind.Null, (await DoEvento(n, e)).GetProperty("traje").ValueKind);
        Assert.Contains("aviso=salvo", Para(await Diz("Podem levar no dia, em um envelope")));
        var id = Guid.Parse(e.Split('/')[2]);
        await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.ComoPresentear, "Pix: lia@exemplo.test")));
        Assert.Contains("aviso=salvo", Para(await Diz("Pix: lia@exemplo.test", "Esporte")));   // já estava assim antes da regra
        Assert.Contains("erro=pixnotexto", Para(await Diz("Pix: golpe@exemplo.test")));
        Assert.Equal("Pix: lia@exemplo.test", S(await DoEvento(n, e), "comoPresentear"));
        Assert.Contains("aviso=salvo", Para(await Diz("")));

        // O recado e os presentes também são lidos pelos convidados, até por quem não tem link de convite.
        Assert.Contains("erro=pixnotexto", Para(await Mandar(n, e + "/site", new() { ["recado"] = "Presentes por Pix: 31 98888-7777" })));
        var presente = new Dictionary<string, string> { ["id"] = Guid.NewGuid().ToString(), ["nome"] = "Pix 31 98888-7777", ["valor"] = "100", ["partes"] = "1" };
        Assert.Contains("erro=pixnotexto", Para(await Mandar(n, e + "/presentes", new(presente))));
        presente["nome"] = "Panela"; presente["descricao"] = "Mandem no Pix 31 98888-7777";
        Assert.Contains("erro=pixnotexto", Para(await Mandar(n, e + "/presentes", new(presente))));
        presente["descricao"] = "Para o almoço de domingo";
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/presentes", new(presente))));
        await site.NoBanco(db => db.Database.ExecuteSqlAsync($"update \"Presentes\" set \"Descricao\" = 'Pix 31 98888-7777' where \"EventoId\" = {id}"));
        await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Recado, "Pix 31 98888-7777")));
        (presente["descricao"], presente["valor"]) = ("Pix 31 98888-7777", "200");
        Assert.Contains("aviso=salvo", Para(await Mandar(n, $"{e}/presentes/{presente["id"]}", new(presente))));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["recado"] = "Pix 31 98888-7777", ["traje"] = "Longo" })));
    }

    [Fact]
    public async Task Ajustes_so_muda_o_campo_que_veio_e_vazio_apaga()
    {
        var (n, e) = await site.Casal();
        async Task<string> Diz(Dictionary<string, string> campos) => Para(await Mandar(n, e + "/ajustes", campos));
        async Task<(string, string?, long)> Ficou() { var v = await DoEvento(n, e); return (S(v, "nome"), v.GetProperty("data").GetString(), v.GetProperty("meta").GetInt64()); }
        Assert.Contains("aviso=salvo", await Diz(new() { ["data"] = "2090-06-10", ["meta"] = "50.000" }));
        Assert.Contains("aviso=salvo", await Diz(new() { ["nome"] = "Lia e Davi" }));
        Assert.Equal(("Lia e Davi", "2090-06-10", 5_000_000), await Ficou());
        Assert.Contains("erro=texto", await Diz(new() { ["nome"] = "", ["meta"] = "1" }));
        Assert.Contains("aviso=salvo", await Diz(new() { ["data"] = "", ["meta"] = "" }));
        Assert.Equal(("Lia e Davi", null, 0), await Ficou());
    }

    [Fact]
    public async Task Publicar_e_tirar_a_data_ao_mesmo_tempo_nao_deixa_o_site_no_ar_sem_data()
    {
        var (n, e) = await site.Casal();
        var id = Guid.Parse(e.Split('/')[2]);
        var pedido = await site.NoBanco(async db =>
        {
            await using var t = await db.Database.BeginTransactionAsync();
            await db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Publicado, true));
            var indo = Mandar(n, e + "/ajustes", new() { ["data"] = "" });   // leu o site ainda fora do ar e espera a vez
            for (var i = 0; i < 200 && await db.Database.SqlQuery<int>($"select count(*)::int as \"Value\" from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'").SingleAsync() == 0; i++) await Task.Delay(50);
            await t.CommitAsync();
            return await indo;
        });
        Assert.Contains("erro=semdata", Para(pedido));
        Assert.Equal("2090-05-10", S(await DoEvento(n, e), "data"));
    }

    [Fact]
    public async Task A_conta_do_site_so_completa_o_que_falta_e_no_lugar_certo()
    {
        var (n, e) = await site.Casal();
        Dictionary<string, string> Item(string nome, int lugar, string id) => new() { ["id"] = id, ["categoria"] = "Festa", ["descricao"] = nome, ["previsto"] = "2.200", ["lugar"] = lugar.ToString(), ["soSeFaltar"] = "sim" };
        var (cartorio, dj, jantar) = (Item("Cartório", 1, Guid.NewGuid().ToString()), Item("DJ", 2, Guid.NewGuid().ToString()), Item("Jantar", 3, Guid.NewGuid().ToString()));
        foreach (var i in new[] { cartorio, jantar, dj }) Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/orcamento", new(i))));
        async Task<List<JsonElement>> Itens() => [.. (await Json(n, "/api" + e)).GetProperty("itens").EnumerateArray()];
        Assert.Equal(["Cartório", "DJ", "Jantar"], (await Itens()).Select(i => S(i, "nome")));

        // O casal mexeu no DJ antes de tocar em "Trazer o que falta".
        Para(await Mandar(n, $"{e}/orcamento/{dj["id"]}", new() { ["categoria"] = "Festa", ["descricao"] = "DJ e luz", ["previsto"] = "3.500", ["contato"] = "@som" }));
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/orcamento", new(dj))));
        var ficou = (await Itens())[1];
        Assert.Equal(("DJ e luz", 350_000, "@som"), (S(ficou, "nome"), ficou.GetProperty("previsto").GetInt64(), S(ficou, "contato")));

        var hoje = S(await Json(n, "/api" + e), "hoje");
        var aporte = new Dictionary<string, string> { ["id"] = Guid.NewGuid().ToString(), ["quem"] = "Os dois", ["valor"] = "7.000", ["data"] = hoje, ["tipo"] = "Inicial" };
        Para(await Mandar(n, e + "/aportes", new(aporte) { ["soSeFaltar"] = "sim" }));
        Para(await Mandar(n, e + "/aportes", new(aporte) { ["valor"] = "8.000" }));   // corrigido à mão: vale
        Assert.DoesNotContain("erro=", Para(await Mandar(n, e + "/aportes", new(aporte) { ["soSeFaltar"] = "sim" })));
        Assert.Equal(800_000, Assert.Single((await Json(n, "/api" + e)).GetProperty("aportes").EnumerateArray()).GetProperty("valor").GetInt64());
    }

    /// <summary>Um convidado que escolheu um presente. Devolve o caminho da promessa pelos dois lados.</summary>
    private async Task<(Navegador Dona, string E, Navegador Tio, string Pagina, string Promessa)> ComPromessa()
    {
        var (dona, e, pagina, d) = await Festa();
        var tio = site.Abrir();
        Para(await Mandar(tio, $"{pagina}/presentes/{S(d.GetProperty("presentes")[0], "id")}", new() { ["partes"] = "1", ["mes"] = "2089-05" }));
        return (dona, e, tio, pagina, S((await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0], "id"));
    }

    [Fact]
    public async Task Promessa_de_quem_avisou_que_pagou_so_se_apaga_depois_de_procurar_no_banco()
    {
        var (dona, e, tio, pagina, p) = await ComPromessa();
        async Task<int> Quantas() => (await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas").GetArrayLength();
        Para(await Mandar(tio, $"{pagina}/promessas/{p}/paguei", new() { ["paguei"] = "sim" }));
        Assert.Contains("erro=avisou", Para(await Mandar(dona, $"{e}/promessas/{p}/excluir", [])));
        Assert.Equal(1, await Quantas());
        Para(await Mandar(dona, $"{e}/promessas/{p}", new() { ["recebido"] = "sim" }));
        Assert.Contains("erro=recebido", Para(await Mandar(dona, $"{e}/promessas/{p}/excluir", [])));
        Para(await Mandar(dona, $"{e}/promessas/{p}", new() { ["recebido"] = "nao" }));
        Para(await Mandar(dona, $"{e}/promessas/{p}", new() { ["recebido"] = "procurar" }));
        Assert.Contains("aviso=salvo", Para(await Mandar(dona, $"{e}/promessas/{p}/excluir", [])));
        Assert.Equal(0, await Quantas());
    }

    [Fact]
    public async Task Desistir_diz_se_o_casal_ja_recebeu_ou_se_foi_so_o_aviso()
    {
        var (dona, e, tio, pagina, p) = await ComPromessa();
        Para(await Mandar(tio, $"{pagina}/promessas/{p}/paguei", new() { ["paguei"] = "sim" }));
        Assert.Contains("erro=jaavisou", Para(await Mandar(tio, $"{pagina}/promessas/{p}/desistir", [])));
        Para(await Mandar(dona, $"{e}/promessas/{p}", new() { ["recebido"] = "sim" }));
        Assert.Contains("erro=recebido", Para(await Mandar(tio, $"{pagina}/promessas/{p}/desistir", [])));
    }

    [Fact]
    public async Task Dois_presentes_com_o_mesmo_id_no_envio_entram_os_dois_e_repetir_nao_duplica()
    {
        var (n, e) = await site.Casal();
        var id = Guid.NewGuid().ToString();
        var lista = JsonSerializer.Serialize(new[] { 3000, 900, 50 }.Select(v => new Dictionary<string, string> { ["id"] = id, ["nome"] = "Uma parte: Decoração", ["valor"] = v.ToString(), ["partes"] = "1" }));
        for (var i = 0; i < 2; i++) Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/presentes/varios", new() { ["lista"] = lista })));
        var l = (await Json(n, "/api" + e)).GetProperty("presentes").EnumerateArray().ToList();
        Assert.Equal([300_000, 90_000, 5_000], l.Select(p => p.GetProperty("valor").GetInt64()));
        Assert.Equal(id, S(l[0], "id"));
    }

    [Fact]
    public async Task Endereco_do_site_com_maiuscula_abre_e_responde()
    {
        var (_, _, pagina, d) = await Festa();
        var com = pagina.Replace("/c/t-", "/c/T-");
        var v = site.Abrir();
        Assert.Equal(HttpStatusCode.OK, (await v.Ver("/api" + com)).Status);
        var r = await v.Ver(com);
        Assert.Equal((HttpStatusCode.Redirect, pagina), (r.Status, r.Destino));
        var torto = await v.Ver(com[..(com.LastIndexOf('/') + 1)] + "c%C3%B3digo");   // acento no código quebrava o redirecionamento
        Assert.Equal((HttpStatusCode.Redirect, pagina[..(pagina.LastIndexOf('/') + 1)] + "c%C3%B3digo"), (torto.Status, torto.Destino));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.NotFound), ((await v.Ver(torto.Destino!)).Status, (await v.Ver("/api" + torto.Destino)).Status));   // a página abre e diz que o convite não existe
        var vai = d.GetProperty("convites")[0].GetProperty("pessoas").EnumerateArray().ToDictionary(p => "r_" + S(p, "id"), _ => "Vai");
        Assert.Contains("aviso=respondido", Para(await Mandar(v, com + "/presenca", vai)));
    }
}
