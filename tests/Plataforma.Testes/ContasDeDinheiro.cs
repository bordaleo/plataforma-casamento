using Plataforma.Nucleo;

namespace Plataforma.Testes;

public class ContasDeDinheiro
{
    private static DateOnly D(int a, int m, int d) => new(a, m, d);

    [Theory]
    [InlineData("1500", 1500)]
    [InlineData("1500,5", 1500.5)]
    [InlineData("1.500,50", 1500.5)]
    [InlineData("R$ 1.234.567,89", 1234567.89)]
    [InlineData("0", 0)]
    [InlineData("100000000", 100000000)]
    public void Le_valores_brasileiros(string texto, double esperado)
    {
        Assert.True(Dinheiro.Ler(texto, out var v));
        Assert.Equal((decimal)esperado, v);
    }

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    [InlineData("-10")]
    [InlineData("1.5")]
    [InlineData("1,234.56")]
    [InlineData("10,999")]
    [InlineData("abc")]
    [InlineData("1e9")]
    [InlineData("100000000,01")]
    [InlineData("99999999999999999999999999999999")]
    public void Recusa_o_que_e_ambiguo_ou_invalido(string? texto) => Assert.False(Dinheiro.Ler(texto, out _));

    [Theory]
    [InlineData(0, "R$ 0,00")]
    [InlineData(1234567.8, "R$ 1.234.567,80")]
    [InlineData(-5.5, "-R$ 5,50")]
    public void Escreve_em_reais(double valor, string esperado) => Assert.Equal(esperado, Dinheiro.Reais((decimal)valor));

    [Fact]
    public void Meses_restantes()
    {
        var hoje = D(2027, 1, 15);
        Assert.Equal(12, Calculos.MesesRestantes(hoje, D(2028, 1, 15)));
        Assert.Equal(11, Calculos.MesesRestantes(hoje, D(2028, 1, 14)));
        Assert.Equal(1, Calculos.MesesRestantes(hoje, D(2027, 1, 16)));
        Assert.Equal(0, Calculos.MesesRestantes(hoje, hoje));
        Assert.Equal(0, Calculos.MesesRestantes(hoje, D(2020, 1, 1)));
    }

    [Fact]
    public void Por_mes_nunca_fica_abaixo_do_que_falta()
    {
        Assert.Equal(33.34m, Calculos.PorMes(100, 3));
        Assert.Equal(0, Calculos.PorMes(0, 5));
        Assert.Equal(0, Calculos.PorMes(-50, 5));      // meta já batida
        Assert.Equal(100, Calculos.PorMes(100, 0));    // data passada: falta tudo agora
        foreach (var meses in Enumerable.Range(1, 60))
            Assert.True(Calculos.PorMes(Dinheiro.Maximo, meses) * meses >= Dinheiro.Maximo);
    }

    [Fact]
    public void Percentual_arredonda_para_baixo_e_respeita_limites()
    {
        Assert.Equal(99, Calculos.Percentual(99.99m, 100));
        Assert.Equal(100, Calculos.Percentual(250, 100));
        Assert.Equal(0, Calculos.Percentual(10, 0));
        Assert.Equal(0, Calculos.Percentual(-10, 100));
    }

    [Theory]
    [InlineData(100, 3)]
    [InlineData(0.01, 12)]
    [InlineData(0, 4)]
    [InlineData(100000000, 7)]
    [InlineData(4999.99, 24)]
    public void Parcelar_nao_perde_centavo(double total, int n)
    {
        var p = Calculos.Parcelar((decimal)total, n, D(2027, 1, 31));
        Assert.Equal(n, p.Count);
        Assert.Equal((decimal)total, p.Sum(x => x.Valor));
        Assert.True(p.Max(x => x.Valor) - p.Min(x => x.Valor) <= 0.01m);
    }

    [Fact]
    public void Parcelas_no_dia_31_vao_para_o_ultimo_dia_do_mes()
    {
        var p = Calculos.Parcelar(300, 3, D(2027, 1, 31));
        Assert.Equal([D(2027, 1, 31), D(2027, 2, 28), D(2027, 3, 31)], p.Select(x => x.Vencimento));
    }

    [Fact]
    public void Fluxo_soma_mes_a_mes_e_traz_atrasados_para_hoje()
    {
        var f = Calculos.Fluxo(1000, 500, D(2027, 1, 20), D(2027, 4, 10),
            [new(D(2026, 12, 1), 200), new(D(2027, 3, 5), 2500)]);
        Assert.Equal([800, 1300, -700, -200], f.Select(x => x.Saldo));
        Assert.Equal(200, f[0].Sai);
    }

    [Fact]
    public void Fluxo_com_data_passada_mostra_so_o_mes_atual_e_o_que_ainda_vence()
    {
        Assert.Single(Calculos.Fluxo(10, 500, D(2027, 1, 20), D(2025, 1, 1), []));
        var f = Calculos.Fluxo(100, 500, D(2027, 1, 20), D(2025, 1, 1), [new(D(2027, 2, 1), 60)]);
        Assert.Equal(40, f[^1].Saldo);   // não inventa aporte depois do evento
    }

    [Fact]
    public void Fluxo_tem_limite_de_tamanho_e_nao_esconde_divida_distante()
    {
        var f = Calculos.Fluxo(0, 0, D(2027, 1, 1), D(2099, 1, 1), [new(D(2098, 1, 1), 70)]);
        Assert.Equal(Calculos.LimiteDeMeses, f.Count);
        Assert.Equal(-70, f[^1].Saldo);
    }

    [Fact]
    public void Minimo_por_mes_e_o_menor_que_nao_deixa_negativo()
    {
        Pagamento[] contas = [new(D(2027, 3, 5), 1000), new(D(2027, 6, 5), 3000)];
        var min = Calculos.MinimoPorMes(500, D(2027, 1, 20), D(2027, 6, 30), contas)!.Value;
        Assert.All(Calculos.Fluxo(500, min, D(2027, 1, 20), D(2027, 6, 30), contas), m => Assert.True(m.Saldo >= 0));
        Assert.Contains(Calculos.Fluxo(500, min - 0.01m, D(2027, 1, 20), D(2027, 6, 30), contas), m => m.Saldo < 0);
        Assert.Null(Calculos.MinimoPorMes(0, D(2027, 1, 20), D(2027, 6, 30), [new(D(2027, 1, 25), 10)]));
        Assert.Equal(0, Calculos.MinimoPorMes(100, D(2027, 1, 20), D(2027, 6, 30), []));
    }
}
