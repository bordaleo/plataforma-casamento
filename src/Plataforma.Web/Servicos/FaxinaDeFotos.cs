using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Rotas;

namespace Plataforma.Web.Servicos;

/// <summary>
/// Apaga do serviço de fotos o que já saiu do site, e insiste até conseguir. A lista fica no banco: um serviço fora do ar ou um site
/// reiniciado não deixa foto de ninguém para trás. Sem nada na lista, dorme e não acorda o banco.
/// </summary>
public class FaxinaDeFotos(IServiceScopeFactory escopos, TimeProvider tempo, ILogger<FaxinaDeFotos> registro) : BackgroundService
{
    /// <summary>Um envio que estava no meio pode chegar ao serviço depois da primeira limpeza: cada foto é apagada de novo depois deste tempo.</summary>
    public static readonly TimeSpan Conferir = TimeSpan.FromMinutes(10), Insistir = TimeSpan.FromHours(1);
    private readonly SemaphoreSlim aviso = new(0, 1);

    public void Avisar() { try { aviso.Release(); } catch (SemaphoreFullException) { /* já foi avisada */ } }

    /// <summary>
    /// Um envio que não entrou no site. Apaga já e deixa na lista de qualquer jeito: o serviço pode responder "não existe" e só depois terminar de guardar a foto.
    /// </summary>
    public async Task Limpar(AppDb db, IFotos fotos, Guid eventoId, Guid? id, string grupo)
    {
        db.ChangeTracker.Clear();   // uma gravação que falhou não vai junto
        var falta = new FotoPorApagar { EventoId = eventoId, FotoId = id, Grupo = grupo, Desde = tempo.GetUtcNow().UtcDateTime };
        db.Add(falta);
        var anotada = await Gravar();   // com o banco fora do ar também tenta apagar: é a única chance desta foto
        if (await fotos.TentarApagar(eventoId, id, grupo, registro) && anotada) { falta.Saiu = true; await Gravar(); }
        Avisar();

        async Task<bool> Gravar()
        {
            try { await db.SaveChangesAsync(CancellationToken.None); return true; }
            catch (Exception x) { registro.LogError(x, "A lista de fotos por apagar não gravou: {Motivo}", x.Message); db.ChangeTracker.Clear(); return false; }
        }
    }

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            TimeSpan? volta;
            try { volta = await Passar(ct); }
            catch (Exception x) when (!ct.IsCancellationRequested) { registro.LogError(x, "A faxina de fotos parou: {Motivo}", x.Message); volta = Insistir; }
            catch (OperationCanceledException) { return; }
            using var acordar = CancellationTokenSource.CreateLinkedTokenSource(ct);
            try { await Task.WhenAny(aviso.WaitAsync(acordar.Token), Task.Delay(volta ?? Timeout.InfiniteTimeSpan, tempo, acordar.Token)); }
            finally { await acordar.CancelAsync(); }
        }
    }

    /// <summary>Uma passada na lista. Devolve quando voltar, ou nulo se não sobrou nada.</summary>
    public async Task<TimeSpan?> Passar(CancellationToken ct = default)
    {
        await using var escopo = escopos.CreateAsyncScope();
        var (db, fotos) = (escopo.ServiceProvider.GetRequiredService<AppDb>(), escopo.ServiceProvider.GetRequiredService<IFotos>());
        if (!fotos.Pronto) return null;   // pôr as chaves reinicia o site, e a lista continua daqui
        TimeSpan? volta = null;
        var seguidas = 0;
        foreach (var f in await db.FotosPorApagar.AsNoTracking().OrderBy(x => x.Desde).ToListAsync(ct))
        {
            var idade = tempo.GetUtcNow().UtcDateTime - f.Desde;
            if (f.Saiu && idade < Conferir) { Voltar(Conferir - idade); continue; }
            var saiu = await RotasDoAlbum.UmaPorVez(f.EventoId, f.FotoId, async () =>
                await EmUso(db, f, ct) ? (bool?)null : await fotos.TentarApagar(f.EventoId, f.FotoId, f.Grupo, registro));
            if (saiu.Feito && (saiu.Valor is null || saiu.Valor is true && idade >= Conferir))
            {
                await db.FotosPorApagar.Where(x => x.Id == f.Id).ExecuteDeleteAsync(ct);
                continue;
            }
            // Três seguidas sem sair: é o serviço que está fora. O resto da lista espera, em vez de cada foto gastar o seu tempo e registrar o seu erro.
            if (saiu is { Feito: true, Valor: false } && ++seguidas == 3) return volta is { } antes && antes < Insistir ? Limite(antes) : Insistir;
            if (saiu is { Feito: true, Valor: true })
            {
                seguidas = 0;
                await db.FotosPorApagar.Where(x => x.Id == f.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Saiu, true), ct);
            }
            Voltar(saiu is { Feito: true, Valor: true } ? Conferir - idade : saiu.Feito ? Insistir : Conferir);
        }
        void Voltar(TimeSpan falta) { if (volta is null || falta < volta) volta = falta; }
        return volta is { } v ? Limite(v) : null;
        static TimeSpan Limite(TimeSpan v) => v < TimeSpan.FromSeconds(1) ? TimeSpan.FromSeconds(1) : v;
    }

    /// <summary>A mesma foto pode ter voltado, por um envio repetido: aí ela é de alguém e fica.</summary>
    private static Task<bool> EmUso(AppDb db, FotoPorApagar f, CancellationToken ct) =>
        f.FotoId is null ? db.Eventos.AnyAsync(e => e.Id == f.EventoId, ct)
        : f.Grupo == IFotos.Album ? db.Album.IgnoreQueryFilters().AnyAsync(x => x.EventoId == f.EventoId && x.Id == f.FotoId, ct)
        : db.Presentes.IgnoreQueryFilters().AnyAsync(x => x.EventoId == f.EventoId && x.Id == f.FotoId, ct);
}
