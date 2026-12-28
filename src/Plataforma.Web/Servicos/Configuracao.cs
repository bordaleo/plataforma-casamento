using Npgsql;

namespace Plataforma.Web.Servicos;

/// <summary>Confere, ao abrir, o que falta para e-mails, fotos e links funcionarem. O site abre mesmo assim, e o registro diz o que não vai funcionar.</summary>
public static class Configuracao
{
    /// <summary>"Brevo:ApiKey" se escreve Brevo__ApiKey no painel do servidor.</summary>
    public static string NoServidor(string nome) => nome.Replace(":", "__");

    /// <summary>
    /// Um banco que dorme sem uso derruba as conexões paradas: o site solta as dele antes, para ninguém receber uma já morta,
    /// e espera um pouco mais pela primeira, enquanto o banco acorda.
    /// </summary>
    public static string Conexao(string texto)
    {
        var c = new NpgsqlConnectionStringBuilder(texto);
        c.ConnectionIdleLifetime = Math.Min(c.ConnectionIdleLifetime, 120);
        c.Timeout = c.Timeout == 0 ? 0 : Math.Max(c.Timeout, 30);
        return c.ConnectionString;
    }

    public static bool UsaBrevo(IConfiguration c) => string.Equals(c["Email:Provedor"]?.Trim(), "brevo", StringComparison.OrdinalIgnoreCase);
    public static bool UsaCloudinary(IConfiguration c) => string.Equals(c["Fotos:Provedor"]?.Trim(), "cloudinary", StringComparison.OrdinalIgnoreCase);

    public static List<string> Pendencias(IConfiguration c)
    {
        var lista = new List<string>();
        void Falta(string nome, string efeito) { if (string.IsNullOrWhiteSpace(c[nome])) lista.Add($"Falta {NoServidor(nome)}: {efeito}."); }
        if (UsaBrevo(c)) foreach (var nome in new[] { "Brevo:ApiKey", "Email:Remetente" }) Falta(nome, "nenhum e-mail sai, e ninguém consegue abrir conta nova");
        else lista.Add("Falta Email__Provedor=brevo: os e-mails são SIMULADOS, ninguém recebe nem consegue abrir conta nova");
        if (UsaCloudinary(c)) foreach (var nome in new[] { "Cloudinary:Nuvem", "Cloudinary:Chave", "Cloudinary:Segredo" }) Falta(nome, "nenhuma foto é guardada");
        else lista.Add("Falta Fotos__Provedor=cloudinary: as fotos ficam no disco do servidor e somem na próxima publicação");
        if (!Uri.TryCreate(c["EnderecoPublico"], UriKind.Absolute, out var u) || u.Scheme != Uri.UriSchemeHttps) lista.Add("EnderecoPublico precisa começar com https://: os links dos e-mails e dos convites saem errados");
        return lista;
    }
}
