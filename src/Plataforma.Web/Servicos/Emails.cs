using System.Net.Http.Json;

namespace Plataforma.Web.Servicos;

public record Email(string Para, string Assunto, string Texto);

public interface IEnviaEmail { Task Enviar(Email email, CancellationToken ct = default); }

public static class AvisosPorEmail
{
    /// <summary>Avisos de segurança: a falha com uma pessoa não impede o aviso à outra nem desfaz o que já foi gravado.</summary>
    public static async Task EnviarATodos(this IEnviaEmail email, IEnumerable<string?> para, string assunto, string texto, ILogger registro)
    {
        foreach (var quem in para.OfType<string>())
            try { await email.Enviar(new(quem, assunto, texto)); }
            catch (Exception x) when (x is HttpRequestException or TaskCanceledException) { registro.LogError(x, "Falha ao enviar: {Assunto}", assunto); }
    }
}

/// <summary>Modo simulado: guarda o e-mail em arquivo, sem enviar nada a ninguém.</summary>
public class EmailEmArquivo(IConfiguration config, IHostEnvironment ambiente) : IEnviaEmail
{
    public Task Enviar(Email email, CancellationToken ct = default)
    {
        var pasta = Path.GetFullPath(config["Email:Pasta"] ?? "../../.local/emails", ambiente.ContentRootPath);
        Directory.CreateDirectory(pasta);
        var arquivo = Path.Combine(pasta, $"{DateTime.UtcNow:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}.txt");
        return File.WriteAllTextAsync(arquivo, $"SIMULADO, não enviado\nPara: {email.Para}\nAssunto: {email.Assunto}\n\n{email.Texto}\n", ct);
    }
}

/// <summary>Brevo. Só entra em uso com Email:Provedor = "brevo" e chave própria deste projeto.</summary>
public class EmailBrevo(HttpClient http, IConfiguration config) : IEnviaEmail
{
    public async Task Enviar(Email email, CancellationToken ct = default)
    {
        using var pedido = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email")
        {
            Content = JsonContent.Create(new
            {
                sender = new { email = config["Email:Remetente"], name = config["Marca:Nome"] },
                to = new[] { new { email = email.Para } },
                subject = email.Assunto,
                textContent = email.Texto,
            }),
        };
        pedido.Headers.Add("api-key", config["Brevo:ApiKey"]);
        using var resposta = await http.SendAsync(pedido, ct);
        resposta.EnsureSuccessStatusCode();
    }
}
