using System.Net;

namespace Plataforma.Web.Servicos;

/// <summary>Conta tentativas por conta, na memória. O que já venceu sai de hora em hora, pela `FaxinaDosLimites`: endereço de rede e e-mail não ficam além do que precisam.</summary>
public abstract class LimitePorConta(TimeProvider tempo, int maximo, TimeSpan janela)
{
    private readonly Dictionary<string, (int Quantas, DateTimeOffset Ate)> contas = [];

    /// <summary>Gasta uma vez. Falso quando não sobra nenhuma até a janela acabar.</summary>
    public bool Pode(string usuarioId)
    {
        lock (contas)
        {
            var (quantas, ate) = contas.GetValueOrDefault(usuarioId);
            if (ate <= tempo.GetUtcNow()) (quantas, ate) = (0, tempo.GetUtcNow() + janela);
            if (quantas >= maximo) return false;
            contas[usuarioId] = (quantas + 1, ate);
            return true;
        }
    }

    public void Devolver(string usuarioId)
    {
        lock (contas) if (contas.TryGetValue(usuarioId, out var c) && c.Quantas > 0) contas[usuarioId] = (c.Quantas - 1, c.Ate);
    }

    /// <summary>
    /// Conta pela pessoa e também pela caixa de e-mail: trocar de conta não rende mais mensagens ao mesmo endereço.
    /// </summary>
    public bool PodeOsDois(string usuarioId, string email)
    {
        if (!Pode(usuarioId)) return false;
        if (Pode(Caixa(email))) return true;
        Devolver(usuarioId);
        return false;
    }

    public void DevolverOsDois(string usuarioId, string email) { Devolver(usuarioId); Devolver(Caixa(email)); }

    /// <summary>"lia+festa@gmail.com" e "l.i.a@gmail.com" chegam à mesma pessoa que "lia@gmail.com".</summary>
    public static string Caixa(string email)
    {
        var e = email.Trim().ToLowerInvariant();
        var arroba = e.LastIndexOf('@');
        if (arroba < 1) return "caixa:" + e;
        var (nome, casa) = (e[..arroba].Split('+')[0], e[(arroba + 1)..]);
        if (casa is "gmail.com" or "googlemail.com") (nome, casa) = (nome.Replace(".", ""), "gmail.com");
        return $"caixa:{nome}@{casa}";
    }

    /// <summary>Tira o que já venceu e diz quantos ficaram.</summary>
    public int Limpar()
    {
        lock (contas)
        {
            foreach (var velha in contas.Where(c => c.Value.Ate <= tempo.GetUtcNow()).Select(c => c.Key).ToList()) contas.Remove(velha);
            return contas.Count;
        }
    }

    public void Zerar(string usuarioId)
    {
        lock (contas) contas.Remove(usuarioId);
    }
}

/// <summary>De hora em hora, esquece os endereços de rede e os e-mails cuja contagem já venceu, mesmo sem ninguém usando o site.</summary>
public class FaxinaDosLimites(IEnumerable<LimitePorConta> limites, TimeProvider tempo) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken parar)
    {
        using var relogio = new PeriodicTimer(TimeSpan.FromHours(1), tempo);
        while (await relogio.WaitForNextTickAsync(parar)) foreach (var l in limites) l.Limpar();
    }
}

/// <summary>Poucos e-mails de senha por hora para a mesma conta, venham de onde vierem: ninguém lota a caixa de outra pessoa nem gasta a cota.</summary>
public class LimiteDeSenha(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:SenhaPorHora", 3), TimeSpan.FromHours(1));

/// <summary>Senha pedida de novo por quem já entrou. É separada da entrada: errar lá de fora não pode impedir o dono de agir aqui dentro.</summary>
public class LimiteDaConfirmacao(TimeProvider tempo) : LimitePorConta(tempo, 5, TimeSpan.FromMinutes(10));

/// <summary>Códigos de confirmação por hora, pela conta e pela caixa de e-mail.</summary>
public class LimiteDeCodigos(TimeProvider tempo) : LimitePorConta(tempo, 5, TimeSpan.FromHours(1));

/// <summary>Códigos pedidos da mesma rede em uma hora. É folgado porque um celular pode dividir o endereço com muita gente.</summary>
public class LimiteDeCodigosPorRede(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:CodigosPorRede", 30), TimeSpan.FromHours(1));

/// <summary>A mesma rede fica com um quinto do dia, no máximo: sozinha, ela não fecha o cadastro dos outros.</summary>
public class LimiteDeCodigosPorRedeNoDia(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, Math.Max(1, config.GetValue("Limites:CodigosPorDia", 200) / 5), TimeSpan.FromDays(1));

/// <summary>Pedidos de senha da mesma rede em um dia. É separado dos códigos: quem gasta os cadastros não tira o link de quem esqueceu a senha.</summary>
public class LimiteDeSenhaPorRede(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:SenhaPorRede", 40), TimeSpan.FromDays(1));

/// <summary>Teto do dia para os códigos do site todo. Os avisos de senha e de Pix não entram nesta conta.</summary>
public class LimiteDeCodigosPorDia(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:CodigosPorDia", 200), TimeSpan.FromDays(1));

/// <summary>Chutes por conta, e só por ela: errar em uma conta não pode travar o código certo de outra.</summary>
public class LimiteDeTentativasDoCodigo(TimeProvider tempo) : LimitePorConta(tempo, 10, TimeSpan.FromHours(1));

/// <summary>Chutes para a mesma caixa de e-mail vindos da mesma rede em um dia, mesmo que a conta seja apagada e criada de novo.</summary>
public class LimiteDeTentativasPorCaixa(TimeProvider tempo) : LimitePorConta(tempo, 30, TimeSpan.FromDays(1));

/// <summary>Quantas vezes por dia alguém entra em um casamento pelo link, pelo casamento e por quem entra. Cada entrada e cada saída manda e-mail.</summary>
public class LimiteDeEntradas(TimeProvider tempo) : LimitePorConta(tempo, 6, TimeSpan.FromDays(1));

/// <summary>O último e-mail de quem apaga a conta, pela caixa de e-mail: criar e apagar de novo não vira um jeito de encher a caixa de ninguém.</summary>
public class LimiteDeContaApagada(TimeProvider tempo) : LimitePorConta(tempo, 3, TimeSpan.FromDays(1));

/// <summary>Mensagens da página de contato, pela rede de quem escreve.</summary>
public class LimiteDeContato(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:ContatoPorHora", 5), TimeSpan.FromHours(1));

/// <summary>A mesma rede fica com um quinto do dia: sozinha, ela não fecha o contato dos outros.</summary>
public class LimiteDeContatoPorRedeNoDia(TimeProvider tempo) : LimitePorConta(tempo, 8, TimeSpan.FromDays(1));

/// <summary>Teto do dia para o contato do site todo: a cota de e-mails é a mesma dos códigos e avisos.</summary>
public class LimiteDeContatoPorDia(TimeProvider tempo) : LimitePorConta(tempo, 40, TimeSpan.FromDays(1));

/// <summary>De que rede veio o pedido. Em IPv6 uma casa tem bilhões de endereços, então conta o pedaço que é dela (/64).</summary>
public static class Rede
{
    public static string De(HttpContext http) => De(http.Connection.RemoteIpAddress);

    public static string De(IPAddress? ip)
    {
        if (ip is null) return "?";
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        var b = ip.GetAddressBytes();
        return b.Length == 4 ? ip.ToString() : Convert.ToHexString(b, 0, 8);
    }
}
