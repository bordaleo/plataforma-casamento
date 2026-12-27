using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

public record ChaveAberta(ContaPix Conta, string Chave);

/// <summary>
/// Guarda para onde vão os presentes. Quem trocasse a chave às escondidas levaria todos eles, então: a chave fica embaralhada
/// no banco, trocar pede a senha, os dois noivos são avisados e a nova só vale depois de um dia, ou quando a outra pessoa confirma.
/// </summary>
public class PixDoCasal(AppDb db, IDataProtectionProvider protecao, TimeProvider tempo, IEnviaEmail email, IOptions<Marca> marca, ILogger<PixDoCasal> registro)
{
    private static readonly TimeSpan Espera = TimeSpan.FromHours(24), ParaCorrigir = TimeSpan.FromHours(1);
    private readonly IDataProtector cofre = protecao.CreateProtector("pix-dos-presentes");
    private DateTime Agora => tempo.GetUtcNow().UtcDateTime;

    /// <summary>A chave que vale agora e a que está esperando, se houver.</summary>
    public async Task<(ChaveAberta? Vale, ChaveAberta? Espera)> Ler()
    {
        var agora = Agora;
        var l = await db.ContasPix.Where(c => c.SaiuEm == null).OrderByDescending(c => c.ValeEm).ToListAsync();
        return (Abrir(l.FirstOrDefault(c => c.ValeEm <= agora)), Abrir(l.FirstOrDefault(c => c.ValeEm > agora)));
    }

    private ChaveAberta? Abrir(ContaPix? c)
    {
        if (c is null) return null;
        try { return new(c, cofre.Unprotect(c.Chave)); }
        catch (CryptographicException e) { registro.LogError(e, "A chave Pix {Id} não abriu.", c.Id); return null; }
    }

    public async Task Guardar(TipoDeChave tipo, string chave, string nome, string usuarioId)
    {
        var agora = Agora;
        var ultima = await db.ContasPix.Where(c => c.ValeEm <= agora).MaxAsync(c => (DateTime?)c.ValeEm);
        // A primeira vale na hora, e há uma hora para corrigir um erro de digitação. Depois disso, trocar espera.
        var vale = ultima is null || agora - ultima < ParaCorrigir ? agora : agora + Espera;
        foreach (var c in await db.ContasPix.Where(c => c.SaiuEm == null && (c.ValeEm > agora || vale == agora)).ToListAsync()) c.SaiuEm = agora;
        db.Add(new ContaPix { Tipo = tipo, Chave = cofre.Protect(chave), Nome = nome, PostaPor = usuarioId, CriadaEm = agora, ValeEm = vale });
        await db.SaveChangesAsync();
    }

    public async Task Confirmar(ContaPix c)
    {
        var agora = Agora;
        foreach (var x in await db.ContasPix.Where(x => x.SaiuEm == null && x.ValeEm <= agora).ToListAsync()) x.SaiuEm = agora;
        c.ValeEm = agora;
        await db.SaveChangesAsync();
    }

    public async Task Tirar(bool soAQueEspera)
    {
        var agora = Agora;
        foreach (var c in await db.ContasPix.Where(c => c.SaiuEm == null && (!soAQueEspera || c.ValeEm > agora)).ToListAsync()) c.SaiuEm = agora;
        await db.SaveChangesAsync();
    }

    /// <summary>Os dois recebem o aviso, inclusive quem mudou. A chave não vai no e-mail.</summary>
    public async Task Avisar(Evento e, string oQueMudou)
    {
        foreach (var para in e.Membros.Select(m => m.Usuario!.Email).OfType<string>())
            try { await email.Enviar(new(para, "Mudança no Pix dos presentes", $"Oi.\n\n{oQueMudou}\n\nSe não foi uma de vocês duas pessoas, entrem no {marca.Value.Nome}, abram Presentes, tirem a chave e troquem a senha.")); }
            catch (HttpRequestException x) { registro.LogError(x, "Falha ao avisar da mudança no Pix."); }
    }
}
