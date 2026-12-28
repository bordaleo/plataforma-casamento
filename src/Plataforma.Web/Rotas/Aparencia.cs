using System.Text.RegularExpressions;

namespace Plataforma.Web.Rotas;

/// <summary>O visual do convite e a cara do painel: um texto curto de pares, como "cor=1f2f55&amp;letra=classica". Quem dá sentido às opções é a tela.</summary>
public static partial class Aparencia
{
    public const int Maximo = 200;

    /// <summary>Só pares simples de letras e números: o texto vai para a página do convidado.</summary>
    [GeneratedRegex(@"^[a-z0-9]{1,12}=[a-z0-9]{1,12}(?:&[a-z0-9]{1,12}=[a-z0-9]{1,12}){0,14}\z")]
    private static partial Regex Aceito();

    /// <summary>A tela manda só as opções mexidas: quem muda o fundo não desfaz a cor que a outra pessoa acabou de escolher. Vazio volta ao padrão.</summary>
    public static bool Juntar(string? atual, string mudancas, out string? junto)
    {
        junto = null;
        if (mudancas == "") return true;
        if (!Aceito().IsMatch(mudancas)) return false;
        var pares = new List<KeyValuePair<string, string>>();
        foreach (var par in $"{atual}&{mudancas}".Split('&', StringSplitOptions.RemoveEmptyEntries).Select(x => x.Split('=')))
        {
            var (novo, i) = (KeyValuePair.Create(par[0], par[1]), pares.FindIndex(x => x.Key == par[0]));
            if (i < 0) pares.Add(novo); else pares[i] = novo;
        }
        junto = string.Join('&', pares.Select(x => $"{x.Key}={x.Value}"));
        return junto.Length <= Maximo;
    }
}
