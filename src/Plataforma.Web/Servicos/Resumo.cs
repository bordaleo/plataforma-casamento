using Microsoft.EntityFrameworkCore;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

public record Situacao(decimal Guardado, decimal Pago, decimal Orcado, decimal Contratado, decimal Falta, int Meses,
    decimal PorMes, decimal Ritmo, int Percentual, IReadOnlyList<Parcela> Abertas)
{
    /// <summary>Dinheiro disponível agora: o que foi guardado menos o que já saiu.</summary>
    public decimal Caixa => Guardado - Pago;
    public IReadOnlyList<Pagamento> Compromissos => [.. Abertas.Select(p => new Pagamento(p.Vencimento, p.Valor))];
}

/// <summary>Reúne os números do evento aberto. As contas ficam em Plataforma.Nucleo.</summary>
public class Resumo(AppDb db, Relogio relogio)
{
    public async Task<Situacao> Calcular(Evento evento)
    {
        var hoje = relogio.Hoje;
        var guardado = await db.Aportes.SumAsync(a => a.Valor);
        var desde = hoje.AddMonths(-3);
        var recente = await db.Aportes.Where(a => a.Data > desde && a.Data <= hoje).SumAsync(a => a.Valor);
        var pago = await db.Parcelas.Where(p => p.PagoEm != null).SumAsync(p => p.Valor);
        var orcado = await db.Itens.SumAsync(i => i.Contratado ?? i.Previsto);
        var contratado = await db.Itens.SumAsync(i => i.Contratado ?? 0);
        var abertas = await db.Parcelas.Include(p => p.Item).Where(p => p.PagoEm == null).OrderBy(p => p.Vencimento).ThenBy(p => p.Numero).ToListAsync();

        var falta = Math.Max(0, evento.Meta - guardado);
        var meses = evento.Data is { } data ? Calculos.MesesRestantes(hoje, data) : 0;
        return new(guardado, pago, orcado, contratado, falta, meses,
            evento.Data is null ? 0 : Calculos.PorMes(falta, meses),
            Math.Round(recente / 3, 2, MidpointRounding.ToZero), Calculos.Percentual(guardado, evento.Meta), abertas);
    }
}
