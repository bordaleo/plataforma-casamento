using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Extensions.Primitives;
using Plataforma.Web.Dominio;

namespace Plataforma.Web.Rotas;

/// <summary>
/// Duas pessoas cuidam da mesma conta. A tela devolve o que estava vendo quando abriu, e o servidor compara com o que está gravado:
/// salvar uma janela antiga não pode apagar calado o que a outra pessoa acabou de mudar.
/// </summary>
internal static class Visto
{
    /// <summary>Um carimbo curto do que a janela edita. Valores entram em centavos: 3000 e 3000,00 são o mesmo.</summary>
    private static string Carimbo(params object?[] campos) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(campos)), 0, 8);
    private static long? Em(decimal? v) => v is { } x ? Painel.Centavos(x) : null;

    /// <summary>No preço por pessoa, o total e as unidades vêm da lista e do contrato, e não desta janela.</summary>
    internal static string De(ItemOrcamento i) => i.PorPessoa is null
        ? Carimbo(i.Categoria, i.Descricao, i.Fornecedor, i.Contato, i.MinimoDeUnidades, Em(i.Previsto), i.Unidades, i.Nomes)
        : Carimbo(i.Categoria, i.Descricao, i.Fornecedor, i.Contato, i.MinimoDeUnidades, "lista", Em(i.PorPessoa), Em(i.Fixo));

    internal static string De(Fornecedor f) => Carimbo(f.Tipo, f.Nome, f.Contato, f.Cnpj, Em(f.Preco), f.PorPessoa, Em(f.PorFora), f.ReuniaoDia, f.ReuniaoHora, f.Nota);

    /// <summary>A foto tem carimbo próprio, depois do ponto: ela sobe em um envio separado do resto da ficha.</summary>
    internal static string De(Presente p) => Carimbo(p.Nome, p.Descricao, Em(p.Valor), p.Partes, p.ValorLivre, p.Link, Em(p.LojaDe), Em(p.LojaAte), p.LojaVistoEm) + "." + Carimbo(p.Foto);

    /// <summary>
    /// Os envios desta mesma janela que ficaram sem resposta. A conexão pode ter caído depois de gravar: aí o que está no banco é da própria pessoa,
    /// e não de outra. Quem compara confere se o gravado é igual ao que um deles deixaria.
    /// </summary>
    internal static List<IFormCollection> SemResposta(IFormCollection campos)
    {
        if (campos["semResposta"].ToString() is not { Length: > 0 and <= 500_000 } texto) return [];
        try
        {
            return [.. (JsonSerializer.Deserialize<List<Dictionary<string, string?>?>>(texto) ?? []).OfType<Dictionary<string, string?>>().Take(5)
                .Select(x => new FormCollection(x.ToDictionary(y => y.Key, y => new StringValues(y.Value))))];
        }
        catch (JsonException) { return []; }
    }

    /// <summary>
    /// Verdade se a outra pessoa mudou isto com a janela aberta. O mesmo envio repetido depois de uma queda não conta, porque já está gravado.
    /// Sem o campo "versao" (uma aba aberta desde antes desta regra), vale como era.
    /// </summary>
    internal static bool Mudou(IFormCollection campos, string gravado, string ficaria) =>
        campos.ContainsKey("versao") && campos["versao"] != gravado && ficaria != gravado;

    /// <summary>O mesmo para um campo só: "de_x" é o que a tela mostrava em "x".</summary>
    internal static bool Mudou(IFormCollection campos, string campo, string? gravado, string? novo) =>
        campos.ContainsKey("de_" + campo) && Formulario.Limpo(campos, "de_" + campo) != (gravado ?? "") && (novo ?? "") != (gravado ?? "");

    /// <summary>Em dinheiro, vazio e zero são a mesma coisa, e 5000 é igual a 5.000,00.</summary>
    internal static bool Mudou(IFormCollection campos, string campo, decimal? gravado, decimal? novo) =>
        campos.ContainsKey("de_" + campo) && (new Formulario(campos).ValorOpcional("de_" + campo) ?? 0) != (gravado ?? 0) && (novo ?? 0) != (gravado ?? 0);

    /// <summary>
    /// Diz o que no convite já é desta mesma pessoa: o de cada convidado ou, sem convidado, o nome e o recado. Só prova o envio sem resposta que deixaria
    /// o convite inteiro como ele está, porque um campo igual não prova nada: duas pessoas podem marcar "Vai", e só uma ter escrito a alergia.
    /// Quem não aparece no envio entrou depois dele: não desfaz a prova, mas também não é coberto por ela, porque a resposta dele pode ser de outra pessoa.
    /// Use antes de mudar o convite.
    /// </summary>
    internal static Func<Convidado?, bool> EhMeu(IFormCollection campos, Convite c, bool doConvidado)
    {
        var provas = SemResposta(campos).Where(x =>
            (doConvidado ? Ficaria(x, "recado") == (c.Recado ?? "") : Ficaria(x, "nome") == c.Nome)
            && c.Convidados.Where(p => Diz(x, $"r_{p.Id}")).ToList() is { Count: > 0 } nele   // um envio sem ninguém não prova nada
            && nele.All(p => Ficaria(x, $"r_{p.Id}") is var r && r == p.Resposta.ToString()
                && (doConvidado || Ficaria(x, $"p_{p.Id}") == p.Nome)
                && (doConvidado && r != nameof(Resposta.Vai) ? "" : Ficaria(x, $"c_{p.Id}")) == (p.Restricao ?? ""))).ToList();
        return p => provas.Any(x => p is null || Diz(x, $"r_{p.Id}"));
    }

    /// <summary>O mesmo para a proposta de um fornecedor: preço e "por fora" juntos.</summary>
    internal static bool EhMeu(IFormCollection campos, decimal? preco, decimal porFora) => SemResposta(campos).Any(x =>
        new Formulario(x) is var f && Valor(x, f, "preco") == (preco ?? 0) && Valor(x, f, "porFora") == porFora && f.Ok);

    private static bool Diz(IFormCollection x, string campo) => x.ContainsKey(campo) || x.ContainsKey("de_" + campo);
    /// <summary>O campo que não foi no envio continuaria como a tela mostrava.</summary>
    private static string Ficaria(IFormCollection x, string campo) => Formulario.Limpo(x, x.ContainsKey(campo) ? campo : "de_" + campo);
    private static decimal Valor(IFormCollection x, Formulario f, string campo) =>
        (x.ContainsKey(campo) ? campo : "de_" + campo) is var c && Formulario.Limpo(x, c) == "" ? 0 : f.Valor(c, aceitaZero: true);
}
