using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Rotas;

namespace Plataforma.Web.Servicos;

/// <summary>Única porta de entrada para os dados de um evento: só abre para quem é membro.</summary>
public class AcessoAoEvento(AppDb db)
{
    public Evento? Evento { get; private set; }
    /// <summary>A senha foi trocada depois desta entrada: quem está com ela não vê nem muda mais nada.</summary>
    public bool Saiu { get; private set; }
    private string? usuarioId;

    public async Task<Evento?> Abrir(Guid eventoId, ClaimsPrincipal pessoa)
    {
        usuarioId = pessoa.FindFirstValue(ClaimTypes.NameIdentifier);
        if (usuarioId is null) return null;
        var evento = await db.Eventos.Include(e => e.Membros).ThenInclude(m => m.Usuario)
            .FirstOrDefaultAsync(e => e.Id == eventoId && e.Membros.Any(m => m.UsuarioId == usuarioId));
        if (evento is null) return null;
        // O cookie leva alguns minutos para cair. Nesse tempo daria para criar um link e continuar na conta por outra porta.
        if (evento.Membros.First(m => m.UsuarioId == usuarioId).Usuario!.SecurityStamp != pessoa.FindFirstValue(new ClaimsIdentityOptions().SecurityStampClaimType)) { Saiu = true; return null; }
        db.AbrirEvento(evento.Id);
        return Evento = evento;
    }

    /// <summary>
    /// Dentro de uma transação: espera a vez deste casamento e relê o evento, que a outra pessoa pode ter mudado.
    /// Falso se quem pediu foi tirado da conta enquanto esperava.
    /// </summary>
    public async Task<bool> EsperarAVez()
    {
        await RotasDaFesta.TravarEvento(db, Evento!.Id);
        if (!await db.Membros.AnyAsync(m => m.EventoId == Evento.Id && m.UsuarioId == usuarioId)) return false;
        await db.Entry(Evento).ReloadAsync();
        return true;
    }
}

/// <summary>Protege toda rota de gravação em /e/{eventoId}: quem não é membro recebe 404, como se não existisse.</summary>
public class SomenteMembros : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext c, EndpointFilterDelegate proximo)
    {
        var http = c.HttpContext;
        var acesso = http.RequestServices.GetRequiredService<AcessoAoEvento>();
        if (!Guid.TryParse(http.GetRouteValue("eventoId")?.ToString(), out var id) || await acesso.Abrir(id, http.User) is null)
            return acesso.Saiu ? Results.Unauthorized() : Results.NotFound();
        return await proximo(c);
    }
}
