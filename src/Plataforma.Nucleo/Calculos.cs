namespace Plataforma.Nucleo;

public record Pagamento(DateOnly Vencimento, decimal Valor);
public record MesDeCaixa(DateOnly Mes, decimal Entra, decimal Sai, decimal Saldo);

/// <summary>Contas do painel. Funções puras: sem banco e sem relógio, para o mesmo código rodar no servidor e no navegador.</summary>
public static class Calculos
{
    public const int LimiteDeMeses = 120;

    /// <summary>Quantas vezes ainda dá para guardar. Pelo menos 1 enquanto a data não chegou; 0 depois dela.</summary>
    public static int MesesRestantes(DateOnly hoje, DateOnly data)
    {
        if (data <= hoje) return 0;
        var meses = (data.Year - hoje.Year) * 12 + data.Month - hoje.Month;
        if (data.Day < hoje.Day) meses--;
        return Math.Max(1, meses);
    }

    /// <summary>Arredonda para cima no centavo, para a soma nunca ficar abaixo do que falta.</summary>
    public static decimal PorMes(decimal falta, int meses) =>
        falta <= 0 ? 0 : meses <= 0 ? falta : Math.Ceiling(falta * 100 / meses) / 100;

    /// <summary>0 a 100, para baixo: 99,9% nunca aparece como meta batida.</summary>
    public static int Percentual(decimal parte, decimal total) =>
        total <= 0 || parte <= 0 ? 0 : (int)Math.Min(100, Math.Floor(parte * 100 / total));

    /// <summary>Divide sem perder centavos: os que sobram vão para as primeiras parcelas.</summary>
    public static IReadOnlyList<Pagamento> Parcelar(decimal total, int quantidade, DateOnly primeira)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(quantidade, 1);
        ArgumentOutOfRangeException.ThrowIfNegative(total);
        var (cada, sobra) = Math.DivRem(decimal.ToInt64(total * 100), quantidade);
        return [.. Enumerable.Range(0, quantidade)
            .Select(i => new Pagamento(primeira.AddMonths(i), (cada + (i < sobra ? 1 : 0)) / 100m))];
    }

    /// <summary>
    /// Saldo mês a mês. Atrasados pesam no mês atual. O dinheiro novo começa no mês que vem e para no mês do evento.
    /// </summary>
    public static IReadOnlyList<MesDeCaixa> Fluxo(decimal caixa, decimal porMes, DateOnly hoje, DateOnly evento,
        IEnumerable<Pagamento> pagamentos)
    {
        static DateOnly Mes(DateOnly d) => new(d.Year, d.Month, 1);
        var inicio = Mes(hoje);
        var limite = inicio.AddMonths(LimiteDeMeses - 1);
        DateOnly Dentro(DateOnly d) => d < inicio ? inicio : d > limite ? limite : d;

        var saidas = pagamentos.GroupBy(p => Dentro(Mes(p.Vencimento))).ToDictionary(g => g.Key, g => g.Sum(p => p.Valor));
        var fimDoEvento = Mes(evento);
        var fim = saidas.Keys.Append(Dentro(fimDoEvento)).Max();

        var linhas = new List<MesDeCaixa>();
        for (var mes = inicio; mes <= fim; mes = mes.AddMonths(1))
        {
            var entra = mes > inicio && mes <= fimDoEvento ? porMes : 0;
            var sai = saidas.GetValueOrDefault(mes);
            caixa += entra - sai;
            linhas.Add(new(mes, entra, sai, caixa));
        }
        return linhas;
    }

    /// <summary>Menor valor por mês que mantém o saldo sem ficar negativo. Nulo se nem isso resolve (falta dinheiro já).</summary>
    public static decimal? MinimoPorMes(decimal caixa, DateOnly hoje, DateOnly evento, IEnumerable<Pagamento> pagamentos)
    {
        decimal minimo = 0, entradas = 0;
        foreach (var m in Fluxo(caixa, 1, hoje, evento, pagamentos))
        {
            entradas += m.Entra;
            var semAportes = m.Saldo - entradas;
            if (semAportes >= 0) continue;
            if (entradas == 0) return null;
            minimo = Math.Max(minimo, PorMes(-semAportes, (int)entradas));
        }
        return minimo;
    }
}

public static class Contrato
{
    /// <summary>
    /// Entrada na primeira data e o resto em parcelas mensais. Sem entrada, a primeira parcela cai na primeira data;
    /// com entrada, as parcelas começam um mês depois.
    /// </summary>
    public static IReadOnlyList<Pagamento> Pagamentos(decimal total, decimal entrada, int parcelas, DateOnly primeira)
    {
        if (entrada <= 0) return Calculos.Parcelar(total, parcelas, primeira);
        var resto = total - entrada;
        return resto <= 0
            ? [new(primeira, total)]
            : [new(primeira, entrada), .. Calculos.Parcelar(resto, parcelas, primeira).Select((p, i) => p with { Vencimento = primeira.AddMonths(i + 1) })];
    }
}
