namespace Plataforma.Nucleo;

public enum Estado { Coberto, EmParte, AindaNao, SemValor }

/// <param name="Unidades">Lugares, horas... Nulo quando o item só existe inteiro.</param>
/// <param name="Minimo">Menor quantidade que o fornecedor aceita. Abaixo dela, nada conta como coberto.</param>
public record ItemDaFesta(Guid Id, string Nome, decimal Valor, bool Contratado, int? Unidades = null, int Minimo = 1);

/// <param name="ParaOProximo">Quanto falta para cobrir a próxima unidade (ou o item inteiro).</param>
public record Coberto(ItemDaFesta Item, Estado Estado, int UnidadesCobertas, decimal Usado, decimal ParaOProximo);

public record Festa(IReadOnlyList<Coberto> Itens, decimal Sobra, decimal FaltaParaContratos)
{
    /// <summary>O próximo passo: o primeiro item, na ordem de preenchimento, que ainda não está todo coberto.</summary>
    public Coberto? Proximo { get; init; }
    public bool Completa => Itens.Count > 0 && Itens.All(i => i.Estado == Estado.Coberto);
}

/// <summary>
/// A festa que o dinheiro já guardado cobre. Regras:
/// 1. Contratos assinados vêm primeiro, porque já são compromisso.
/// 2. Depois, a ordem de importância que o casal escolheu.
/// 3. O dinheiro para no primeiro item que não couber: nada menos importante passa na frente.
/// 4. Só dinheiro recebido conta. Promessa não entra.
/// </summary>
public static class SeFosseHoje
{
    public static Festa Calcular(decimal guardado, IReadOnlyList<ItemDaFesta> naOrdemDoCasal)
    {
        var resto = Math.Max(0, guardado);
        var parou = false;
        var prontos = new Dictionary<Guid, Coberto>();
        Coberto? proximo = null;

        foreach (var item in naOrdemDoCasal.OrderByDescending(i => i.Contratado))   // ordenação estável
        {
            Coberto c;
            if (item.Valor <= 0) c = new(item, Estado.SemValor, 0, 0, 0);
            else if (parou) c = new(item, Estado.AindaNao, 0, 0, item.Valor);
            else c = Cobrir(item, resto);

            resto -= c.Usado;
            if (c.Estado is Estado.EmParte or Estado.AindaNao) { parou = true; proximo ??= c; }
            prontos[item.Id] = c;
        }
        var contratos = naOrdemDoCasal.Where(i => i.Contratado).Sum(i => i.Valor);
        return new([.. naOrdemDoCasal.Select(i => prontos[i.Id])], resto, Math.Max(0, contratos - guardado)) { Proximo = proximo };
    }

    private static Coberto Cobrir(ItemDaFesta item, decimal dinheiro)
    {
        if (dinheiro >= item.Valor) return new(item, Estado.Coberto, item.Unidades ?? 1, item.Valor, 0);
        if (item.Unidades is not > 1) return new(item, Estado.AindaNao, 0, 0, item.Valor - dinheiro);

        var n = item.Unidades.Value;
        var minimo = Math.Clamp(item.Minimo, 1, n);
        // Custo acumulado de k unidades, para cima no centavo: a soma nunca passa do valor do item.
        decimal Custo(int k) => k == n ? item.Valor : Math.Min(item.Valor, Math.Ceiling(item.Valor * 100 * k / n) / 100);
        var cabem = (int)Math.Min(n - 1, Math.Floor(dinheiro * n / item.Valor));
        while (cabem > 0 && Custo(cabem) > dinheiro) cabem--;
        return cabem < minimo
            ? new(item, Estado.AindaNao, 0, 0, Custo(minimo) - dinheiro)
            : new(item, Estado.EmParte, cabem, Custo(cabem), Custo(cabem + 1) - dinheiro);
    }
}
