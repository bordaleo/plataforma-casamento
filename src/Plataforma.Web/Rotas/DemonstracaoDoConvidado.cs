using Microsoft.AspNetCore.WebUtilities;
using static Plataforma.Web.Rotas.RotasDeConta;

namespace Plataforma.Web.Rotas;

/// <summary>Demonstração sem banco e sem pagamento: a resposta só existe no endereço da página seguinte.</summary>
public static class DemonstracaoDoConvidado
{
    public static readonly Dictionary<string, string> Pessoas = new() { ["celia"] = "Célia", ["osvaldo"] = "Osvaldo" };
    public static readonly Dictionary<string, string> Meses = new() { ["jan"] = "Janeiro", ["mar"] = "Março", ["mai"] = "Maio" };

    public static void MapDemonstracao(this WebApplication app) =>
        app.MapPost("/demonstracao/convidado", (IFormCollection campos) =>
        {
            var f = new Formulario(campos);
            f.Valor("valor", aceitaZero: true);
            if (!f.Ok) return Voltar("/demonstracao/convidado", "erro", f.Erro!);
            if (Pessoas.Keys.Any(p => campos[p] != "vou" && campos[p] != "nao")) return Voltar("/demonstracao/convidado", "erro", "texto");
            var resposta = Pessoas.Keys.Append("valor").Append("quando").ToDictionary(k => k, k => (string?)campos[k].ToString());
            return Results.LocalRedirect(QueryHelpers.AddQueryString("/demonstracao/convidado/resposta", resposta));
        });
}
