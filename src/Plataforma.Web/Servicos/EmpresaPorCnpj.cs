using System.Text.Json;
using Plataforma.Nucleo;

namespace Plataforma.Web.Servicos;

/// <summary>O que é público e ajuda a decidir. Nome de sócio, telefone e endereço da empresa não saem daqui.</summary>
public record Empresa(string Cnpj, string? Nome, string? Situacao, bool Ativa, DateOnly? Desde, string? Cidade, string? Atividade);

/// <summary>Consulta o cadastro público de empresas pela BrasilAPI. Só o CNPJ sai daqui, e nada fica guardado.</summary>
public class EmpresaPorCnpj(HttpClient http)
{
    /// <summary>Com ou sem pontuação. Nulo se os dígitos finais não conferem.</summary>
    public static string? Limpar(string texto) => Pix.Chave(TipoDeChave.Cnpj, texto);

    /// <summary>`Achou` falso: o cadastro não conhece o número. Verdadeiro sem empresa: o serviço não respondeu.</summary>
    public async Task<(bool Achou, Empresa? Empresa)> Ler(string cnpj, CancellationToken pedido)
    {
        try
        {
            using var r = await http.GetAsync("api/cnpj/v1/" + cnpj, pedido);
            if (r.StatusCode == System.Net.HttpStatusCode.NotFound) return (false, null);
            if (!r.IsSuccessStatusCode) return (true, null);
            using var d = JsonDocument.Parse(await r.Content.ReadAsStringAsync(pedido));
            string? T(string nome) => d.RootElement.TryGetProperty(nome, out var v) && v.ValueKind == JsonValueKind.String && v.GetString() is { Length: > 0 } t ? t : null;
            var (situacao, cidade, uf) = (T("descricao_situacao_cadastral"), T("municipio"), T("uf"));
            return (true, new(cnpj, T("nome_fantasia"), situacao, situacao == "ATIVA", DateOnly.TryParse(T("data_inicio_atividade"), out var desde) ? desde : null,
                cidade is null ? null : uf is null ? cidade : $"{cidade}, {uf}", T("cnae_fiscal_descricao")));
        }
        catch (Exception x) when (x is HttpRequestException or JsonException or InvalidOperationException || x is OperationCanceledException && !pedido.IsCancellationRequested) { return (true, null); }
    }
}
