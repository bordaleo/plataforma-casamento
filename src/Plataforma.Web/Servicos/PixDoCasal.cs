using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Plataforma.Nucleo;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

public record ChaveAberta(ContaPix Conta, string Chave, string Nome);

/// <summary>
/// Guarda para onde vão os presentes. Quem trocasse a chave às escondidas levaria todos eles, então: a chave fica embaralhada
/// no banco, trocar pede a senha, os dois noivos são avisados e a nova só vale depois de um dia, ou quando a outra pessoa confirma.
/// </summary>
public class PixDoCasal(AppDb db, IDataProtectionProvider protecao, TimeProvider tempo, Correio correio, IOptions<Marca> marca, ILogger<PixDoCasal> registro)
{
    private static readonly TimeSpan Espera = TimeSpan.FromHours(24), ParaCorrigir = TimeSpan.FromHours(1);
    private const int TrocasPorHora = 6;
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
        try { return new(c, cofre.Unprotect(c.Chave), cofre.Unprotect(c.Nome)); }
        catch (CryptographicException e) { registro.LogError(e, "A chave Pix {Id} não abriu.", c.Id); return null; }
    }

    /// <summary>Cada troca manda e-mail aos dois. Sem limite, uma pessoa só gastaria a cota de todos. Conta por pessoa, em todos os casamentos dela: quem abusa não impede o par de pôr a chave certa.</summary>
    public async Task<bool> MuitasTrocas(string usuarioId)
    {
        var desde = Agora.AddHours(-1);
        return await db.ContasPix.IgnoreQueryFilters().CountAsync(c => c.PostaPor == usuarioId && c.CriadaEm > desde) >= TrocasPorHora;
    }

    public async Task Guardar(TipoDeChave tipo, string chave, string nome, string usuarioId)
    {
        var agora = Agora;
        // A primeira vale na hora, e quem a pôs tem uma hora, que não se renova, para corrigir a digitação. Fora isso, trocar espera.
        var primeira = await db.ContasPix.OrderBy(c => c.CriadaEm).FirstOrDefaultAsync();
        var vale = primeira is null || primeira.PostaPor == usuarioId && agora - primeira.CriadaEm < ParaCorrigir ? agora : agora + Espera;
        foreach (var c in await db.ContasPix.Where(c => c.SaiuEm == null && (c.ValeEm > agora || vale == agora)).ToListAsync()) c.SaiuEm = agora;
        db.Add(new ContaPix { Tipo = tipo, Chave = cofre.Protect(chave), Nome = cofre.Protect(nome), PostaPor = usuarioId, CriadaEm = agora, ValeEm = vale });
        await db.SaveChangesAsync();
    }

    /// <summary>Quem entrou hoje não confirma: senão, com uma sessão aberta, bastaria pôr mais uma conta para pular a espera.</summary>
    public bool PodeConfirmar(Membro m) => Agora - m.EntrouEm >= Espera;

    public async Task Confirmar(ContaPix c)
    {
        var agora = Agora;
        foreach (var x in await db.ContasPix.Where(x => x.SaiuEm == null && x.ValeEm <= agora).ToListAsync()) x.SaiuEm = agora;
        c.ValeEm = agora;
        await db.SaveChangesAsync();
    }

    /// <summary>Falso se não havia nada para tirar.</summary>
    public async Task<bool> Tirar(bool soAQueEspera)
    {
        var agora = Agora;
        foreach (var c in await db.ContasPix.Where(c => c.SaiuEm == null && (!soAQueEspera || c.ValeEm > agora)).ToListAsync()) c.SaiuEm = agora;
        return await db.SaveChangesAsync() > 0;
    }

    /// <summary>Quem saiu da conta não deixa troca esperando. Diz se a chave que vale agora foi posta por essa pessoa.</summary>
    public async Task<bool> SoltarDe(string usuarioId)
    {
        var agora = Agora;
        foreach (var c in await db.ContasPix.Where(c => c.SaiuEm == null && c.PostaPor == usuarioId && c.ValeEm > agora).ToListAsync()) c.SaiuEm = agora;
        await db.SaveChangesAsync();
        return (await Ler()).Vale?.Conta.PostaPor == usuarioId;   // uma chave antiga dela, já trocada pelo prazo, não conta
    }

    /// <summary>Os dois recebem o aviso, inclusive quem mudou. A chave não vai no e-mail.</summary>
    public void Avisar(Evento e, string oQueMudou) => correio.MandarATodos(e.Membros.Select(m => m.Usuario!.Email), "Mudança no Pix dos presentes",
        $"Oi.\n\n{oQueMudou}\n\nSe a mudança não foi de vocês, entrem no {marca.Value.Nome}, abram Presentes e tirem a chave. Depois olhem em Ajustes quem está na conta: {e.QuemTira()} pode tirar quem entrou depois. Trocar a senha só resolve se alguém entrou com a conta de um de vocês.");
}
