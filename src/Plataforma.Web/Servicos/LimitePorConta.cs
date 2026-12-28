namespace Plataforma.Web.Servicos;

/// <summary>Conta tentativas por conta, na memória. O que já venceu sai quando a lista cresce.</summary>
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
            if (contas.Count >= 10_000) foreach (var velha in contas.Where(c => c.Value.Ate <= tempo.GetUtcNow()).Select(c => c.Key).ToList()) contas.Remove(velha);
            contas[usuarioId] = (quantas + 1, ate);
            return true;
        }
    }

    public void Devolver(string usuarioId)
    {
        lock (contas) if (contas.TryGetValue(usuarioId, out var c) && c.Quantas > 0) contas[usuarioId] = (c.Quantas - 1, c.Ate);
    }

    /// <summary>
    /// Conta pela pessoa e também pela caixa de e-mail: trocar de conta não rende mais mensagens nem mais chutes ao mesmo endereço.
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

    public void Zerar(string usuarioId)
    {
        lock (contas) contas.Remove(usuarioId);
    }
}

/// <summary>Poucos e-mails de senha por hora para a mesma conta, venham de onde vierem: ninguém lota a caixa de outra pessoa nem gasta a cota.</summary>
public class LimiteDeSenha(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:SenhaPorHora", 3), TimeSpan.FromHours(1));

/// <summary>Senha pedida de novo por quem já entrou. É separada da entrada: errar lá de fora não pode impedir o dono de agir aqui dentro.</summary>
public class LimiteDaConfirmacao(TimeProvider tempo) : LimitePorConta(tempo, 5, TimeSpan.FromMinutes(10));

/// <summary>Códigos de confirmação por hora, pela conta e pela caixa de e-mail.</summary>
public class LimiteDeCodigos(TimeProvider tempo) : LimitePorConta(tempo, 5, TimeSpan.FromHours(1));

/// <summary>Códigos pedidos da mesma rede. É folgado porque um celular pode dividir o endereço com muita gente.</summary>
public class LimiteDeCodigosPorRede(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:CodigosPorRede", 30), TimeSpan.FromHours(1));

/// <summary>Teto do dia para o site todo, abaixo da cota do serviço de e-mail: sobra espaço para os avisos de senha e de Pix.</summary>
public class LimiteDeCodigosPorDia(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:CodigosPorDia", 200), TimeSpan.FromDays(1));

public class LimiteDeTentativasDoCodigo(TimeProvider tempo) : LimitePorConta(tempo, 10, TimeSpan.FromHours(1));
