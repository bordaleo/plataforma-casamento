using System.Collections.Concurrent;
using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting.Internal;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;
using static Plataforma.Testes.PainelNovo;

namespace Plataforma.Testes;

/// <summary>O site como no servidor, com os provedores de verdade escolhidos e as chaves ainda vazias.</summary>
public class SiteSemChaves : Site
{
    public ConcurrentQueue<string> Registro { get; } = new();
    protected override string Endereco => "https://localhost";   // em produção o cookie só anda por https

    public override async Task InitializeAsync()
    {
        await base.InitializeAsync();
        await NoBanco(async db => { await db.Database.MigrateAsync(); return 0; });
    }

    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        base.ConfigureWebHost(b);
        b.UseEnvironment("Production");
        foreach (var (nome, valor) in new[] { ("Email:Provedor", "brevo"), ("Fotos:Provedor", "cloudinary"), ("EnderecoPublico", "https://exemplo.test"),
            ("Brevo:ApiKey", ""), ("Email:Remetente", ""), ("Cloudinary:Nuvem", ""), ("Cloudinary:Chave", ""), ("Cloudinary:Segredo", "") }) b.UseSetting(nome, valor);
        b.ConfigureLogging(l => l.AddProvider(new Caderno(Registro)));
    }

    public async Task Espera(string texto)
    {
        for (var i = 0; i < 300 && !Registro.Any(x => x.Contains(texto)); i++) await Task.Delay(30);
        Assert.Contains(Registro, x => x.Contains(texto));
    }
}

public class Caderno(ConcurrentQueue<string> linhas) : ILoggerProvider, ILogger
{
    public ILogger CreateLogger(string nome) => this;
    public IDisposable? BeginScope<T>(T estado) where T : notnull => null;
    public bool IsEnabled(LogLevel nivel) => nivel >= LogLevel.Warning;
    public void Log<T>(LogLevel nivel, EventId id, T estado, Exception? x, Func<T, Exception?, string> texto) { if (IsEnabled(nivel)) linhas.Enqueue(texto(estado, x)); }
    public void Dispose() { }
}

[Collection("site")]
public class SemAsChaves(SiteSemChaves site) : IClassFixture<SiteSemChaves>
{
    [Fact]
    public async Task O_site_abre_e_o_casal_usa_tudo_sem_as_chaves()
    {
        var (n, e) = await site.Casal();
        foreach (var p in new[] { "/", "/entrar", "/painel", "/saude", "/api/eu", "/api" + e }) Assert.Equal(HttpStatusCode.OK, (await n.Ver(p)).Status);
        var endereco = "t-" + Guid.NewGuid().ToString("N")[..12];
        Assert.Contains("aviso=salvo", Para(await Mandar(n, e + "/site", new() { ["endereco"] = endereco, ["publicado"] = "sim" })));
        Assert.Equal(HttpStatusCode.OK, (await site.Abrir().Ver("/c/" + endereco)).Status);

        var outro = site.Abrir();
        var email = await outro.CriarConta("Rui");
        Assert.Equal("/eventos", (await site.Abrir().Enviar("/conta/entrar", new() { ["email"] = email, ["senha"] = "uma frase boa" })).Destino);
        Assert.Equal("/entrar?aviso=email-enviado", (await site.Abrir().Enviar("/conta/esqueci", new() { ["email"] = email })).Destino);
        await site.Espera("E-mail não enviado: Crie outra senha no Daqui ao Altar. Falta Brevo__ApiKey");

        // Entrar pelo convite também manda aviso: sem a chave, a pessoa entra do mesmo jeito.
        var link = (await Json(n, "/api" + e)).GetProperty("evento").GetProperty("convite").GetString();
        Assert.StartsWith(e, Para(await Mandar(outro, "/convite/" + link, [])));

        using var corpo = new MultipartFormDataContent { { new StringContent(await n.Token()), "__RequestVerificationToken" }, { new ByteArrayContent([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1]), "foto", "foto.png" } };
        Assert.Contains("erro=fotofora", Para(await n.Http.PostAsync($"/api{e}/foto", corpo)));
        await site.Espera("Foto não guardada: Falta Cloudinary__Nuvem");

        // Sem as chaves nenhuma foto chegou ao serviço: a faxina guarda a lista e dorme, sem reclamar de hora em hora.
        var evento = Guid.NewGuid();
        await site.NoBanco(async db => { db.Add(new FotoPorApagar { EventoId = evento, Grupo = IFotos.Presentes, Desde = DateTime.UtcNow }); return await db.SaveChangesAsync(); });
        Assert.Null(await site.Services.GetRequiredService<FaxinaDeFotos>().Passar());
        Assert.Equal(1, await site.NoBanco(db => db.FotosPorApagar.CountAsync(f => f.EventoId == evento)));
        Assert.DoesNotContain(site.Registro, x => x.Contains("não apagado"));
    }

    [Fact]
    public void Ao_abrir_um_aviso_so_diz_o_que_falta()
    {
        var aviso = Assert.Single(site.Registro, x => x.Contains("falta configurar"));
        foreach (var nome in new[] { "Brevo__ApiKey", "Email__Remetente", "Cloudinary__Nuvem", "Cloudinary__Chave", "Cloudinary__Segredo", "Contato__Email", "Contato__Responsavel" }) Assert.Contains("Falta " + nome, aviso);
        Assert.DoesNotContain("EnderecoPublico", aviso);
    }

    private static IConfiguration Config(params (string, string)[] c) => new ConfigurationBuilder().AddInMemoryCollection(c.Select(x => KeyValuePair.Create(x.Item1, (string?)x.Item2))).Build();

    [Fact]
    public async Task Email_simulado_no_servidor_nunca_passa_calado()
    {
        Assert.Contains(Configuracao.Pendencias(Config(("Email:Provedor", "arquivo"), ("EnderecoPublico", "exemplo.test"))), x => x.Contains("SIMULADOS"));
        Assert.Contains(Configuracao.Pendencias(Config(("EnderecoPublico", "exemplo.test"))), x => x.Contains("https://"));
        Assert.Contains(Configuracao.Pendencias(Config(("Planos:Ligados", "sim"))), x => x.Contains("Planos__Ligados"));
        Assert.Contains(Configuracao.Pendencias(Config(("Planos:PrecoCerimonia", "dez reais"))), x => x.Contains("Planos__PrecoCerimonia"));
        Assert.Empty(Configuracao.Pendencias(Config(("Email:Provedor", "Brevo"), ("Fotos:Provedor", "cloudinary"), ("EnderecoPublico", "https://exemplo.test"),
            ("Brevo:ApiKey", "x"), ("Email:Remetente", "x"), ("Cloudinary:Nuvem", "x"), ("Cloudinary:Chave", "x"), ("Cloudinary:Segredo", "x"), ("Contato:Email", "x"), ("Contato:Responsavel", "x"))));

        var (linhas, pasta) = (new ConcurrentQueue<string>(), Path.Combine(site.PastaDeEmails, "simulados"));
        using var registros = new LoggerFactory([new Caderno(linhas)]);
        await new EmailEmArquivo(Config(("Email:Pasta", pasta)), new HostingEnvironment { EnvironmentName = "Production", ContentRootPath = pasta }, registros.CreateLogger<EmailEmArquivo>()).Enviar(new("para@exemplo.test", "Assunto", "Texto"));
        Assert.Contains("SIMULADO, ninguém recebeu", Assert.Single(linhas));
        Assert.DoesNotContain("para@exemplo.test", linhas.Single());
    }
}
