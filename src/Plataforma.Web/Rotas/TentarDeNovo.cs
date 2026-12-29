using Npgsql;
using Plataforma.Web.Dados;

namespace Plataforma.Web.Rotas;

/// <summary>
/// Um casamento, ou a própria conta de quem pede, pode ser apagado no mesmo instante. O banco então solta um dos dois pedidos, ou recusa a gravação
/// porque aquilo a que ela se liga já saiu. Repetir dá a resposta certa: grava, ou descobre que não existe mais.
/// Serve só para rotas que não fazem nada fora do banco antes de gravar.
/// </summary>
public class TentarDeNovo : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext c, EndpointFilterDelegate proximo)
    {
        for (var vez = 1; ; vez++)
            try { return await proximo(c); }
            catch (Exception x) when (vez < 4 && (Foi(x, PostgresErrorCodes.DeadlockDetected) || Foi(x, PostgresErrorCodes.ForeignKeyViolation)))
            {
                c.HttpContext.RequestServices.GetRequiredService<AppDb>().ChangeTracker.Clear();
                await Folga(vez);
            }
    }

    /// <summary>Uma espera curta e sorteada: se os dois lados repetissem na mesma hora, podiam se travar de novo até as tentativas acabarem.</summary>
    internal static Task Folga(int vez) => Task.Delay(Random.Shared.Next(20, 100) * vez);

    /// <summary>O EF embrulha o erro do banco em um ou dois outros.</summary>
    internal static bool Foi(Exception? x, string codigo)
    {
        for (; x is not null; x = x.InnerException) if (x is PostgresException p) return p.SqlState == codigo;
        return false;
    }
}
