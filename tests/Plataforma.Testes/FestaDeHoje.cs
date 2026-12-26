using Plataforma.Nucleo;

namespace Plataforma.Testes;

public class FestaDeHoje
{
    private static ItemDaFesta I(string nome, decimal valor, bool contrato = false, int? unidades = null, int minimo = 1) =>
        new(Guid.NewGuid(), nome, valor, contrato, unidades, minimo);

    [Fact]
    public void Preenche_na_ordem_e_conta_lugares()
    {
        var f = SeFosseHoje.Calcular(7400, [I("Cartório", 1500), I("DJ", 2200), I("Jantar", 14400, unidades: 90), I("Fotos", 4300)]);
        Assert.Equal([Estado.Coberto, Estado.Coberto, Estado.EmParte, Estado.AindaNao], f.Itens.Select(i => i.Estado));
        Assert.Equal(23, f.Itens[2].UnidadesCobertas);
        Assert.Equal(20, f.Sobra);
        Assert.Equal(140, f.Proximo!.ParaOProximo);
    }

    [Fact]
    public void Nada_menos_importante_passa_na_frente()
    {
        var f = SeFosseHoje.Calcular(1000, [I("Local", 5000), I("Bolo", 300)]);
        Assert.All(f.Itens, i => Assert.Equal(Estado.AindaNao, i.Estado));
        Assert.Equal(4000, f.Proximo!.ParaOProximo);
        Assert.Equal(1000, f.Sobra);
    }

    [Fact]
    public void Contrato_assinado_e_pago_primeiro_mas_a_lista_mantem_a_ordem()
    {
        var f = SeFosseHoje.Calcular(1000, [I("Bolo", 300), I("Salão", 900, contrato: true)]);
        Assert.Equal(["Bolo", "Salão"], f.Itens.Select(i => i.Item.Nome));
        Assert.Equal([Estado.AindaNao, Estado.Coberto], f.Itens.Select(i => i.Estado));
        Assert.Equal(0, f.FaltaParaContratos);
        Assert.Equal(400, SeFosseHoje.Calcular(500, [I("Salão", 900, contrato: true)]).FaltaParaContratos);
    }

    [Fact]
    public void Respeita_o_minimo_do_fornecedor()
    {
        var jantar = I("Jantar", 10000, unidades: 100, minimo: 50);
        var pouco = SeFosseHoje.Calcular(4900, [jantar]);
        Assert.Equal(Estado.AindaNao, pouco.Itens[0].Estado);
        Assert.Equal(100, pouco.Proximo!.ParaOProximo);
        Assert.Equal(50, SeFosseHoje.Calcular(5000, [jantar]).Itens[0].UnidadesCobertas);
    }

    [Fact]
    public void Casos_de_borda()
    {
        Assert.False(SeFosseHoje.Calcular(100, []).Completa);
        Assert.Equal(Estado.SemValor, SeFosseHoje.Calcular(100, [I("Sem preço", 0)]).Itens[0].Estado);
        Assert.Equal(0, SeFosseHoje.Calcular(-50, [I("Bolo", 10)]).Sobra);
        var cheia = SeFosseHoje.Calcular(Dinheiro.Maximo, [I("Tudo", Dinheiro.Maximo, unidades: 3)]);
        Assert.True(cheia.Completa);
        Assert.Null(cheia.Proximo);
    }

    [Fact]
    public void O_dinheiro_sempre_fecha_a_conta()
    {
        var sorte = new Random(7);
        for (var t = 0; t < 5000; t++)
        {
            var itens = Enumerable.Range(0, sorte.Next(1, 7)).Select(n => I($"i{n}", sorte.Next(0, 900_000) / 100m, sorte.Next(3) == 0,
                sorte.Next(2) == 0 ? sorte.Next(1, 200) : null, sorte.Next(1, 60))).ToList();
            var guardado = sorte.Next(0, 2_000_000) / 100m;
            var f = SeFosseHoje.Calcular(guardado, itens);
            Assert.Equal(guardado, f.Sobra + f.Itens.Sum(i => i.Usado));
            Assert.All(f.Itens, i => Assert.InRange(i.Usado, 0, i.Item.Valor));
            if (f.Proximo is not { } p) continue;
            // Guardar exatamente o que a tela pede faz a festa crescer; um centavo a menos, não.
            int Unidades(decimal g) => SeFosseHoje.Calcular(g, itens).Itens.Single(i => i.Item.Id == p.Item.Id).UnidadesCobertas;
            Assert.True(p.ParaOProximo > 0);
            Assert.True(Unidades(guardado + p.ParaOProximo) > p.UnidadesCobertas);
            Assert.Equal(p.UnidadesCobertas, Unidades(guardado + p.ParaOProximo - 0.01m));
        }
    }
}
