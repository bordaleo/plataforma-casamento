using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Plataforma.Web.Dados;

namespace Plataforma.Testes;

/// <summary>Sobe o site de verdade com um banco descartável, criado para os testes e apagado no fim.</summary>
public class Site : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string banco = $"casamento_teste_{Guid.NewGuid():N}";
    private string conexao = "";
    public string PastaDeEmails { get; } = Path.Combine(Path.GetTempPath(), $"emails-teste-{Guid.NewGuid():N}");

    /// <summary>Os e-mails saem por trás: espera chegarem os `quantos` primeiros para esta pessoa, do mais velho ao mais novo.</summary>
    public async Task<string[]> EmailsPara(string para, int quantos = 1)
    {
        for (var fim = DateTime.UtcNow.AddSeconds(20); ; await Task.Delay(30))
        {
            var l = Directory.GetFiles(PastaDeEmails, "*.txt").Order().Select(File.ReadAllText).Where(t => t.Contains($"Para: {para}\n") && !EhCodigo(t)).ToArray();
            if (l.Length >= quantos) return l;
            Assert.True(DateTime.UtcNow < fim, $"Chegaram {l.Length} de {quantos} e-mails.");
        }
    }

    private static bool EhCodigo(string texto) => texto.Contains("Assunto: Confirme o seu e-mail");

    /// <summary>Os códigos de confirmação mandados a este endereço, do mais velho ao mais novo. Os outros e-mails não os contam.</summary>
    public async Task<string[]> Codigos(string para, int quantos = 1)
    {
        for (var fim = DateTime.UtcNow.AddSeconds(20); ; await Task.Delay(30))
        {
            var l = Directory.GetFiles(PastaDeEmails, "*.txt").Order().Select(File.ReadAllText).Where(t => t.Contains($"Para: {para}\n") && EhCodigo(t)).ToArray();
            if (l.Length >= quantos) return [.. l.Select(t => System.Text.RegularExpressions.Regex.Match(t, @"^\d{6}\r?$", System.Text.RegularExpressions.RegexOptions.Multiline).Value.Trim())];
            Assert.True(DateTime.UtcNow < fim, $"Chegaram {l.Length} de {quantos} códigos.");
        }
    }

    public virtual async Task InitializeAsync()
    {
        var segredo = Environment.GetEnvironmentVariable("ConnectionStrings__Banco")
            ?? new ConfigurationBuilder().AddUserSecrets<Program>().Build().GetConnectionString("Banco")
            ?? throw new InvalidOperationException("Falta ConnectionStrings:Banco para os testes.");
        await using (var c = new NpgsqlConnection(segredo))
        {
            await c.OpenAsync();
            await using var cmd = new NpgsqlCommand($"create database {banco}", c);
            await cmd.ExecuteNonQueryAsync();
        }
        conexao = new NpgsqlConnectionStringBuilder(segredo) { Database = banco }.ConnectionString;
        _ = Server; // abre o site, o que aplica a migração
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await base.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
        await using var c = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(conexao) { Database = "casamento_dev" }.ConnectionString);
        await c.OpenAsync();
        await using var cmd = new NpgsqlCommand($"drop database if exists {banco} with (force)", c);
        await cmd.ExecuteNonQueryAsync();
        if (Directory.Exists(PastaDeEmails)) Directory.Delete(PastaDeEmails, true);
    }

    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        b.UseEnvironment("Development");
        b.UseSetting("ConnectionStrings:Banco", conexao);
        b.UseSetting("Limites:ContaPorMinuto", "100000");
        b.UseSetting("Limites:ConvidadoPorMinuto", "100000");
        b.UseSetting("Limites:CodigosPorRede", "100000");
        b.UseSetting("Limites:CodigosPorDia", "100000");
        b.UseSetting("Limites:SenhaPorRede", "100000");
        // Um site mínimo: os testes daqui são do servidor. As telas têm os próprios testes em web/testes.
        b.UseSetting("Site:Pasta", Paginas(Path.Combine(PastaDeEmails, "site")));
        b.UseSetting("Taxas:Endereco", "");   // os testes não dependem da internet
        b.UseSetting("Email:Pasta", PastaDeEmails);
        b.UseSetting("Fotos:Pasta", Path.Combine(PastaDeEmails, "fotos"));
    }

    public static string Paginas(string pasta)
    {
        Directory.CreateDirectory(pasta);
        foreach (var p in new[] { "index", "entrar", "painel", "convite", "404", "erro" }) File.WriteAllText(Path.Combine(pasta, p + ".html"), $"<h1>página {p}</h1>");
        File.WriteAllText(Path.Combine(pasta, "casamento.html"), "<title>TITULO_DO_CASAL</title><meta content=\"DETALHES_DO_CASAL\"><meta content=\"IMAGEM_DO_CASAL\">");
        return pasta;
    }

    public async Task<T> NoBanco<T>(Func<AppDb, Task<T>> f)
    {
        await using var escopo = Services.CreateAsyncScope();
        return await f(escopo.ServiceProvider.GetRequiredService<AppDb>());
    }

    protected virtual string Endereco => "http://localhost";
    public Navegador Abrir() => new(CreateClient(new() { AllowAutoRedirect = false, BaseAddress = new(Endereco) }), this);

    /// <summary>Uma pessoa nova, com conta criada e um evento próprio.</summary>
    public async Task<(Navegador Nav, string Evento)> Casal(string nome = "Lia", string? meta = "10.000")
    {
        var n = Abrir();
        await n.CriarConta(nome);
        var r = await n.Enviar("/eventos", new() { ["nome"] = $"Festa de {nome}", ["tipo"] = "Casamento", ["data"] = "2090-05-10", ["meta"] = meta ?? "" });
        Assert.Matches("^/e/[0-9a-f-]{36}$", r.Destino);
        return (n, r.Destino!);
    }
}

public record Resposta(HttpStatusCode Status, string Html, string? Destino);

/// <summary>Navega como uma pessoa: guarda os cookies e usa o código de segurança de cada formulário.</summary>
public class Navegador(HttpClient http, Site? site = null)
{
    public HttpClient Http => http;

    public async Task<Resposta> Ver(string caminho) => await Ler(await http.GetAsync(caminho));

    public async Task<string> Token() => (await PainelNovo.Json(this, "/api/eu")).GetProperty("token").GetString()!;

    /// <summary>Envia um formulário comum: a resposta é um redirecionamento.</summary>
    public async Task<Resposta> Enviar(string acao, Dictionary<string, string> campos)
    {
        campos["__RequestVerificationToken"] = await Token();
        return await Ler(await http.PostAsync(acao, new FormUrlEncodedContent(campos)));
    }

    public async Task<string> CriarConta(string nome, string voltar = "")
    {
        var email = $"{Guid.NewGuid():N}@exemplo.test";
        var r = await Enviar("/conta/criar", new() { ["nome"] = nome, ["email"] = email, ["senha"] = "uma frase boa", ["voltar"] = voltar });
        Assert.Equal(HttpStatusCode.Redirect, r.Status);
        Assert.DoesNotContain("erro=", r.Destino);
        // O caminho do código tem os próprios testes. Aqui a conta já nasce confirmada.
        if (site is not null) await site.NoBanco(db => db.Users.Where(u => u.Email == email).ExecuteUpdateAsync(s => s.SetProperty(u => u.EmailConfirmed, true)));
        return email;
    }

    private static async Task<Resposta> Ler(HttpResponseMessage r) =>
        new(r.StatusCode, WebUtility.HtmlDecode(await r.Content.ReadAsStringAsync()), r.Headers.Location?.ToString());
}

[CollectionDefinition("site")]
public class ComSite : ICollectionFixture<Site>;
