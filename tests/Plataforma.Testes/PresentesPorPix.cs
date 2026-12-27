using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>O presente pago por Pix: quem vê a chave, quem confirma e quem pode trocá-la.</summary>
public partial class ConvidadosEPresentes
{
    [Fact]
    public async Task O_convidado_ve_o_Pix_avisa_que_pagou_e_so_o_casal_confirma()
    {
        var (dona, e, pagina, d) = await Festa();
        var presente = S(d.GetProperty("presentes")[0], "id");
        Assert.Contains("aviso=salvo", Para(await Mandar(dona, e + "/pix", new() { ["acao"] = "guardar", ["tipo"] = "Email", ["chave"] = "Lia@Exemplo.test", ["nome"] = "Lia Conceição", ["senha"] = "uma frase boa" })));
        var tio = site.Abrir();
        Assert.Contains("erro=precomudou", Para(await Mandar(tio, $"{pagina}/presentes/{presente}", new() { ["partes"] = "2", ["mes"] = "2089-05", ["valor"] = "1" })));
        Assert.Contains("aviso=prometido", Para(await Mandar(tio, $"{pagina}/presentes/{presente}", new() { ["partes"] = "2", ["mes"] = "2089-05", ["valor"] = "10000" })));
        var convite = (await Json(tio, "/api" + pagina)).GetProperty("convite");
        Assert.Equal("Lia Conceição", S(convite.GetProperty("pix"), "nome"));
        var x = convite.GetProperty("promessas")[0];
        Assert.StartsWith("00020126", S(x, "copiaECola"));
        Assert.Contains("0116lia@exemplo.test", S(x, "copiaECola"));
        Assert.Contains("5406200.00", S(x, "copiaECola"));
        Assert.Contains("5913Lia Conceicao", S(x, "copiaECola"));
        Assert.Contains(S(x, "codigo"), S(x, "copiaECola"));
        // Sem o link do convite, nem a chave nem o nome aparecem.
        var publico = await site.Abrir().Http.GetStringAsync("/api/c/" + pagina.Split('/')[2]);
        Assert.DoesNotContain("lia@", publico); Assert.DoesNotContain("Conceição", publico);
        Assert.DoesNotContain("lia@exemplo.test", await dona.Http.GetStringAsync("/api" + e));   // o painel mostra só um pedaço

        var caminho = $"{pagina}/promessas/{S(x, "id")}";
        Para(await Mandar(tio, caminho + "/paguei", new() { ["paguei"] = "sim" }));
        d = await Json(dona, "/api" + e);
        Assert.Equal(0, d.GetProperty("aportes").GetArrayLength());   // aviso não é dinheiro
        var visto = d.GetProperty("presentes")[0].GetProperty("promessas")[0];
        Assert.NotEqual(JsonValueKind.Null, visto.GetProperty("avisadaEm").ValueKind);
        Assert.Equal(S(x, "codigo"), S(visto, "codigo"));
        Assert.Contains("erro=jaavisou", Para(await Mandar(tio, caminho + "/desistir", [])));
        Para(await Mandar(dona, $"{e}/promessas/{S(x, "id")}", new() { ["recebido"] = "procurar" }));
        Assert.False((await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0].GetProperty("avisada").GetBoolean());
        Assert.True((await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0].GetProperty("naoAchada").GetBoolean());
        Assert.Contains("erro=jaavisou", Para(await Mandar(tio, caminho + "/desistir", [])));   // o Pix pode ter sido pago: a pista não some
        Para(await Mandar(dona, $"{e}/promessas/{S(x, "id")}", new() { ["recebido"] = "sim" }));
        Para(await Mandar(tio, caminho + "/paguei", new() { ["paguei"] = "nao" }));
        x = (await Json(tio, "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0];
        Assert.True(x.GetProperty("recebida").GetBoolean());
        Assert.Equal(JsonValueKind.Null, x.GetProperty("copiaECola").ValueKind);   // não dá para pagar duas vezes
        // Outro convite não mexe nesta promessa.
        var outro = $"/c/{pagina.Split('/')[2]}/{S(d.GetProperty("convites")[1], "codigo")}";
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(site.Abrir(), $"{outro}/promessas/{S(x, "id")}/paguei", new() { ["paguei"] = "sim" })).StatusCode);
    }

    [Fact]
    public async Task Trocar_a_chave_Pix_pede_senha_espera_um_dia_e_a_outra_pessoa_confirma()
    {
        var (dona, e, pagina, d) = await Festa();
        var presente = S(d.GetProperty("presentes")[0], "id");
        Para(await Mandar(site.Abrir(), $"{pagina}/presentes/{presente}", new() { ["partes"] = "1", ["mes"] = "2089-05" }));
        Dictionary<string, string> Chave(string chave, string acao = "guardar", string senha = "uma frase boa") => new() { ["acao"] = acao, ["tipo"] = "Email", ["chave"] = chave, ["nome"] = "Lia", ["senha"] = senha };
        async Task<string> Vale() => S((await Json(site.Abrir(), "/api" + pagina)).GetProperty("convite").GetProperty("promessas")[0], "copiaECola");
        Assert.Contains("erro=senha", Para(await Mandar(dona, e + "/pix", Chave("a@exemplo.test", senha: "outra senha"))));
        Assert.Contains("erro=chavepix", Para(await Mandar(dona, e + "/pix", Chave("sem arroba"))));
        Para(await Mandar(dona, e + "/pix", Chave("a@exemplo.test")));
        Para(await Mandar(dona, e + "/pix", Chave("b@exemplo.test")));   // na primeira hora dá para corrigir
        Assert.Contains("b@exemplo.test", await Vale());

        var evento = Guid.Parse(e.Split('/')[2]);
        Task<int> Envelhecer(int horas) => site.NoBanco(db => db.Database.ExecuteSqlAsync($"update \"ContasPix\" set \"ValeEm\" = \"ValeEm\" - make_interval(hours => {horas}), \"CriadaEm\" = \"CriadaEm\" - make_interval(hours => {horas}) where \"EventoId\" = {evento}"));
        async Task<Dictionary<string, string>> Troca(string acao, string senha = "uma frase boa") { var c = Chave("", acao, senha); c["conta"] = S((await Json(dona, "/api" + e)).GetProperty("evento").GetProperty("pixNovo"), "id"); return c; }
        await Envelhecer(2);
        Para(await Mandar(dona, e + "/pix", Chave("c@exemplo.test")));
        Assert.Contains("b@exemplo.test", await Vale());
        Assert.Contains("erro=outrapessoa", Para(await Mandar(dona, e + "/pix", await Troca("confirmar"))));
        var velha = await Troca("cancelar", "");
        Para(await Mandar(dona, e + "/pix", Chave("c2@exemplo.test")));   // a troca mudou com a janela aberta
        Assert.Contains("erro=trocamudou", Para(await Mandar(dona, e + "/pix", velha)));
        Para(await Mandar(dona, e + "/pix", await Troca("cancelar", "")));
        Assert.Equal(JsonValueKind.Null, (await Json(dona, "/api" + e)).GetProperty("evento").GetProperty("pixNovo").ValueKind);

        // Tirar e pôr de novo não pula a espera.
        Para(await Mandar(dona, e + "/pix", Chave("", "tirar")));
        Assert.Equal(JsonValueKind.Null, (await Json(site.Abrir(), "/api" + pagina)).GetProperty("convite").GetProperty("pix").ValueKind);
        Para(await Mandar(dona, e + "/pix", Chave("d@exemplo.test")));
        Assert.Equal(JsonValueKind.Null, (await Json(site.Abrir(), "/api" + pagina)).GetProperty("convite").GetProperty("pix").ValueKind);

        var par = site.Abrir();
        await par.CriarConta("Rui");
        var link = S((await Json(dona, "/api" + e)).GetProperty("evento"), "convite");
        Para(await Mandar(par, "/convite/" + link, []));
        Assert.Contains("erro=novato", Para(await Mandar(par, e + "/pix", await Troca("confirmar"))));   // quem entrou agora não pula a espera
        await site.NoBanco(db => db.Database.ExecuteSqlAsync($"update \"Membros\" set \"EntrouEm\" = \"EntrouEm\" - interval '25 hours' where \"EventoId\" = {evento}"));
        Para(await Mandar(par, e + "/pix", await Troca("confirmar")));
        Assert.Contains("d@exemplo.test", await Vale());
        // Confirmar não reabre a hora de corrigir.
        Para(await Mandar(dona, e + "/pix", Chave("golpe@exemplo.test")));
        Assert.Contains("d@exemplo.test", await Vale());
        Para(await Mandar(dona, e + "/pix", await Troca("cancelar", "")));
        await Envelhecer(2);
        Para(await Mandar(dona, e + "/pix", Chave("f@exemplo.test")));
        await Envelhecer(25);   // passado um dia, vale sozinha
        Assert.Contains("f@exemplo.test", await Vale());
        Assert.DoesNotContain("exemplo.test", string.Join(' ', await site.NoBanco(db => db.ContasPix.IgnoreQueryFilters().Where(c => c.EventoId == evento).Select(c => c.Chave + c.Nome).ToListAsync())));

        var (intrusa, _) = await site.Casal("Intrusa");
        Assert.Equal(HttpStatusCode.NotFound, (await Mandar(intrusa, e + "/pix", Chave("x@exemplo.test"))).StatusCode);
    }

    [Fact]
    public async Task Lista_sugerida_entra_de_uma_vez_com_foto_e_preco_de_loja()
    {
        var (dona, e, pagina, _) = await Festa();
        string Um(string id, string foto, string valor = "100") => $$"""{"id":"{{id}}","nome":"Panelas","valor":"{{valor}}","partes":"4","foto":"{{foto}}","lojaDe":"600","lojaAte":"350","lojaVistoEm":"2026-12-01"}""";
        var (a, b) = (Guid.NewGuid().ToString(), Guid.NewGuid().ToString());
        for (var i = 0; i < 2; i++) Para(await Mandar(dona, e + "/presentes/varios", new() { ["lista"] = $"[{Um(a, "/presentes/panelas.webp")},{Um(b, "https://fora.test/x.png")}]" }));
        Assert.Contains("erro=valor", Para(await Mandar(dona, e + "/presentes/varios", new() { ["lista"] = $"[{Um(Guid.NewGuid().ToString(), "", "0")}]" })));
        Assert.Contains("erro=texto", Para(await Mandar(dona, e + "/presentes/varios", new() { ["lista"] = "nada" })));
        var l = (await Json(site.Abrir(), "/api" + pagina)).GetProperty("presentes").EnumerateArray().Skip(1).ToList();
        Assert.Equal(2, l.Count);
        Assert.Equal("/presentes/panelas.webp", S(l[0], "foto"));
        Assert.Equal(JsonValueKind.Null, l[1].GetProperty("foto").ValueKind);
        Assert.Equal(35_000, l[0].GetProperty("loja").GetProperty("de").GetInt64());
        Assert.Equal("2026-12-01", S(l[0].GetProperty("loja"), "vistoEm"));

        // Foto do casal: abre no convite dele e em nenhum outro.
        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
        using var corpo = new MultipartFormDataContent { { new StringContent(await dona.Token()), "__RequestVerificationToken" }, { new ByteArrayContent(png), "foto", "foto.png" } };
        Assert.Contains("aviso=salvo", Para(await dona.Http.PostAsync($"/api{e}/presentes/{b}/foto", corpo)));
        var foto = S((await Json(site.Abrir(), "/api" + pagina)).GetProperty("presentes")[2], "foto");
        Assert.Equal(png, await site.Abrir().Http.GetByteArrayAsync(foto));
        Assert.Equal(png, await dona.Http.GetByteArrayAsync($"{e}/presentes/{b}/foto"));
        // Um presente com o id de outro casamento não alcança a foto da capa dele.
        var (alvo, casa) = await site.Casal("Alvo");
        async Task PorFoto(Navegador quem, string rota, byte[] foto)
        {
            using var c = new MultipartFormDataContent { { new StringContent(await quem.Token()), "__RequestVerificationToken" }, { new ByteArrayContent(foto), "foto", "foto.png" } };
            Assert.Contains("aviso=salvo", Para(await quem.Http.PostAsync("/api" + rota, c)));
        }
        await PorFoto(alvo, casa + "/foto", png);
        var igual = casa.Split('/')[2];
        Para(await Mandar(dona, e + "/presentes", new() { ["id"] = igual, ["nome"] = "Golpe", ["valor"] = "10", ["partes"] = "1" }));
        await PorFoto(dona, $"{e}/presentes/{igual}/foto", [.. png, 9]);
        Assert.Equal(png, await alvo.Http.GetByteArrayAsync(casa + "/foto"));
        var (_, _, outra, _) = await Festa();
        Assert.Equal(HttpStatusCode.NotFound, (await site.Abrir().Http.GetAsync($"/c/{outra.Split('/')[2]}/presentes/{b}/foto")).StatusCode);
        // Editar sem mexer na foto não a perde.
        Para(await Mandar(dona, $"{e}/presentes/{b}", new() { ["nome"] = "Panelas", ["valor"] = "90", ["partes"] = "4" }));
        Assert.Equal(foto, S((await Json(site.Abrir(), "/api" + pagina)).GetProperty("presentes")[2], "foto"));
    }
}
