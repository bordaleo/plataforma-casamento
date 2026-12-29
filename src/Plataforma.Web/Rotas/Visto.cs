using System.Security.Cryptography;
using System.Text.Json;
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

    internal static string De(Presente p) => Carimbo(p.Nome, p.Descricao, Em(p.Valor), p.Partes, p.ValorLivre, p.Link, p.Foto, Em(p.LojaDe), Em(p.LojaAte), p.LojaVistoEm);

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
}
