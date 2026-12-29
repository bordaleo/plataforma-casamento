using System.Collections.Concurrent;
using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>As mensagens que já saíram há pouco: tocar de novo depois de a conexão cair não manda a mesma duas vezes. O texto não fica aqui, só um resumo dele.</summary>
public class CartasDoContato(TimeProvider tempo)
{
    private readonly ConcurrentDictionary<string, (Lazy<Task<string?>> Envio, DateTimeOffset Ate)> cartas = new();

    /// <summary>`mandar` devolve o erro, ou nulo se foi. O que falhou pode ser tentado de novo.</summary>
    public async Task<string?> UmaVez(string carta, Func<Task<string?>> mandar)
    {
        var agora = tempo.GetUtcNow();
        foreach (var velha in cartas.Where(c => c.Value.Ate <= agora)) cartas.TryRemove(velha);
        var chave = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(carta)));
        var esta = cartas.GetOrAdd(chave, _ => (new(mandar), agora + TimeSpan.FromDays(1)));
        var erro = await esta.Envio.Value;
        if (erro is not null) cartas.TryRemove(KeyValuePair.Create(chave, esta));
        return erro;
    }
}

/// <summary>A mensagem vai para o e-mail de quem cuida do site e não fica guardada aqui. O endereço dele não aparece na página.</summary>
public static class RotasDoContato
{
    public static void MapContato(this WebApplication app)
    {
        static string? Dono(IConfiguration c) => c["Contato:Email"]?.Trim() is { Length: > 0 } x ? x : null;

        app.MapGet("/api/contato", (IConfiguration config) => Results.Json(new { aberto = Dono(config) is not null, responsavel = config["Contato:Responsavel"]?.Trim() is { Length: > 0 } nome ? nome : null }));

        app.MapPost("/contato", async (IFormCollection campos, HttpContext http, IConfiguration config, IEnviaEmail servico, CartasDoContato cartas, LimiteDeContato porHora, LimiteDeContatoPorRedeNoDia porRede, LimiteDeContatoPorDia porDia, ILogger<Correio> registro) =>
        {
            var f = new Formulario(campos);
            var (email, texto) = (f.Texto("email", 254), f.Texto("mensagem", 4000));
            if (!f.Ok) return Voltar("/contato", "erro", f.Erro!);
            // "maria@gmail" é um endereço possível, mas a resposta nunca chegaria.
            if (!System.Net.Mail.MailAddress.TryCreate(email, out var lido) || lido.Address != email || !lido.Host.Trim('.').Contains('.')) return Voltar("/contato", "erro", "emailerrado");
            if (Dono(config) is not { } dono) return Voltar("/contato", "erro", "contatofora");
            return await cartas.UmaVez($"{campos["id"]}\n{email}\n{texto}", Mandar) is { } erro ? Voltar("/contato", "erro", erro) : Voltar("/contato", "aviso", "enviado");

            async Task<string?> Mandar()
            {
                var rede = Rede.De(http);
                if (!porHora.Pode(rede)) return "contatodemais";
                if (!porRede.Pode(rede)) { porHora.Devolver(rede); return "contatoamanha"; }
                if (!porDia.Pode("site"))
                {
                    porHora.Devolver(rede); porRede.Devolver(rede);
                    registro.LogError("O contato chegou ao teto do dia e está fechado para todos");
                    return "contatofora";
                }
                // Aqui a pessoa espera: dizer que a mensagem foi, sem ter ido, seria pior do que a demora.
                try { await servico.Enviar(new(dono, "Contato pelo site", $"De: {email}\n\n{texto}", email), CancellationToken.None); return null; }
                catch (Exception x)
                {
                    registro.LogError(x, "Contato não enviado: {Motivo}", x.Message);
                    porHora.Devolver(rede); porRede.Devolver(rede); porDia.Devolver("site");
                    return "contatofora";
                }
            }
        }).RequireRateLimiting("conta");
    }
}
