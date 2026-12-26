using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Components;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Web.Components.Partes;

/// <summary>Base de toda página de evento: confere se a pessoa é membro antes de carregar qualquer dado.</summary>
[Authorize]
public abstract class PaginaDeEvento : ComponentBase
{
    [Parameter] public Guid EventoId { get; set; }
    [CascadingParameter] protected HttpContext Http { get; set; } = default!;
    [Inject] protected AcessoAoEvento Acesso { get; set; } = default!;
    [Inject] protected AppDb Db { get; set; } = default!;
    [Inject] protected Relogio Relogio { get; set; } = default!;
    [Inject] protected NavigationManager Nav { get; set; } = default!;
    protected Evento? Evento { get; private set; }
    protected string Base => $"/e/{EventoId}";

    protected sealed override async Task OnInitializedAsync()
    {
        var evento = await Acesso.Abrir(EventoId, Http.User);
        if (evento is null || !await Carregar(evento)) { Nav.NotFound(); return; }
        Evento = evento;   // só agora a página desenha algo
    }

    /// <summary>Carrega os dados. Devolve false se o que foi pedido não existe neste evento.</summary>
    protected virtual Task<bool> Carregar(Evento evento) => Task.FromResult(true);
}
