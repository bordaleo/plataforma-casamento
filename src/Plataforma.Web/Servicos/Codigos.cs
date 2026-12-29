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
public class Codigos(UserManager<Usuario> usuarios, Correio correio, LimiteDeCodigos envios, LimiteDeCodigosPorRede porRede,
    LimiteDeCodigosPorRedeNoDia porRedeNoDia, LimiteDeCodigosPorDia porDia, LimiteDeTentativasDoCodigo tentativas, LimiteDeTentativasPorCaixa porCaixa, TimeProvider tempo, IOptions<Marca> marca)
{
    // Vale de 30 a 40 minutos. O código padrão do Identity morre em 6, e há caixas que seguram por mais que isso a primeira mensagem de um remetente novo.
    private const int Passo = 10 * 60, Anteriores = 3;

    private static string Calcular(Usuario u, long passo)
    {
        var h = HMACSHA256.HashData(Encoding.UTF8.GetBytes(u.SecurityStamp!), Encoding.UTF8.GetBytes($"confirmar-email|{u.Id}|{u.Email!.ToUpperInvariant()}|{passo}"));
        return (BinaryPrimitives.ReadUInt64BigEndian(h) % 1_000_000).ToString("D6");
    }

    private long Agora => tempo.GetUtcNow().ToUnixTimeSeconds() / Passo;

    /// <summary>Gasta uma vez de cada limite, ou nenhuma. Nulo se pode mandar: a pessoa que já recebeu vários e a que ficou sem vaga leem textos diferentes.</summary>
    public string? SemVez(string usuarioId, string email, HttpContext http)
    {
        var rede = Rede.De(http);
        if (!envios.PodeOsDois(usuarioId, email)) return "codigosdemais";
        if (porRede.Pode(rede))
        {
            if (porRedeNoDia.Pode(rede))
            {
                if (porDia.Pode("todos")) return null;
                porRedeNoDia.Devolver(rede);
            }
            porRede.Devolver(rede);
        }
        envios.DevolverOsDois(usuarioId, email);
        return "semvaga";
    }

    /// <summary>Nada saiu: a vez volta para todos. Com `aContaPaga`, só a de quem pediu não volta.</summary>
    public void Devolver(string usuarioId, string email, string rede, bool aContaPaga = false)
    {
        if (aContaPaga) envios.Devolver(LimitePorConta.Caixa(email)); else envios.DevolverOsDois(usuarioId, email);
        porRede.Devolver(rede);
        porRedeNoDia.Devolver(rede);
        porDia.Devolver("todos");
    }

    /// <summary>Põe o código na fila do correio. Nulo se deu certo.</summary>
    public string? Mandar(Usuario u, HttpContext http, bool jaContou = false)
    {
        if (!jaContou && SemVez(u.Id, u.Email!, http) is { } erro) return erro;
        var (id, email, rede) = (u.Id, u.Email!, Rede.De(http));
        // O código fica fora do assunto, que vai para o registro quando o envio falha.
        correio.Mandar(new(email, $"Confirme o seu e-mail no {marca.Value.Nome}",
            $"Oi.\n\nO código para confirmar o seu e-mail é:\n\n{Calcular(u, Agora)}\n\nDigite na página que ficou aberta. Ele vale por meia hora.\n\nSe não foi você, pode ignorar. Não passe este código a ninguém."),
            seFalhar: () => Devolver(id, email, rede));
        return null;
    }

    /// <summary>Confere o código e confirma o e-mail. Nulo se deu certo.</summary>
    public async Task<string?> Erro(Usuario u, string codigo, HttpContext http)
    {
        if (!tentativas.Pode(u.Id)) return "codigotravado";   // gasta a vez antes de conferir
        // Pela caixa e pela rede juntas: apagar a conta e criar de novo não devolve os chutes, e um estranho de outra rede não trava o dono.
        if (!porCaixa.Pode($"{LimitePorConta.Caixa(u.Email!)}|{Rede.De(http)}")) { tentativas.Devolver(u.Id); return "codigotravadohoje"; }
        var digitado = Encoding.ASCII.GetBytes(string.Concat(codigo.Where(char.IsAsciiDigit)));
        var confere = false;
        for (var i = 0; i <= Anteriores; i++) confere |= CryptographicOperations.FixedTimeEquals(digitado, Encoding.ASCII.GetBytes(Calcular(u, Agora - i)));
        if (!confere) return "codigo";
        u.EmailConfirmed = true;
        return (await usuarios.UpdateAsync(u)).Succeeded ? null : "codigo";   // falha se o e-mail mudou neste instante
    }
}
