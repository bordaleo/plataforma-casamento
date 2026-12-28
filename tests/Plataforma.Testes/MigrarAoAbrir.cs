using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Plataforma.Web.Servicos;

namespace Plataforma.Testes;

/// <summary>O site como no servidor, com o banco vazio: só MigrarAoAbrir decide se ele é preparado.</summary>
public class SiteNoServidor(string? migrar) : Site
{
    protected override string Endereco => "https://localhost";
    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        base.ConfigureWebHost(b);
        b.UseEnvironment("Production");
        b.UseSetting("EnderecoPublico", "https://exemplo.test");
        if (migrar is not null) b.UseSetting("MigrarAoAbrir", migrar);
    }

    public Task<int> Tabelas() => NoBanco(db => db.Database.SqlQueryRaw<int>("select count(*)::int as \"Value\" from information_schema.tables where table_schema = 'public'").SingleAsync());
}

/// <summary>Aponta para um banco que não responde: o que passar daqui não dependeu dele.</summary>
public class SiteComBancoFora(string banco, bool migrar) : WebApplicationFactory<Program>
{
    private readonly string pasta = Path.Combine(Path.GetTempPath(), $"site-teste-{Guid.NewGuid():N}");

    protected override void Dispose(bool tudo)
    {
        base.Dispose(tudo);
        if (Directory.Exists(pasta)) Directory.Delete(pasta, true);
    }

    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        b.UseEnvironment("Production");
        foreach (var (nome, valor) in new[] { ("ConnectionStrings:Banco", $"Host=127.0.0.1;Port=1;Database={banco};Username=x;Password=x"), ("EnderecoPublico", "https://exemplo.test"),
            ("MigrarAoAbrir", migrar ? "true" : "false"), ("Taxas:Endereco", ""), ("Site:Pasta", Site.Paginas(pasta)) }) b.UseSetting(nome, valor);
    }
}

[Collection("site")]
public class MigrarAoAbrir
{
    private static async Task Com(string? migrar, Func<SiteNoServidor, Task> f)
    {
        var site = new SiteNoServidor(migrar);
        try { await site.InitializeAsync(); await f(site); }
        finally { await ((IAsyncLifetime)site).DisposeAsync(); }
    }

    [Fact]
    public Task Com_o_banco_vazio_o_site_prepara_abre_e_cria_conta() => Com("true", async site =>
    {
        var (n, e) = await site.Casal();
        Assert.Equal(HttpStatusCode.OK, (await n.Ver("/api" + e)).Status);
        Assert.Equal(1, await site.NoBanco(db => db.Users.CountAsync()));   // sem o casal de exemplo
    });

    [Theory]
    [InlineData(null)]
    [InlineData("false")]
    public Task Sem_a_configuracao_nada_e_criado(string? valor) => Com(valor, async site =>
    {
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Ver("/vivo")).Status);
        Assert.Equal(0, await site.Tabelas());
    });

    [Fact]
    public async Task Banco_com_outro_nome_e_recusado_antes_de_qualquer_conexao()
    {
        await using var site = new SiteComBancoFora("outro_projeto", migrar: true);
        Assert.Contains("não é deste projeto", Assert.Throws<InvalidOperationException>(() => site.Services).Message);
    }

    [Fact]
    public async Task Se_o_preparo_falha_o_site_nao_abre()
    {
        await using var site = new SiteComBancoFora("casamento_fora", migrar: true);
        var erro = Record.Exception(() => site.Services);
        Assert.IsAssignableFrom<System.Net.Sockets.SocketException>(erro?.GetBaseException());   // parou no banco, e não em outra falta
    }

    [Fact]
    public async Task Vivo_nao_toca_no_banco_e_saude_toca()
    {
        await using var site = new SiteComBancoFora("casamento_fora", migrar: false);
        var http = site.CreateClient(new() { BaseAddress = new("https://localhost") });
        Assert.Equal(HttpStatusCode.OK, (await http.GetAsync("/vivo")).StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await http.GetAsync("/saude")).StatusCode);
    }

    [Fact]
    public void A_conexao_espera_o_banco_acordar_e_solta_as_paradas()
    {
        var c = new NpgsqlConnectionStringBuilder(Configuracao.Conexao("Host=h;Database=casamento_x;Username=u;Password=s;SSL Mode=VerifyFull;Channel Binding=Require"));
        Assert.Equal((30, 120, "s"), (c.Timeout, c.ConnectionIdleLifetime, c.Password));
        Assert.Equal((SslMode.VerifyFull, ChannelBinding.Require), (c.SslMode, c.ChannelBinding));
        c = new(Configuracao.Conexao(" postgresql://dono:se%40nha@ep-x.exemplo.test/casamento_site?sslmode=require&channel_binding=require\n"));
        Assert.Equal(("ep-x.exemplo.test", 5432, "casamento_site", "dono", "se@nha", 30), (c.Host, c.Port, c.Database, c.Username, c.Password, c.Timeout));
        Assert.Equal((SslMode.VerifyFull, ChannelBinding.Require), (c.SslMode, c.ChannelBinding));
        Assert.Equal(60, new NpgsqlConnectionStringBuilder(Configuracao.Conexao("Host=h;Timeout=60")).Timeout);
    }

    [Theory]
    [InlineData("psql 'postgresql://dono:segredo@ep-x.exemplo.test/casamento_site?sslmode=require&channel_binding=require'")]
    [InlineData("postgresql://segredo@ep-x.exemplo.test/casamento_site?sslmode=require")]
    [InlineData("Host=h;Senha do banco segredo=1")]
    [InlineData("Host=h;Password=segredo;Port=segredo")]
    public void Um_endereco_errado_nao_mostra_a_senha_no_registro(string texto)
    {
        var erro = Assert.Throws<InvalidOperationException>(() => Configuracao.Conexao(texto));
        Assert.DoesNotContain("segredo", erro.ToString());
        Assert.Contains("ConnectionStrings__Banco", erro.Message);
    }
}
