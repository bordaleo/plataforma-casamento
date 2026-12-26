using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Servicos;

/// <summary>Única porta de entrada para os dados de um evento: só abre para quem é membro.</summary>
public class AcessoAoEvento(AppDb db)
{
    public Evento? Evento { get; private set; }

    public async Task<Evento?> Abrir(Guid eventoId, ClaimsPrincipal pessoa)
    {
        var usuarioId = pessoa.FindFirstValue(ClaimTypes.NameIdentifier);
        if (usuarioId is null) return null;
        var evento = await db.Eventos.Include(e => e.Membros).ThenInclude(m => m.Usuario)
            .FirstOrDefaultAsync(e => e.Id == eventoId && e.Membros.Any(m => m.UsuarioId == usuarioId));
        if (evento is null) return null;
        db.AbrirEvento(evento.Id);
        return Evento = evento;
    }
}

/// <summary>Protege toda rota de gravação em /e/{eventoId}: quem não é membro recebe 404, como se não existisse.</summary>
public class SomenteMembros : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext c, EndpointFilterDelegate proximo)
    {
        var http = c.HttpContext;
        if (!Guid.TryParse(http.GetRouteValue("eventoId")?.ToString(), out var id)
            || await http.RequestServices.GetRequiredService<AcessoAoEvento>().Abrir(id, http.User) is null)
            return Results.NotFound();
        return await proximo(c);
    }
}
