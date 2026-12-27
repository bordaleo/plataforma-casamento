namespace Plataforma.Web.Servicos;

/// <summary>Conta tentativas por conta, na memória. Só entra quem existe, então endereços inventados não ocupam espaço.</summary>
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

    public void Zerar(string usuarioId)
    {
        lock (contas) contas.Remove(usuarioId);
    }
}

/// <summary>Poucos e-mails de senha por hora para a mesma conta, venham de onde vierem: ninguém lota a caixa de outra pessoa nem gasta a cota.</summary>
public class LimiteDeSenha(TimeProvider tempo, IConfiguration config) : LimitePorConta(tempo, config.GetValue("Limites:SenhaPorHora", 3), TimeSpan.FromHours(1));

/// <summary>Senha pedida de novo por quem já entrou. É separada da entrada: errar lá de fora não pode impedir o dono de agir aqui dentro.</summary>
public class LimiteDaConfirmacao(TimeProvider tempo) : LimitePorConta(tempo, 5, TimeSpan.FromMinutes(10));
