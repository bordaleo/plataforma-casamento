using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Plataforma.Web.Dominio;
using Plataforma.Web.Rotas;
using Plataforma.Web.Servicos;

namespace Plataforma.Testes;

/// <summary>Mais fotos no convite, versões do salão e o link do buffet.</summary>
public class ItensDosPlanos(SiteComPlanos site) : IClassFixture<SiteComPlanos>
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
    private const string Salao = """[{"tipo":"Redonda","nome":"Mesa 1","lugares":4,"x":-3,"y":2,"giro":0},{"tipo":"Redonda","nome":"Mesa 2","lugares":4,"x":3,"y":2,"giro":0},{"tipo":"Pista","nome":"Pista","lugares":0,"x":0,"y":0,"giro":0}]""";

    private static string S(JsonElement e, string nome) => e.GetProperty(nome).GetString()!;
    private static async Task<JsonElement> Json(Navegador n, string caminho) => JsonDocument.Parse((await n.Ver(caminho)).Html).RootElement;
    private static async Task<string> Pede(Navegador n, string caminho, Dictionary<string, string> campos) => (await n.Enviar(caminho, campos)).Destino!.Split('?')[1];
    private static async Task Passar(Navegador n, string e, string plano) => Assert.Equal("aviso=salvo", await Pede(n, e + "/plano", new() { ["plano"] = plano }));

    private static async Task<string> Mandar(Navegador n, string evento, byte[] foto, string? id = null)
    {
        using var corpo = new MultipartFormDataContent { { new StringContent(await n.Token()), "__RequestVerificationToken" }, { new StringContent(id ?? Guid.NewGuid().ToString()), "id" }, { new StringContent("1500"), "proporcao" }, { new ByteArrayContent(foto), "foto", "foto.png" } };
        return (await n.Http.PostAsync(evento + "/album", corpo)).Headers.Location!.ToString().Split('?')[1];
    }
    private static async Task<string[]> Album(Navegador n, string e) => [.. (await Json(n, "/api" + e)).GetProperty("album").EnumerateArray().Select(f => S(f, "id"))];
    private static async Task<string[]> NoConvite(Navegador n, string endereco) => [.. (await Json(n, "/api/c/" + endereco)).GetProperty("casamento").GetProperty("album").EnumerateArray().Select(f => { Assert.Equal(1500, f.GetProperty("proporcao").GetInt32()); return S(f, "foto"); })];

    [Fact]
    public async Task As_fotos_a_mais_sao_dos_planos_pagos_e_nao_se_perdem_sem_eles()
    {
        var (n, e) = await site.Casal("Alba");
        var endereco = "a-" + e[^12..];
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["endereco"] = endereco, ["publicado"] = "sim" }));
        Assert.Equal("erro=plano", await Mandar(n, e, Png));
        Assert.Empty(await Album(n, e));

        await Passar(n, e, "Cerimonia");
        Assert.Equal("erro=foto", await Mandar(n, e, "<svg onload=alert(1)>"u8.ToArray()));
        var ids = Enumerable.Range(0, 3).Select(_ => Guid.NewGuid().ToString()).ToArray();
        foreach (var id in ids) Assert.Equal("aviso=salvo", await Mandar(n, e, Png, id));
        Assert.Equal("aviso=salvo", await Mandar(n, e, Png, ids[0]));   // a conexão caiu e a pessoa tocou de novo
        Assert.Equal(ids, await Album(n, e));
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/album/{ids[2]}/mover", new() { ["para"] = "1" }));
        Assert.Equal([ids[2], ids[0], ids[1]], await Album(n, e));

        var convidado = site.Abrir();
        var vistas = await NoConvite(convidado, endereco);
        Assert.Equal(3, vistas.Length);
        Assert.StartsWith($"/c/{endereco}/album/{ids[2]}/foto?v=", vistas[0]);
        Assert.Equal(Png, await convidado.Http.GetByteArrayAsync(vistas[0]));

        // Nem outro casal nem quem não entrou mexe aqui, e a foto de um não abre pelo endereço do outro.
        var (outra, dela) = await site.Casal("Intrusa");
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Enviar($"{e}/album/{ids[0]}/excluir", new())).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Enviar($"{dela}/album/{ids[0]}/excluir", new())).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Ver($"{dela}/album/{ids[0]}/foto")).Status);

        // Sem o plano, somem do convite, o arquivo também. O casal continua vendo e pode tirar.
        await Passar(n, e, "Gratis");
        Assert.Empty(await NoConvite(convidado, endereco));
        Assert.Equal(HttpStatusCode.NotFound, (await convidado.Ver(vistas[0])).Status);
        Assert.Equal(HttpStatusCode.OK, (await n.Http.GetAsync($"{e}/album/{ids[0]}/foto")).StatusCode);
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/album/{ids[0]}/excluir", new()));
        await Passar(n, e, "Cerimonia");
        Assert.Equal(2, (await NoConvite(convidado, endereco)).Length);
        Assert.Equal(HttpStatusCode.NotFound, (await n.Http.GetAsync($"{e}/album/{ids[0]}/foto")).StatusCode);
        Assert.Empty(Directory.GetFiles(Path.Combine(site.PastaDeEmails, "fotos"), $"*{Guid.Parse(ids[0]):N}"));   // o arquivo saiu do disco
    }

    [Fact]
    public async Task O_album_tem_limite_mesmo_com_varias_fotos_ao_mesmo_tempo()
    {
        var (n, e) = await site.Casal("Olga");
        await Passar(n, e, "Cerimonia");
        for (var i = 0; i < RotasDoAlbum.Maximo - 2; i++) Assert.Equal("aviso=salvo", await Mandar(n, e, Png));
        var juntas = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => Mandar(n, e, Png)));
        Assert.Equal((2, 3), (juntas.Count(x => x == "aviso=salvo"), juntas.Count(x => x == "erro=muitasfotos")));
        Assert.Equal(RotasDoAlbum.Maximo, (await Album(n, e)).Length);
        Assert.Equal(RotasDoAlbum.Maximo, Directory.GetFiles(Path.Combine(site.PastaDeEmails, "fotos"), $"{Guid.Parse(e[3..]):N}-album-*").Length);   // a que não entrou não ocupa espaço
    }

    /// <summary>O serviço de fotos para no meio, como um servidor lento: o teste escolhe quando ele anda.</summary>
    private class FotosLentas : IFotos
    {
        public readonly System.Collections.Concurrent.ConcurrentDictionary<string, bool> Arquivos = new();
        public bool Falha;
        public TaskCompletionSource Chegou = new(TaskCreationOptions.RunContinuationsAsynchronously), Solta = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public void Zerar() => (Chegou, Solta) = (new(TaskCreationOptions.RunContinuationsAsynchronously), new(TaskCreationOptions.RunContinuationsAsynchronously));
        private async Task Parar() { Chegou.TrySetResult(); await Solta.Task.WaitAsync(TimeSpan.FromSeconds(20)); }
        public async Task<string> Guardar(Guid eventoId, byte[] foto, Guid? id = null, CancellationToken ct = default, string grupo = IFotos.Presentes)
        {
            Arquivos[IFotos.Nome(eventoId, id, grupo)] = true;
            await Parar();
            return Falha ? throw new HttpRequestException("fora do ar") : "https://exemplo.test/f.jpg";
        }
        public async Task Apagar(Guid eventoId, Guid? id, string grupo, CancellationToken ct = default) { await Parar(); Arquivos.TryRemove(IFotos.Nome(eventoId, id, grupo), out _); }
    }

    [Fact]
    public async Task Duas_mudancas_na_mesma_foto_nunca_deixam_o_convite_sem_o_arquivo()
    {
        var fotos = new FotosLentas();
        await using var lento = site.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IFotos>(fotos)));
        var n = new Navegador(lento.CreateClient(new() { AllowAutoRedirect = false, BaseAddress = new("https://localhost") }), site);
        await n.CriarConta("Rute");
        var e = (await n.Enviar("/eventos", new() { ["nome"] = "Festa", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "" })).Destino!;
        await Passar(n, e, "Cerimonia");
        var id = Guid.NewGuid().ToString();
        async Task Confere(int quantas) { Assert.Equal(quantas, (await Album(n, e)).Length); Assert.Equal(quantas, fotos.Arquivos.Count); }

        // O primeiro envio está no meio e vai falhar: a repetição não entra junto, senão a limpeza dele levaria o arquivo dela.
        fotos.Falha = true;
        var primeiro = Mandar(n, e, Png, id);
        await fotos.Chegou.Task.WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal("erro=fotofora", await Mandar(n, e, Png, id).WaitAsync(TimeSpan.FromSeconds(10)));
        fotos.Solta.SetResult();
        Assert.Equal("erro=fotofora", await primeiro);
        await Confere(0);
        fotos.Falha = false;
        Assert.Equal("aviso=salvo", await Mandar(n, e, Png, id));   // a trava saiu
        await Confere(1);

        // O arquivo está sendo apagado: o mesmo envio de novo espera a vez.
        fotos.Zerar();
        var apagando = Pede(n, $"{e}/album/{id}/excluir", new());
        await fotos.Chegou.Task.WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal("erro=fotofora", await Mandar(n, e, Png, id).WaitAsync(TimeSpan.FromSeconds(10)));
        Assert.Equal("erro=fotoocupada", await Pede(n, $"{e}/album/{id}/excluir", new()).WaitAsync(TimeSpan.FromSeconds(10)));
        fotos.Solta.SetResult();
        Assert.Equal("aviso=salvo", await apagando);
        await Confere(0);
        Assert.Equal("aviso=salvo", await Mandar(n, e, Png, id));
        await Confere(1);
    }

    /// <summary>Três convidados e duas mesas, na Festa Completa, com o site no ar.</summary>
    private async Task<(Navegador N, string E, string Endereco, string[] Pessoas, string[] Mesas)> Festa(string plano = "FestaCompleta")
    {
        var (n, e) = await site.Casal("Dora");
        var endereco = "f-" + e[^12..];
        await Passar(n, e, plano);
        await n.Enviar(e + "/convites", new() { ["lista"] = "Tia Nice, Osmar\nBeto" });
        Assert.Equal("aviso=salvo", await Pede(n, e + "/salao", new() { ["pecas"] = Salao }));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/site", new() { ["endereco"] = endereco, ["publicado"] = "sim" }));
        var d = await Json(n, "/api" + e);
        return (n, e, endereco, [.. d.GetProperty("convites").EnumerateArray().SelectMany(c => c.GetProperty("pessoas").EnumerateArray()).Select(p => S(p, "id"))], [.. d.GetProperty("salao").EnumerateArray().Select(p => S(p, "id"))]);
    }
    private static JsonElement Versao(JsonElement d, int n = 0) => d.GetProperty("versoes")[n];
    private static string Desenho(object pecas, Dictionary<string, string> lugares) => JsonSerializer.Serialize(new { pecas, lugares });
    /// <summary>Onde cada pessoa está sentada no salão que vale: "Mesa 1:0".</summary>
    private static async Task<string[]> Sentados(Navegador n, string e)
    {
        var d = await Json(n, "/api" + e);
        var nomes = d.GetProperty("salao").EnumerateArray().ToDictionary(p => S(p, "id"), p => S(p, "nome"));
        return [.. d.GetProperty("convites").EnumerateArray().SelectMany(c => c.GetProperty("pessoas").EnumerateArray()).Select(p => p.GetProperty("mesaId").ValueKind == JsonValueKind.Null ? "" : $"{nomes[S(p, "mesaId")]}:{p.GetProperty("cadeira").GetInt32()}")];
    }

    [Fact]
    public async Task Mexer_em_outra_versao_nao_muda_a_que_vale_e_a_troca_nao_perde_nenhuma()
    {
        var (n, e, _, pessoas, mesas) = await Festa();
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", new() { ["l_" + pessoas[0]] = mesas[0] + ":0", ["l_" + pessoas[2]] = mesas[1] + ":3" }));
        var envio = Guid.NewGuid().ToString();
        for (var i = 0; i < 2; i++) Assert.Equal("aviso=salvo", await Pede(n, e + "/versoes", new() { ["nome"] = "Se chover", ["id"] = envio }));
        var d = await Json(n, "/api" + e);
        Assert.Equal(1, d.GetProperty("versoes").GetArrayLength());
        Assert.Equal(("Se chover", 1, 3, $"{mesas[1]}:3"), (S(Versao(d), "nome"), Versao(d).GetProperty("numero").GetInt32(), Versao(d).GetProperty("pecas").GetArrayLength(), S(Versao(d).GetProperty("lugares"), pessoas[2])));

        // Uma mesa só, com um nome curto de peça nova, e quem saiu da lista fica de fora.
        object[] tenda = [new { id = "n1", tipo = "Retangular", nome = "Tenda", lugares = 10, x = 1.5, y = -2, giro = 45 }];
        var desenho = Desenho(tenda, new() { [pessoas[0]] = "n1:4", [pessoas[1]] = "n1:5", [Guid.NewGuid().ToString()] = "n1:6" });
        var rota = $"{e}/versoes/{envio}";
        Assert.Equal("aviso=salvo", await Pede(n, rota, new() { ["numero"] = "1", ["desenho"] = desenho }));
        Assert.Equal("erro=versao", await Pede(n, rota, new() { ["numero"] = "1", ["desenho"] = desenho }));   // a outra pessoa salvou antes
        Assert.Equal(["Mesa 1:0", "", "Mesa 2:3"], await Sentados(n, e));
        Assert.Equal(2, Versao(await Json(n, "/api" + e)).GetProperty("lugares").EnumerateObject().Count());

        // O Osmar avisa que não vai: na troca, ele não volta para a cadeira.
        var convite = (await Json(n, "/api" + e)).GetProperty("convites")[0];
        await n.Enviar($"{e}/convites/{S(convite, "id")}", new() { ["nome"] = "Família", ["p_" + pessoas[1]] = "Osmar", ["r_" + pessoas[1]] = "NaoVai" });
        Assert.Equal("erro=versao", await Pede(n, rota + "/usar", new() { ["numero"] = "1" }));
        // A Tia Nice confirma: a tela que ainda não sabe disso confere de novo antes de trocar.
        await n.Enviar($"{e}/convites/{S(convite, "id")}", new() { ["nome"] = "Família", ["p_" + pessoas[0]] = "Tia Nice", ["r_" + pessoas[0]] = "Vai" });
        Assert.Equal("erro=lugaresmudaram", await Pede(n, rota + "/usar", new() { ["numero"] = "2", ["confirmados"] = "" }));
        Assert.Equal("aviso=salvo", await Pede(n, rota + "/usar", new() { ["numero"] = "2", ["confirmados"] = $"{pessoas[0]}={mesas[0]}:0" }));
        Assert.Equal(["Tenda:4", "", ""], await Sentados(n, e));
        d = await Json(n, "/api" + e);
        Assert.Equal(("Se chover", "Salão de antes", 3), (S(d.GetProperty("evento"), "nomeDoSalao"), S(Versao(d), "nome"), Versao(d).GetProperty("pecas").GetArrayLength()));
        Assert.Equal("erro=versao", await Pede(n, rota + "/usar", new() { ["numero"] = "2" }));   // o mesmo toque, repetido, não desfaz a troca
        // Uma tela parada ainda mostra "Se chover" neste id, que agora guarda o salão de antes: ela não apaga nem muda o nome dele.
        Assert.Equal("erro=versao", await Pede(n, rota + "/excluir", new() { ["numero"] = "2" }));
        Assert.Equal("erro=versao", await Pede(n, rota, new() { ["numero"] = "2", ["nome"] = "Outro" }));
        Assert.Equal("Salão de antes", S(Versao(await Json(n, "/api" + e)), "nome"));

        Assert.Equal("aviso=salvo", await Pede(n, rota + "/usar", new() { ["numero"] = "3" }));
        Assert.Equal(["Mesa 1:0", "", "Mesa 2:3"], await Sentados(n, e));
        Assert.Equal("aviso=salvo", await Pede(n, rota + "/excluir", new() { ["numero"] = "4" }));
        Assert.Equal(0, (await Json(n, "/api" + e)).GetProperty("versoes").GetArrayLength());
        Assert.Equal(["Mesa 1:0", "", "Mesa 2:3"], await Sentados(n, e));
    }

    [Fact]
    public async Task A_versao_segue_as_mesmas_regras_do_salao()
    {
        var (n, e, _, pessoas, _) = await Festa();
        var id = Guid.NewGuid().ToString();
        Assert.Equal("aviso=salvo", await Pede(n, e + "/versoes", new() { ["nome"] = "B", ["id"] = id }));
        object Mesa(string peca = "a", string tipo = "Redonda", int lugares = 4, double x = 0, string nome = "Mesa") => new { id = peca, tipo, nome, lugares, x, y = 0, giro = 0 };
        async Task Recusa(string erro, string desenho) => Assert.Equal("erro=" + erro, await Pede(n, $"{e}/versoes/{id}", new() { ["numero"] = "1", ["desenho"] = desenho }));
        await Recusa("texto", "nada");
        await Recusa("texto", "null");
        await Recusa("texto", "{\"pecas\":[null],\"lugares\":{}}");
        await Recusa("texto", Desenho(Array.Empty<object>(), new()));
        await Recusa("texto", Desenho(new[] { Mesa(), Mesa() }, new()));
        await Recusa("texto", Desenho(new[] { Mesa("a:b") }, new()));
        await Recusa("texto", Desenho(new[] { Mesa(tipo: "3") }, new()));
        await Recusa("quantidade", Desenho(new[] { Mesa(lugares: 21) }, new()));
        await Recusa("quantidade", Desenho(new[] { Mesa(x: 99) }, new()));
        await Recusa("muitos", Desenho(Enumerable.Range(0, 81).Select(i => Mesa("m" + i)).ToArray(), new()));
        await Recusa("lugar", Desenho(new[] { Mesa() }, new() { [pessoas[0]] = "a:4" }));
        await Recusa("lugar", Desenho(new[] { Mesa() }, new() { [pessoas[0]] = "z:0" }));
        await Recusa("lugar", Desenho(new[] { Mesa() }, new() { [pessoas[0]] = "a:0", [pessoas[1]] = "a:0" }));
        Assert.Equal(1, Versao(await Json(n, "/api" + e)).GetProperty("numero").GetInt32());

        Assert.Equal("erro=texto", await Pede(n, $"{e}/versoes/{id}", new() { ["numero"] = "1", ["nome"] = " " }));
        Assert.Equal("aviso=salvo", await Pede(n, $"{e}/versoes/{id}", new() { ["numero"] = "1", ["nome"] = "Com tenda" }));
        // Com a festa cheia, ids com acento cabem no envio e cresceriam ao gravar: o painel não conseguiria mais ler.
        var gente = Enumerable.Range(0, 1500).Select(i => new Convidado { Nome = "P" + i }).ToList();
        await site.NoBanco(async db => { db.AbrirEvento(Guid.Parse(e[3..])); db.Add(new Convite { Nome = "Todos", Codigo = Guid.NewGuid().ToString("N"), Convidados = gente }); return await db.SaveChangesAsync(); });
        var ids = Enumerable.Range(10, 80).Select(i => new string('é', 38) + i).ToArray();
        var cheio = Desenho(ids.Select(i => Mesa(i, lugares: 20)).ToArray(), gente.Select((g, i) => (g, i)).ToDictionary(x => x.g.Id.ToString(), x => $"{ids[x.i / 20]}:{x.i % 20}")).Replace("\\u00E9", "é", StringComparison.OrdinalIgnoreCase);
        Assert.InRange(cheio.Length, 100_000, 200_000);
        await Recusa("muitos", cheio);
        Assert.Equal(1, Versao(await Json(n, "/api" + e)).GetProperty("numero").GetInt32());
        for (var i = 0; i < 2; i++) Assert.Equal("aviso=salvo", await Pede(n, e + "/salao/nome", new() { ["nome"] = "No jardim", ["antes"] = "" }));   // repetir vale um
        Assert.Equal("erro=versao", await Pede(n, e + "/salao/nome", new() { ["nome"] = "Na praia", ["antes"] = "" }));   // a tela via outro salão
        for (var i = 2; i <= RotasDasVersoes.Maximo; i++) Assert.Equal("aviso=salvo", await Pede(n, e + "/versoes", new() { ["nome"] = "V" + i }));
        Assert.Equal("erro=muitasversoes", await Pede(n, e + "/versoes", new() { ["nome"] = "Mais uma" }));
        var d = await Json(n, "/api" + e);
        Assert.Equal(("No jardim", "Com tenda"), (S(d.GetProperty("evento"), "nomeDoSalao"), S(Versao(d), "nome")));

        // Outro casal não alcança esta versão nem pelo próprio endereço.
        var (outra, dela) = await site.Casal("Intrusa");
        await Passar(outra, dela, "FestaCompleta");
        Assert.Equal("erro=semsalao", await Pede(outra, dela + "/versoes", new() { ["nome"] = "Vazia" }));
        foreach (var acao in new[] { "", "/usar", "/excluir" })
            foreach (var casa in new[] { e, dela }) Assert.Equal(HttpStatusCode.NotFound, (await outra.Enviar($"{casa}/versoes/{id}{acao}", new() { ["numero"] = "1", ["nome"] = "x" })).Status);

        // Sem o plano, nada muda nem se perde.
        await Passar(n, e, "Cerimonia");
        Assert.Equal("erro=plano", await Pede(n, e + "/versoes", new() { ["nome"] = "X" }));
        Assert.Equal("erro=plano", await Pede(n, $"{e}/versoes/{id}", new() { ["nome"] = "X" }));
        Assert.Equal("erro=plano", await Pede(n, $"{e}/versoes/{id}/usar", new() { ["numero"] = "1" }));
        Assert.Equal(RotasDasVersoes.Maximo, (await Json(n, "/api" + e)).GetProperty("versoes").GetArrayLength());
    }

    [Fact]
    public async Task O_buffet_ve_mesa_nome_e_comida_e_mais_nada_enquanto_o_casal_quiser()
    {
        var (n, e, _, pessoas, mesas) = await Festa("Cerimonia");
        Assert.Equal("erro=plano", await Pede(n, e + "/buffet", new() { ["link"] = "sim" }));
        await Passar(n, e, "FestaCompleta");
        async Task<string?> Codigo() => (await Json(n, "/api" + e)).GetProperty("buffet").GetString();
        Assert.Null(await Codigo());
        for (var i = 0; i < 2; i++) Assert.Equal("aviso=salvo", await Pede(n, e + "/buffet", new() { ["link"] = "sim" }));
        var codigo = (await Codigo())!;
        Assert.Equal(32, codigo.Length);
        Assert.Equal("erro=texto", await Pede(n, e + "/buffet", new()));

        var convites = (await Json(n, "/api" + e)).GetProperty("convites");
        await n.Enviar($"{e}/convites/{S(convites[0], "id")}", new() { ["nome"] = "Família", ["p_" + pessoas[0]] = "Tia Nice", ["r_" + pessoas[0]] = "Vai", ["c_" + pessoas[0]] = "Camarão", ["p_" + pessoas[1]] = "Osmar", ["r_" + pessoas[1]] = "NaoVai" });
        Assert.Equal("aviso=salvo", await Pede(n, e + "/lugares", new() { ["l_" + pessoas[0]] = mesas[1] + ":2" }));
        var buffet = site.Abrir();
        var r = await buffet.Http.GetAsync("/api/buffet/" + codigo);
        Assert.Equal("no-store", r.Headers.CacheControl!.ToString());
        var d = JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(["hoje", "nome", "data", "hora", "local", "mesas", "semMesa"], d.EnumerateObject().Select(p => p.Name));
        Assert.Equal("""[{"nome":"Mesa 1","pessoas":[]},{"nome":"Mesa 2","pessoas":[{"nome":"Tia Nice","restricao":"Camarão","confirmada":true}]}]""", System.Text.RegularExpressions.Regex.Unescape(d.GetProperty("mesas").GetRawText()));
        Assert.Equal("""[{"nome":"Beto","restricao":null,"confirmada":false}]""", d.GetProperty("semMesa").GetRawText());

        async Task<HttpStatusCode> Abre(string c) => (await buffet.Http.GetAsync("/api/buffet/" + c)).StatusCode;
        Assert.Equal(HttpStatusCode.NotFound, await Abre("outro-codigo"));
        await Passar(n, e, "Gratis");
        Assert.Equal((HttpStatusCode.NotFound, null), (await Abre(codigo), await Codigo()));
        Assert.Equal("aviso=salvo", await Pede(n, e + "/buffet", new() { ["link"] = "nao" }));   // desligar vale em qualquer plano
        await Passar(n, e, "FestaCompleta");
        Assert.Equal(HttpStatusCode.NotFound, await Abre(codigo));

        Assert.Equal("aviso=salvo", await Pede(n, e + "/buffet", new() { ["link"] = "sim" }));
        var segundo = (await Codigo())!;
        Assert.Equal("aviso=salvo", await Pede(n, e + "/buffet", new() { ["link"] = "novo" }));
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.OK), (await Abre(segundo), await Abre((await Codigo())!)));
        var (outra, _) = await site.Casal("Intrusa");
        Assert.Equal(HttpStatusCode.NotFound, (await outra.Enviar(e + "/buffet", new() { ["link"] = "sim" })).Status);

        // Uma semana depois da festa, o link acaba sozinho.
        var (id, ultimo, hoje) = (Guid.Parse(e[3..]), (await Codigo())!, DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-3)));
        Task FestaHa(int dias) => site.NoBanco(db => db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Data, hoje.AddDays(-dias))));
        await site.NoBanco(db => db.Eventos.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Data, (DateOnly?)null)));
        Assert.Equal((HttpStatusCode.NotFound, "erro=buffetsemdata"), (await Abre(ultimo), await Pede(n, e + "/buffet", new() { ["link"] = "sim" })));   // sem data, o prazo não teria fim
        await FestaHa(RotasDoBuffet.DiasDepoisDaFesta);
        Assert.Equal(HttpStatusCode.OK, await Abre(ultimo));
        await FestaHa(RotasDoBuffet.DiasDepoisDaFesta + 1);
        Assert.Equal(HttpStatusCode.NotFound, await Abre(ultimo));
        Assert.Equal("erro=buffetfim", await Pede(n, e + "/buffet", new() { ["link"] = "sim" }));
    }

    [Fact]
    public async Task O_link_do_buffet_abre_a_pagina_dele()
    {
        await File.WriteAllTextAsync(Path.Combine(site.PastaDeEmails, "site", "buffet.html"), "<h1>página buffet</h1>");
        Assert.Contains("página buffet", (await site.Abrir().Ver("/buffet/um-codigo")).Html);
    }
}
