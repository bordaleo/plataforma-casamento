using System.Globalization;
using System.Text.RegularExpressions;

namespace Plataforma.Nucleo;

/// <summary>
/// Regra de dinheiro da plataforma: sempre decimal, sempre com 2 casas.
/// Dividir em meses arredonda para cima; parcelar nunca perde centavo; percentual exibido arredonda para baixo.
/// O formato é escrito à mão para dar o mesmo resultado no servidor e no navegador.
/// </summary>
public static partial class Dinheiro
{
    public const decimal Maximo = 100_000_000m;

    private static readonly NumberFormatInfo Formato = new()
    {
        NumberDecimalSeparator = ",", NumberGroupSeparator = ".", NumberGroupSizes = [3], NumberDecimalDigits = 2,
    };

    // Aceita 1500 | 1500,5 | 1.500,50. Recusa 1.5 e 1,234.56, que seriam ambíguos.
    [GeneratedRegex(@"^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$", RegexOptions.CultureInvariant)]
    private static partial Regex Aceito();

    /// <summary>Lê o que a pessoa digitou. Falha se vazio, negativo, ambíguo ou acima do máximo.</summary>
    public static bool Ler(string? texto, out decimal valor)
    {
        valor = 0;
        var limpo = (texto ?? "").Replace("R$", "").Replace(" ", "").Replace("\u00a0", "");
        return limpo.Length is > 0 and <= 20
            && Aceito().IsMatch(limpo)
            && decimal.TryParse(limpo.Replace(".", "").Replace(',', '.'), NumberStyles.AllowDecimalPoint,
                CultureInfo.InvariantCulture, out valor)
            && valor <= Maximo;
    }

    public static string Reais(decimal valor) =>
        (valor < 0 ? "-R$ " : "R$ ") + Math.Abs(valor).ToString("N2", Formato);

    /// <summary>Para preencher um campo de volta. Zero vira vazio.</summary>
    public static string Campo(decimal? valor) => valor is null or 0 ? "" : valor.Value.ToString("0.00", Formato);
}

public static class Datas
{
    private static readonly string[] Meses =
        ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

    public static string MesCurto(DateOnly d) => $"{Meses[d.Month - 1]}/{d.Year % 100:00}";
    public static string Curta(DateOnly d) => $"{d.Day:00}/{d.Month:00}/{d.Year}";

    public static bool Ler(string? texto, out DateOnly data) =>
        DateOnly.TryParseExact(texto, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out data)
        && data.Year is >= 2000 and <= 2100;
}
