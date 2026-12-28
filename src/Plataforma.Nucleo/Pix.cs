using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Plataforma.Nucleo;

public enum TipoDeChave { Email, Celular, Cpf, Cnpj, Aleatoria }

/// <summary>
/// O "copia e cola" do Pix com valor (BR Code estático do Banco Central). É só um texto: quem paga e quem recebe
/// são os bancos, e o dinheiro nunca passa pela plataforma.
/// </summary>
public static partial class Pix
{
    [GeneratedRegex(@"^[^@\s]{1,64}@[^@\s]+\.[^@\s.]{2,}$")] private static partial Regex Email();
    [GeneratedRegex("^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")] private static partial Regex Aleatoria();
    [GeneratedRegex("^[0-9A-Z]{12}[0-9]{2}$")] private static partial Regex Cnpj();

    // Celular com DDD e telefone fixo com parênteses valem sozinhos. O fixo solto parece número de pedido: só vale perto de "Pix", "chave", "telefone" ou "zap".
    [GeneratedRegex(@"(?<![0-9])(?:(?:\+?55[ ./-]{0,3}|0)?(?:\(0?[1-9][0-9]\)|[1-9][0-9])[ ./-]{0,3}9[ .-]?[0-9]{4}[ ./-]{0,3}[0-9]{4}|\(0?[1-9][0-9]\)[ ./-]{0,3}[2-5][0-9]{3}[ ./-]{0,3}[0-9]{4})(?![0-9])")] private static partial Regex Telefone();
    [GeneratedRegex(@"\b(?:pix|chave|tel(?:efone)?|fone(?! de ouvido)|cel(?:ular)?|zap|whats(?:app)?)\b[^0-9]{0,30}(?:\+?55[ ./-]{0,3}|0)?[1-9][0-9][ ./-]{0,3}(?:[2-5][0-9]{3}[ ./-]{0,3}[0-9]{4}|9(?:[ .-]{0,3}[0-9]){8})(?![0-9])|(?<![0-9])[1-9][0-9][ ./-]{0,3}(?:[2-5][0-9]{3}[ ./-]{0,3}[0-9]{4}|9(?:[ .-]{0,3}[0-9]){8})(?![0-9])[^0-9.,;!?\n]{0,30}\b(?:pix|chave|tel(?:efone)?|fone(?! de ouvido)|cel(?:ular)?|zap|whats(?:app)?)\b", RegexOptions.IgnoreCase)] private static partial Regex FixoComContexto();
    [GeneratedRegex(@"(?<![0-9])[0-9]{3}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{2}(?![0-9])")] private static partial Regex CpfNoTexto();
    [GeneratedRegex(@"(?<![0-9A-Z])(?:[0-9A-Z]{2}\.?[0-9A-Z]{3}\.?[0-9A-Z]{3}/?[0-9A-Z]{4}-?[0-9]{2}|[0-9]{2}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{4}[ ./-]{0,3}[0-9]{2})(?![0-9])", RegexOptions.IgnoreCase)] private static partial Regex CnpjNoTexto();
    // Agência tem quatro números: "agência 360 Viagens" é outra coisa. Quatro números seguidos de uma palavra também: "conta 2500 convidados". O "nº" chega aqui como "no", por causa do Normalize.
    [GeneratedRegex(@"[0-9a-z_.+%'-]@[^@\s]+\.[a-z]{2,}|[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}|br\.gov\.bcb\.pix|\bc/c[ :]*[0-9]{3,}|\bag(?:[êe]ncia|\.)?(?:[ :]*n(?:[úu]mero|[.o°]{0,3}))?[ :.]*(?:[0-9]{5,}|[0-9]{1,3}(?:\.[0-9]{3})+-[0-9x]|[0-9]{4}(?![0-9]| +[a-zà-ÿ]))|\bconta(?: corrente| poupan[çc]a)?(?:[ :]*n(?:[úu]mero|[.o°]{0,3}))?[ :]*(?:[0-9]{5,}|[0-9]{1,3}(?:\.[0-9]{3})+-[0-9x]|[0-9]{4}(?![0-9]| +[a-zà-ÿ]))", RegexOptions.IgnoreCase)] private static partial Regex OutraChave();
    [GeneratedRegex(@"[_\u2010-\u2015\u2212]")] private static partial Regex Tracos();   // o celular troca o hífen por um traço longo
    // O Normalize troca "nº" por "no", que é outra palavra: "façam o pedido no 31988887777".
    [GeneratedRegex(@"nº", RegexOptions.IgnoreCase)] private static partial Regex NumeroAbreviado();
    // O código da lista ou do pedido, na loja, pode ter o tamanho de um telefone. Só vale colado à palavra e com o número corrido: "nosso pedido: mandem para 31 98888-7777" é um telefone.
    [GeneratedRegex(@"(?<!\b(?:pix|chave)\b[^0-9.;!?\n]{0,40})\b(?:c[óo]digo|pedido|protocolo)(?: (?:d[aeo]s?|n(?:[úu]mero|[.°]{1,2}|\.o)|lista|casamento|presentes?|loja|site|compra|noivos)(?![a-zà-ÿ])){0,8}(?:(?<=\blista\b[^0-9.;!?\n]{0,30}) (?:n[ao]|d[ao]|em) [a-zà-ÿ]+(?: [a-zà-ÿ]+)?)?[ :#]{0,3}[0-9]{5,}(?![0-9]|[ ./-]{1,3}[0-9])(?![^0-9.,;!?\n]{0,30}\b(?:tel|telefone|fone|cel|celular|zap|whats|whatsapp|conta|banco)\b|[^0-9.;!?\n]{0,30}\b(?:pix|chave)\b)", RegexOptions.IgnoreCase)] private static partial Regex CodigoDaLoja();
    // O número dentro do endereço de uma página é da página: não é telefone. Sem https, só com uma palavra logo depois da barra: "wa.me/5531988887777" é um telefone.
    [GeneratedRegex(@"https?://(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#:][^\s]*)?|(?<![@a-z0-9.-])(?!(?:[a-z0-9-]+\.)*(?:wa\.me|whatsapp\.com)/)(?:[a-z0-9-]+\.)+[a-z]{2,}/[a-z][^\s]*", RegexOptions.IgnoreCase)] private static partial Regex EnderecoDePagina();

    /// <summary>Se um texto livre traz uma chave Pix, um telefone ou uma conta de banco. A mesma regra, com as mesmas expressões, está em site.js.</summary>
    public static bool EstaNoTexto(string texto)
    {
        texto = Tracos().Replace(EnderecoDePagina().Replace(NumeroAbreviado().Replace(texto, "n.").Normalize(NormalizationForm.FormKC), " "), "-");
        var semCodigo = CodigoDaLoja().Replace(texto, " ");
        return OutraChave().IsMatch(texto) || Telefone().IsMatch(semCodigo) || FixoComContexto().IsMatch(semCodigo)
            || CpfNoTexto().Matches(texto).Any(m => Chave(TipoDeChave.Cpf, m.Value) is not null)
            || CnpjNoTexto().Matches(texto).Any(m => Chave(TipoDeChave.Cnpj, m.Value) is not null);
    }

    /// <summary>Deixa a chave como o Banco Central pede, ou nulo se ela não pode existir.</summary>
    public static string? Chave(TipoDeChave tipo, string texto)
    {
        texto = texto.Trim();
        if (texto.Any(c => c > 126)) return null;
        var digitos = new string([.. texto.Where(char.IsAsciiDigit)]);
        switch (tipo)
        {
            case TipoDeChave.Email: texto = texto.ToLowerInvariant(); return texto.Length <= 77 && Email().IsMatch(texto) ? texto : null;
            case TipoDeChave.Aleatoria: texto = texto.ToLowerInvariant(); return Aleatoria().IsMatch(texto) ? texto : null;
            case TipoDeChave.Celular:
                if (digitos.Length == 13 && digitos.StartsWith("55")) digitos = digitos[2..];
                return digitos.Length == 11 && digitos[0] != '0' && digitos[1] != '0' && digitos[2] == '9' ? "+55" + digitos : null;
            case TipoDeChave.Cpf: return digitos.Length == 11 && digitos.Distinct().Count() > 1 && Confere(digitos, 9, 11) ? digitos : null;
            default:   // desde 2026 o CNPJ também pode ter letras
                var cnpj = new string([.. texto.ToUpperInvariant().Where(char.IsAsciiLetterOrDigit)]);
                return Cnpj().IsMatch(cnpj) && cnpj.Distinct().Count() > 1 && Confere(cnpj, 12, 9) ? cnpj : null;
        }
    }

    /// <summary>Os dois números finais do CPF e do CNPJ saem dos anteriores.</summary>
    private static bool Confere(string t, int tamanho, int pesoMaximo)
    {
        for (var n = tamanho; n < tamanho + 2; n++)
        {
            var soma = 0;
            for (var (i, peso) = (n - 1, 2); i >= 0; i--, peso = peso == pesoMaximo ? 2 : peso + 1) soma += (t[i] - '0') * peso;
            if (t[n] - '0' != (soma % 11 < 2 ? 0 : 11 - soma % 11)) return false;
        }
        return true;
    }

    /// <summary>O bastante para o casal reconhecer a chave, sem mostrá-la inteira.</summary>
    public static string Mascara(string chave) =>
        chave.Split('@') is [var antes, var depois] ? $"{antes[..Math.Min(2, antes.Length)]}…@{depois}" : $"{chave[..Math.Min(3, chave.Length)]}…{chave[^2..]}";

    public static string CopiaECola(string chave, string nome, decimal? valor, string codigo)
    {
        var t = Campo("00", "01") + Campo("26", Campo("00", "br.gov.bcb.pix") + Campo("01", chave)) + Campo("52", "0000") + Campo("53", "986")
            + (valor is { } v ? Campo("54", v.ToString("0.00", CultureInfo.InvariantCulture)) : "")
            + Campo("58", "BR") + Campo("59", Simples(nome, 25)) + Campo("60", "BRASILIA") + Campo("62", Campo("05", codigo)) + "6304";
        return t + Crc(t).ToString("X4");
    }

    private static string Campo(string id, string valor) => $"{id}{valor.Length:00}{valor}";

    /// <summary>Sem acento nem sinal: há banco que recusa o código por causa deles.</summary>
    private static string Simples(string nome, int maximo)
    {
        var t = new string([.. nome.Normalize(NormalizationForm.FormD).Where(c => char.IsAsciiLetterOrDigit(c) || c == ' ')]).Trim();
        t = t.Length <= maximo ? t : t[..maximo].TrimEnd();
        return t.Length == 0 ? "CASAL" : t;
    }

    private static ushort Crc(string texto)
    {
        ushort crc = 0xFFFF;
        foreach (var b in Encoding.ASCII.GetBytes(texto))
        {
            crc ^= (ushort)(b << 8);
            for (var i = 0; i < 8; i++) crc = (ushort)((crc & 0x8000) != 0 ? crc << 1 ^ 0x1021 : crc << 1);
        }
        return crc;
    }
}
