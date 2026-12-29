using Npgsql;

namespace Plataforma.Web.Servicos;

/// <summary>Confere, ao abrir, o que falta para e-mails, fotos e links funcionarem. O site abre mesmo assim, e o registro diz o que não vai funcionar.</summary>
public static class Configuracao
{
    /// <summary>"Brevo:ApiKey" se escreve Brevo__ApiKey no painel do servidor.</summary>
    public static string NoServidor(string nome) => nome.Replace(":", "__");

    /// <summary>
    /// Um banco que dorme sem uso derruba as conexões paradas: o site solta as dele antes, para ninguém receber uma já morta,
    /// e espera um pouco mais pela primeira, enquanto o banco acorda. Aceita também o endereço postgresql:// como o Neon entrega.
    /// </summary>
    public static string Conexao(string texto)
    {
        NpgsqlConnectionStringBuilder c;
        try { c = Uri.TryCreate(texto.Trim(), UriKind.Absolute, out var u) && (u.Scheme is "postgres" or "postgresql") ? DoEndereco(u) : new(texto); }
        // O erro original repete o texto, com a senha, e iria parar no registro do servidor: por isso ele não segue junto.
        catch (Exception x) when (x is ArgumentException or FormatException) { throw new InvalidOperationException("ConnectionStrings__Banco está em um formato que não dá para ler. Copie de novo o endereço inteiro do banco."); }
        c.ConnectionIdleLifetime = Math.Min(c.ConnectionIdleLifetime, 120);
        c.Timeout = c.Timeout == 0 ? 0 : Math.Max(c.Timeout, 30);
        return c.ConnectionString;
    }

    private static NpgsqlConnectionStringBuilder DoEndereco(Uri u)
    {
        var (usuario, senha) = u.UserInfo.Split(':', 2) is [var a, var b] ? (a, b) : throw new FormatException();
        var c = new NpgsqlConnectionStringBuilder
        {
            Host = u.Host, Port = u.Port > 0 ? u.Port : 5432, Database = Uri.UnescapeDataString(u.AbsolutePath.Trim('/')),
            Username = Uri.UnescapeDataString(usuario), Password = Uri.UnescapeDataString(senha), SslMode = SslMode.VerifyFull,   // por fora do computador, só com o servidor conferido
        };
        if (u.Query.Contains("channel_binding=require")) c.ChannelBinding = ChannelBinding.Require;
        return c;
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
        Falta("Contato:Email", "a página de contato abre sem o formulário, e ninguém consegue falar com vocês");
        Falta("Contato:Responsavel", "os termos e a privacidade não dizem quem responde pelo site");
        if (!Uri.TryCreate(c["EnderecoPublico"], UriKind.Absolute, out var u) || u.Scheme != Uri.UriSchemeHttps) lista.Add("EnderecoPublico precisa começar com https://: os links dos e-mails e dos convites saem errados");
        foreach (var nome in new[] { "Planos:Ligados", "Planos:Teste" }) if (!string.IsNullOrWhiteSpace(c[nome]) && !bool.TryParse(c[nome]!.Trim(), out _)) lista.Add($"{NoServidor(nome)} precisa ser true ou false: está valendo como false");
        foreach (var nome in new[] { "Planos:PrecoCerimonia", "Planos:PrecoFestaCompleta" }) if (!string.IsNullOrWhiteSpace(c[nome]) && Dominio.Planos.Centavos(c[nome]) is null) lista.Add($"{NoServidor(nome)} não dá para ler como preço: escreva só o número, com ponto nos centavos");
        return lista;
    }
}
