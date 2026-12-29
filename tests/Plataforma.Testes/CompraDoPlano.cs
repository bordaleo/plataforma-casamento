using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting.Internal;
using Plataforma.Web.Dominio;

namespace Plataforma.Testes;

public class SiteComCompra : SiteComPlanos
{
    public RelogioQueAnda Relogio { get; } = new();
    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        base.ConfigureWebHost(b);
        b.UseSetting("Planos:PrecoFestaCompleta", "20");
        b.ConfigureTestServices(s => s.AddSingleton<TimeProvider>(Relogio));
    }
}

public class RelogioQueAnda : TimeProvider
{
    private long passou;
    public void Avancar(TimeSpan t) => Interlocked.Add(ref passou, t.Ticks);
    public override DateTimeOffset GetUtcNow() => base.GetUtcNow() + TimeSpan.FromTicks(Interlocked.Read(ref passou));
}

/// <summary>A compra do plano em ensaio. Os casos são os da cobrança de verdade: preço, repetição, subida, recusa e devolução.</summary>
public class CompraDoPlano(SiteComCompra site) : IClassFixture<SiteComCompra>
{
    private static async Task<JsonElement> Ler(Navegador n, string e) => JsonDocument.Parse((await n.Ver("/api" + e)).Html).RootElement;
    private static async Task<string> Plano(Navegador n, string e) => (await Ler(n, e)).GetProperty("evento").GetProperty("plano").GetString()!;
    private static async Task<JsonElement> Compra(Navegador n, string e) { var c = (await Ler(n, e)).GetProperty("compra"); return c.GetProperty("esperando") is { ValueKind: JsonValueKind.Object } x ? x : c.GetProperty("paga"); }
    private static async Task<string> Id(Navegador n, string e) => (await Compra(n, e)).GetProperty("id").GetString()!;
    private static async Task<string> Pede(Navegador n, string caminho, Dictionary<string, string>? campos = null) => (await n.Enviar(caminho, campos ?? [])).Destino!.Split('?')[1];
    private static Task<string> Comprar(Navegador n, string e, string plano, int valor) => Pede(n, e + "/plano/comprar", new() { ["plano"] = plano, ["valor"] = valor.ToString() });
    private static Task<string> Ensaio(Navegador n, string e, string id, string resposta = "pago") => Pede(n, $"{e}/plano/compras/{id}/ensaio", new() { ["resposta"] = resposta });
    private static Task<string> Fazer(Navegador n, string e, string id, string o) => Pede(n, $"{e}/plano/compras/{id}/{o}");
    private Task<int> Quantas(string e, SituacaoDaCompra s) { var id = Guid.Parse(e[3..]); return site.NoBanco(db => db.Compras.IgnoreQueryFilters().CountAsync(c => c.EventoId == id && c.Situacao == s)); }

    [Fact]
    public async Task Comprar_so_muda_o_plano_depois_de_pago_e_pagar_de_novo_nao_faz_nada()
    {
        var (n, e) = await site.Casal("Dora");
        Assert.Equal("erro=precodoplano", await Comprar(n, e, "FestaCompleta", 1999));
        Assert.Equal("erro=compramudou", await Comprar(n, e, "Gratis", 0));
        Assert.Equal("erro=texto", await Comprar(n, e, "Outro", 2000));
        Assert.Equal(JsonValueKind.Null, (await Compra(n, e)).ValueKind);

        // Quatro toques juntos: uma cobrança.
        Assert.All(await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => Comprar(n, e, "FestaCompleta", 2000))), r => Assert.Equal("aviso=salvo", r));
        Assert.Equal((1, 0), (await Quantas(e, SituacaoDaCompra.Esperando), await Quantas(e, SituacaoDaCompra.Cancelada)));
        var c = await Compra(n, e);
        Assert.Equal((2000L, "Gratis"), (c.GetProperty("valor").GetInt64(), await Plano(n, e)));
        Assert.Equal(JsonValueKind.Null, c.GetProperty("desisteAte").ValueKind);

        var id = c.GetProperty("id").GetString()!;
        Assert.Equal("erro=texto", await Ensaio(n, e, id, "talvez"));
        Assert.Equal("erro=pagamentorecusado", await Ensaio(n, e, id, "recusado"));
        Assert.Equal("Gratis", await Plano(n, e));
        Assert.All(await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => Ensaio(n, e, id))), r => Assert.Equal("aviso=salvo", r));
        Assert.Equal(("FestaCompleta", 1), (await Plano(n, e), await Quantas(e, SituacaoDaCompra.Paga)));
        Assert.Equal("erro=compramudou", await Fazer(n, e, id, "cancelar"));   // paga não se cancela: desiste-se dela
        Assert.Equal("erro=compramudou", await Comprar(n, e, "Cerimonia", 1050));   // não se compra para descer

        Assert.Equal("aviso=salvo", await Fazer(n, e, id, "desistir"));
        Assert.Equal("aviso=salvo", await Fazer(n, e, id, "desistir"));
        Assert.Equal("erro=compramudou", await Ensaio(n, e, id));   // um aviso atrasado não devolve o plano
        Assert.Equal(("Gratis", 1), (await Plano(n, e), await Quantas(e, SituacaoDaCompra.Devolvida)));
    }

    [Fact]
    public async Task Quem_tem_o_do_meio_paga_a_diferenca_e_desiste_um_passo_de_cada_vez()
    {
        var (n, e) = await site.Casal("Olga");
        await Comprar(n, e, "Cerimonia", 1050);
        var primeira = await Id(n, e);
        await Ensaio(n, e, primeira);
        Assert.Equal("erro=precodoplano", await Comprar(n, e, "FestaCompleta", 2000));
        Assert.Equal("aviso=salvo", await Comprar(n, e, "FestaCompleta", 950));
        var segunda = await Id(n, e);
        await Ensaio(n, e, segunda);
        Assert.Equal("FestaCompleta", await Plano(n, e));
        Assert.Equal("erro=compramudou", await Fazer(n, e, primeira, "desistir"));
        Assert.Equal("aviso=salvo", await Fazer(n, e, segunda, "desistir"));
        Assert.Equal(("Cerimonia", primeira), (await Plano(n, e), await Id(n, e)));

        // Desistir com uma subida esperando: a subida cai junto, porque o preço dela contava com o plano que saiu.
        await Comprar(n, e, "FestaCompleta", 950);
        var terceira = await Id(n, e);
        Assert.Equal(primeira, (await Ler(n, e)).GetProperty("compra").GetProperty("paga").GetProperty("id").GetString());   // a subida aberta não esconde o direito de desistir
        Assert.Equal("aviso=salvo", await Fazer(n, e, primeira, "desistir"));
        Assert.Equal("erro=compramudou", await Ensaio(n, e, terceira));
        Assert.Equal("Gratis", await Plano(n, e));
    }

    [Fact]
    public async Task Desistir_de_novo_depois_de_outra_compra_nao_diz_que_o_plano_voltou()
    {
        var (n, e) = await site.Casal("Lina");
        await Comprar(n, e, "Cerimonia", 1050);
        var velha = await Id(n, e);
        await Ensaio(n, e, velha);
        Assert.Equal("aviso=salvo", await Fazer(n, e, velha, "desistir"));
        await Comprar(n, e, "FestaCompleta", 2000);
        await Ensaio(n, e, await Id(n, e));
        Assert.Equal("erro=compramudou", await Fazer(n, e, velha, "desistir"));
        Assert.Equal("FestaCompleta", await Plano(n, e));
    }

    /// <summary>Quem mexe na compra espera quem já está mexendo no casamento, mesmo quando no fim não grava nada.</summary>
    [Fact]
    public async Task Cada_passo_da_compra_espera_a_vez()
    {
        var (n, e) = await site.Casal("Gil");
        var evento = Guid.Parse(e[3..]);
        await Comprar(n, e, "Cerimonia", 1050);
        var devolvida = await Id(n, e);
        await Ensaio(n, e, devolvida);
        await Fazer(n, e, devolvida, "desistir");
        await Comprar(n, e, "FestaCompleta", 2000);
        var aberta = await Id(n, e);
        foreach (var passo in new Func<Task<string>>[] { () => Comprar(n, e, "FestaCompleta", 2000), () => Ensaio(n, e, aberta, "recusado"), () => Fazer(n, e, devolvida, "desistir"), () => Fazer(n, e, aberta, "cancelar") })
        {
            Task<string> pedido;
            await using (var escopo = site.Services.CreateAsyncScope())
            {
                var db = escopo.ServiceProvider.GetRequiredService<Plataforma.Web.Dados.AppDb>();
                await using var t = await db.Database.BeginTransactionAsync();
                // Sem "key": uma gravação comum passaria por esta trava. Só espera quem pede a vez.
                await db.Database.ExecuteSqlAsync($"select 1 from \"Eventos\" where \"Id\" = {evento} for no key update");
                pedido = passo();
                Assert.NotSame(pedido, await Task.WhenAny(pedido, Task.Delay(500)));
                await t.RollbackAsync();
            }
            Assert.Contains(await pedido, new[] { "aviso=salvo", "erro=pagamentorecusado" });
        }
    }

    [Fact]
    public async Task O_banco_recusa_duas_compras_esperando_no_mesmo_casamento()
    {
        var (_, e) = await site.Casal("Rui");
        var evento = Guid.Parse(e[3..]);
        var x = await Assert.ThrowsAsync<DbUpdateException>(() => site.NoBanco(async db =>
        {
            db.AbrirEvento(evento);
            foreach (var para in new[] { Plataforma.Web.Dominio.Plano.Cerimonia, Plataforma.Web.Dominio.Plano.FestaCompleta }) db.Add(new Compra { De = Plataforma.Web.Dominio.Plano.Gratis, Para = para, Valor = 10, CriadaEm = DateTime.UtcNow });
            return await db.SaveChangesAsync();
        }));
        Assert.Contains("IX_Compras_UmaEsperando", x.InnerException!.Message);
    }

    [Fact]
    public async Task Trocar_de_ideia_antes_de_pagar_deixa_so_a_ultima_compra()
    {
        var (n, e) = await site.Casal("Vera");
        await Comprar(n, e, "Cerimonia", 1050);
        var velha = await Id(n, e);
        await Comprar(n, e, "FestaCompleta", 2000);
        var nova = await Id(n, e);
        Assert.Equal("erro=compramudou", await Ensaio(n, e, velha));
        Assert.Equal("aviso=salvo", await Fazer(n, e, nova, "cancelar"));
        Assert.Equal("erro=compramudou", await Ensaio(n, e, nova));
        Assert.Equal(JsonValueKind.Null, (await Compra(n, e)).ValueKind);
        Assert.Equal("Gratis", await Plano(n, e));
    }

    [Fact]
    public async Task A_compra_vence_em_um_dia_e_a_desistencia_em_sete()
    {
        var (n, e) = await site.Casal("Zoe");
        await Comprar(n, e, "Cerimonia", 1050);
        var velha = await Id(n, e);
        site.Relogio.Avancar(TimeSpan.FromHours(25));
        Assert.Equal(JsonValueKind.Null, (await Compra(n, e)).ValueKind);
        Assert.Equal("erro=compramudou", await Ensaio(n, e, velha));
        Assert.Equal("erro=compramudou", await Ensaio(n, e, velha, "recusado"));   // vencida: não adianta tentar de novo
        Assert.Equal("aviso=salvo", await Comprar(n, e, "Cerimonia", 1050));
        var id = await Id(n, e);
        Assert.NotEqual(velha, id);
        await Ensaio(n, e, id);
        site.Relogio.Avancar(TimeSpan.FromDays(7));
        Assert.Equal(id, await Id(n, e));   // no sétimo dia ainda dá
        site.Relogio.Avancar(TimeSpan.FromDays(1));
        Assert.Equal(JsonValueKind.Null, (await Compra(n, e)).ValueKind);
        Assert.Equal("erro=passoudoprazo", await Fazer(n, e, id, "desistir"));
        Assert.Equal("Cerimonia", await Plano(n, e));
    }

    [Fact]
    public async Task Ninguem_mexe_na_compra_de_outro_casal()
    {
        var (n, e) = await site.Casal("Gil");
        var (outra, dela) = await site.Casal("Intrusa");
        await Comprar(n, e, "Cerimonia", 1050);
        var id = await Id(n, e);
        foreach (var o in new[] { "ensaio", "cancelar", "desistir" })
            foreach (var casa in new[] { e, dela })
                Assert.Equal(HttpStatusCode.NotFound, (await outra.Enviar($"{casa}/plano/compras/{id}/{o}", new() { ["resposta"] = "pago" })).Status);
        Assert.Equal(id, await Id(n, e));
    }

    /// <summary>Os planos à venda sem o ensaio, como será no ar: nenhuma rota dá um plano de graça.</summary>
    [Fact]
    public async Task Com_os_planos_ligados_e_sem_o_ensaio_ninguem_ganha_um_plano()
    {
        await using var aVenda = site.WithWebHostBuilder(b => b.UseSetting("Planos:Teste", "false"));
        var n = new Navegador(aVenda.CreateClient(new() { AllowAutoRedirect = false }), site);
        await n.CriarConta("Lua");
        var e = (await n.Enviar("/eventos", new() { ["nome"] = "Festa", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = "" })).Destino!;
        var id = Guid.Parse(e[3..]);
        Assert.True((await Ler(n, e)).GetProperty("planos").GetProperty("ligados").GetBoolean());
        var compra = await site.NoBanco(async db =>
        {
            db.AbrirEvento(id);
            var c = new Compra { De = Plataforma.Web.Dominio.Plano.Gratis, Para = Plataforma.Web.Dominio.Plano.FestaCompleta, Valor = 20, CriadaEm = site.Relogio.GetUtcNow().UtcDateTime };
            db.Add(c);
            await db.SaveChangesAsync();
            return c.Id;
        });
        Assert.Equal("erro=semcompra", await Pede(n, e + "/plano", new() { ["plano"] = "FestaCompleta" }));
        Assert.Equal("erro=semcompra", await Comprar(n, e, "FestaCompleta", 2000));
        foreach (var o in new[] { "ensaio", "cancelar", "desistir" }) Assert.Equal(HttpStatusCode.NotFound, (await n.Enviar($"{e}/plano/compras/{compra}/{o}", new() { ["resposta"] = "pago" })).Status);
        Assert.Equal(("Gratis", 1), (await Plano(n, e), await Quantas(e, SituacaoDaCompra.Esperando)));
    }

    /// <summary>No servidor de verdade o ensaio não existe, mesmo que alguém ligue a chave por engano: ninguém ganha um plano sem pagar.</summary>
    [Fact]
    public void O_ensaio_nunca_vale_fora_do_computador_de_quem_desenvolve()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Planos:Ligados"] = "true", ["Planos:Teste"] = "true", ["Planos:PrecoCerimonia"] = "1" }).Build();
        Assert.False(new Planos(config, new HostingEnvironment { EnvironmentName = "Production" }).Teste);
        Assert.True(new Planos(config, new HostingEnvironment { EnvironmentName = "Development" }).Teste);
    }
}

[Collection("site")]
public class CompraFechada(Site site)
{
    [Fact]
    public async Task Sem_a_chave_nada_se_compra()
    {
        var (n, e) = await site.Casal("Ada");
        foreach (var x in new[] { "ensaio", "cancelar", "desistir" }) Assert.Equal(HttpStatusCode.NotFound, (await n.Enviar($"{e}/plano/compras/{Guid.NewGuid()}/{x}", new() { ["resposta"] = "pago" })).Status);
        foreach (var x in new[] { "/plano", "/plano/comprar" })
            Assert.EndsWith("erro=semcompra", (await n.Enviar(e + x, new() { ["plano"] = "FestaCompleta", ["valor"] = "0", ["resposta"] = "pago" })).Destino);
        Assert.Equal(JsonValueKind.Null, JsonDocument.Parse((await n.Ver("/api" + e)).Html).RootElement.GetProperty("compra").ValueKind);
    }
}
