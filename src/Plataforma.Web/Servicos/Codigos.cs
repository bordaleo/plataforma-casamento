using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

/// <summary>
/// O código de seis números que prova que o e-mail é de quem abriu a conta. Nada fica guardado: ele é calculado do endereço, da
/// hora e do carimbo de segurança da conta, que só o servidor conhece. Deixa de valer com o tempo ou quando um dos dois muda.
/// </summary>
public class Codigos(UserManager<Usuario> usuarios, Correio correio, LimiteDeCodigos envios, LimiteDeCodigosPorRede porRede, LimiteDeCodigosPorDia porDia,
    LimiteDeTentativasDoCodigo tentativas, TimeProvider tempo, IOptions<Marca> marca)
{
    // Vale de 30 a 40 minutos. O código padrão do Identity morre em 6, e há caixas que seguram por mais que isso a primeira mensagem de um remetente novo.
    private const int Passo = 10 * 60, Anteriores = 3;

    private static string Rede(HttpContext http) => http.Connection.RemoteIpAddress?.ToString() ?? "?";

    private static string Calcular(Usuario u, long passo)
    {
        var h = HMACSHA256.HashData(Encoding.UTF8.GetBytes(u.SecurityStamp!), Encoding.UTF8.GetBytes($"confirmar-email|{u.Id}|{u.Email!.ToUpperInvariant()}|{passo}"));
        return (BinaryPrimitives.ReadUInt64BigEndian(h) % 1_000_000).ToString("D6");
    }

    private long Agora => tempo.GetUtcNow().ToUnixTimeSeconds() / Passo;

    public bool PodeMandar(string usuarioId, string email, HttpContext http)
    {
        if (!envios.PodeOsDois(usuarioId, email)) return false;
        if (!porRede.Pode(Rede(http))) { envios.DevolverOsDois(usuarioId, email); return false; }
        if (porDia.Pode("todos")) return true;
        envios.DevolverOsDois(usuarioId, email);
        porRede.Devolver(Rede(http));
        return false;
    }

    public bool Mandar(Usuario u, HttpContext http, bool jaContou = false)
    {
        if (!jaContou && !PodeMandar(u.Id, u.Email!, http)) return false;
        var (id, email, rede) = (u.Id, u.Email!, Rede(http));
        // O código fica fora do assunto, que vai para o registro quando o envio falha.
        correio.Mandar(new(email, $"Confirme o seu e-mail no {marca.Value.Nome}",
            $"Oi.\n\nO código para confirmar o seu e-mail é:\n\n{Calcular(u, Agora)}\n\nDigite na página que ficou aberta. Ele vale por meia hora.\n\nSe não foi você, pode ignorar. Não passe este código a ninguém."),
            seFalhar: () => { envios.DevolverOsDois(id, email); porRede.Devolver(rede); porDia.Devolver("todos"); });
        return true;
    }

    /// <summary>Confere o código e confirma o e-mail. Nulo se deu certo.</summary>
    public async Task<string?> Erro(Usuario u, string codigo)
    {
        if (!tentativas.PodeOsDois(u.Id, u.Email!)) return "codigotravado";   // gasta a vez antes de conferir
        var digitado = Encoding.ASCII.GetBytes(string.Concat(codigo.Where(char.IsAsciiDigit)));
        var confere = false;
        for (var i = 0; i <= Anteriores; i++) confere |= CryptographicOperations.FixedTimeEquals(digitado, Encoding.ASCII.GetBytes(Calcular(u, Agora - i)));
        if (!confere) return "codigo";
        u.EmailConfirmed = true;
        return (await usuarios.UpdateAsync(u)).Succeeded ? null : "codigo";   // falha se o e-mail mudou neste instante
    }
}
