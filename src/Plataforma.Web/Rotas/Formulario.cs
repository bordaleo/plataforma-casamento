using Plataforma.Nucleo;

namespace Plataforma.Web.Rotas;

/// <summary>Lê os campos enviados e guarda o primeiro erro encontrado.</summary>
public class Formulario(IFormCollection campos)
{
    public string? Erro { get; private set; }
    public bool Ok => Erro is null;
    private void Falhou(string codigo) => Erro ??= codigo;

    /// <summary>Sem espaços nas pontas e sem o caractere nulo, que o PostgreSQL não aceita.</summary>
    public static string Limpo(IFormCollection campos, string nome) => campos[nome].ToString().Replace("\0", "").Trim();

    public string Texto(string nome, int maximo)
    {
        var v = Limpo(campos, nome);
        if (v.Length == 0 || v.Length > maximo) Falhou("texto");
        return v;
    }

    public string? TextoOpcional(string nome, int maximo)
    {
        var v = Limpo(campos, nome);
        if (v.Length > maximo) Falhou("texto");
        return v.Length == 0 ? null : v;
    }

    public decimal Valor(string nome, bool aceitaZero = false)
    {
        var texto = campos[nome].ToString();
        if (aceitaZero && string.IsNullOrWhiteSpace(texto)) return 0;
        if (!Dinheiro.Ler(texto, out var v) || v == 0 && !aceitaZero) Falhou("valor");
        return v;
    }

    public decimal? ValorOpcional(string nome) => string.IsNullOrWhiteSpace(campos[nome]) ? null : Valor(nome);

    public DateOnly Data(string nome)
    {
        if (!Datas.Ler(campos[nome], out var d)) Falhou("data");
        return d;
    }

    public DateOnly? DataOpcional(string nome) => string.IsNullOrWhiteSpace(campos[nome]) ? null : Data(nome);

    public int Inteiro(string nome, int minimo, int maximo, string erro)
    {
        if (!int.TryParse(campos[nome], out var n) || n < minimo || n > maximo) { Falhou(erro); return minimo; }
        return n;
    }

    public int? InteiroOpcional(string nome, int minimo, int maximo) =>
        string.IsNullOrWhiteSpace(campos[nome]) ? null : Inteiro(nome, minimo, maximo, "quantidade");

    public T Opcao<T>(string nome) where T : struct, Enum
    {
        // Por nome, nunca por número: "99" passaria em TryParse.
        var texto = campos[nome].ToString();
        if (Enum.GetNames<T>().Contains(texto)) return Enum.Parse<T>(texto);
        Falhou("texto");
        return default;
    }
}
