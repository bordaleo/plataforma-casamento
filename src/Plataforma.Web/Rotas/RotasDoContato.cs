using Plataforma.Web.Servicos;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>A mensagem vai para o e-mail de quem cuida do site e não fica guardada aqui. O endereço dele não aparece na página.</summary>
public static class RotasDoContato
{
    public static void MapContato(this WebApplication app)
    {
        static string? Dono(IConfiguration c) => c["Contato:Email"]?.Trim() is { Length: > 0 } x ? x : null;

        app.MapGet("/api/contato", (IConfiguration config) => Results.Json(new { aberto = Dono(config) is not null }));

        app.MapPost("/contato", async (IFormCollection campos, HttpContext http, IConfiguration config, IEnviaEmail servico, LimiteDeContato limite, LimiteDeContatoPorDia porDia, ILogger<Correio> registro) =>
        {
            var f = new Formulario(campos);
            var (email, texto) = (f.Texto("email", 254), f.Texto("mensagem", 4000));
            if (!f.Ok) return Voltar("/contato", "erro", f.Erro!);
            if (!System.Net.Mail.MailAddress.TryCreate(email, out var lido) || lido.Address != email) return Voltar("/contato", "erro", "emailerrado");
            if (Dono(config) is not { } dono) return Voltar("/contato", "erro", "contatofora");
            var rede = Rede.De(http);
            if (!limite.Pode(rede)) return Voltar("/contato", "erro", "contatodemais");
            if (!porDia.Pode("site")) { limite.Devolver(rede); return Voltar("/contato", "erro", "contatofora"); }
            // Aqui a pessoa espera: dizer que a mensagem foi, sem ter ido, seria pior do que a demora.
            try { await servico.Enviar(new(dono, "Contato pelo site", $"De: {email}\n\n{texto}", email), CancellationToken.None); }
            catch (Exception x)
            {
                registro.LogError(x, "Contato não enviado: {Motivo}", x.Message);
                limite.Devolver(rede); porDia.Devolver("site");
                return Voltar("/contato", "erro", "contatofora");
            }
            return Voltar("/contato", "aviso", "enviado");
        }).RequireRateLimiting("conta");
    }
}
