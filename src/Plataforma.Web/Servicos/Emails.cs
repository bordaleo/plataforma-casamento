using System.Net.Http.Json;
using System.Threading.Channels;

namespace Plataforma.Web.Servicos;

public record Email(string Para, string Assunto, string Texto, string? ResponderA = null);

public interface IEnviaEmail { Task Enviar(Email email, CancellationToken ct = default); }

/// <summary>
/// Envia os e-mails por trás, um de cada vez: ninguém espera pelo serviço de fora, a falha dele não derruba a página,
/// e quem pede outra senha não descobre, pela demora, se a conta existe.
/// </summary>
public class Correio(IServiceScopeFactory escopos, ILogger<Correio> registro) : BackgroundService
{
    private readonly Channel<(Email Email, Action? SeFalhar)> fila = Channel.CreateBounded<(Email, Action?)>(1000);

    public void Mandar(Email email, Action? seFalhar = null)
    {
        if (fila.Writer.TryWrite((email, seFalhar))) return;
        registro.LogError("E-mail não enviado, a fila está cheia: {Assunto}", email.Assunto);
        seFalhar?.Invoke();
    }

    public void MandarATodos(IEnumerable<string?> para, string assunto, string texto)
    {
        foreach (var quem in para.OfType<string>()) Mandar(new(quem, assunto, texto));
    }

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        // Sem o `ct`: ao desligar, a fila fecha, e o que já estava nela ainda sai.
        await foreach (var (email, seFalhar) in fila.Reader.ReadAllAsync(CancellationToken.None))
            try
            {
                using var escopo = escopos.CreateScope();
                await escopo.ServiceProvider.GetRequiredService<IEnviaEmail>().Enviar(email, CancellationToken.None);
            }
            catch (Exception x)
            {
                registro.LogError(x, "E-mail não enviado: {Assunto}. {Motivo}", email.Assunto, x.Message);
                seFalhar?.Invoke();
            }
    }

    public override async Task StopAsync(CancellationToken ct)
    {
        fila.Writer.TryComplete();
        try { await (ExecuteTask ?? Task.CompletedTask).WaitAsync(ct); }
        catch (OperationCanceledException) { registro.LogError("O site desligou com e-mails por enviar."); }
        await base.StopAsync(ct);
    }
}

/// <summary>Modo simulado: guarda o e-mail em arquivo, sem enviar nada a ninguém.</summary>
public class EmailEmArquivo(IConfiguration config, IHostEnvironment ambiente, ILogger<EmailEmArquivo> registro) : IEnviaEmail
{
    public async Task Enviar(Email email, CancellationToken ct = default)
    {
        var pasta = Path.GetFullPath(config["Email:Pasta"] ?? "../../.local/emails", ambiente.ContentRootPath);
        if (!ambiente.IsDevelopment()) registro.LogWarning("SIMULADO, ninguém recebeu este e-mail: {Assunto}. Falta Email__Provedor=brevo.", email.Assunto);
        Directory.CreateDirectory(pasta);
        var arquivo = Path.Combine(pasta, $"{DateTime.UtcNow:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}.txt");
        // Escreve com outro nome e troca no fim: quem lê a pasta nunca pega um arquivo pela metade.
        await File.WriteAllTextAsync(arquivo + ".parte", $"SIMULADO, não enviado\nPara: {email.Para}\n{(email.ResponderA is { } r ? $"Responder a: {r}\n" : "")}Assunto: {email.Assunto}\n\n{email.Texto}\n", ct);
        File.Move(arquivo + ".parte", arquivo);
    }
}

/// <summary>Brevo. Só entra em uso com Email:Provedor = "brevo" e chave própria deste projeto.</summary>
public class EmailBrevo(HttpClient http, IConfiguration config) : IEnviaEmail
{
    public async Task Enviar(Email email, CancellationToken ct = default)
    {
        foreach (var nome in new[] { "Brevo:ApiKey", "Email:Remetente" })
            if (string.IsNullOrWhiteSpace(config[nome])) throw new InvalidOperationException("Falta " + Configuracao.NoServidor(nome));
        using var pedido = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email")
        {
            Content = JsonContent.Create(new
            {
                replyTo = email.ResponderA is { } r ? new { email = r } : null,
                sender = new { email = config["Email:Remetente"], name = config["Marca:Nome"] },
                to = new[] { new { email = email.Para } },
                subject = email.Assunto,
                textContent = email.Texto,
            }, options: new(System.Text.Json.JsonSerializerDefaults.Web) { DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull }),
        };
        pedido.Headers.Add("api-key", config["Brevo:ApiKey"]);
        using var resposta = await http.SendAsync(pedido, ct);
        resposta.EnsureSuccessStatusCode();
    }
}
