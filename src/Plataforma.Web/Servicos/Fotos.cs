using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Plataforma.Web.Servicos;

/// <summary>Guarda a foto do evento ou de um presente dele. Uma de cada: a nova substitui a anterior.</summary>
public interface IFotos
{
    /// <returns>O endereço da foto, para usar na página.</returns>
    /// <remarks>O lugar leva sempre o evento: o id do presente vem do navegador e poderia ser o de outro casal.</remarks>
    Task<string> Guardar(Guid eventoId, byte[] foto, Guid? presenteId = null, CancellationToken ct = default);
}

public static class GuardarFoto
{
    /// <summary>Nulo se o serviço de fotos falhou, demorou ou não está configurado. O motivo vai para o registro.</summary>
    public static async Task<string?> Tentar(this IFotos fotos, Guid eventoId, byte[] foto, Guid? presenteId, ILogger registro, CancellationToken ct)
    {
        try { return await fotos.Guardar(eventoId, foto, presenteId, ct); }
        catch (Exception x) when (!ct.IsCancellationRequested) { registro.LogError(x, "Foto não guardada: {Motivo}", x.Message); return null; }
    }
}

public static class Imagem
{
    public const int Maximo = 5 * 1024 * 1024;

    /// <summary>Descobre o tipo pelo conteúdo. O nome e o tipo informados pelo navegador não são confiáveis.</summary>
    public static string? Tipo(ReadOnlySpan<byte> b) => b switch
    {
        [0xFF, 0xD8, 0xFF, ..] => "image/jpeg",
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ..] => "image/png",
        [0x52, 0x49, 0x46, 0x46, _, _, _, _, 0x57, 0x45, 0x42, 0x50, ..] => "image/webp",
        _ => null,
    };
}

/// <summary>Modo simulado: guarda neste computador. Só quem participa do evento consegue abrir.</summary>
public class FotosEmPasta(IConfiguration config, IHostEnvironment ambiente) : IFotos
{
    private string Caminho(Guid eventoId, Guid? presenteId) =>
        Path.Combine(Path.GetFullPath(config["Fotos:Pasta"] ?? "../../.local/fotos", ambiente.ContentRootPath), presenteId is { } p ? $"{eventoId:N}-{p:N}" : eventoId.ToString("N"));

    public async Task<string> Guardar(Guid eventoId, byte[] foto, Guid? presenteId = null, CancellationToken ct = default)
    {
        var caminho = Caminho(eventoId, presenteId);
        Directory.CreateDirectory(Path.GetDirectoryName(caminho)!);
        await File.WriteAllBytesAsync(caminho, foto, ct);
        return $"/e/{eventoId}{(presenteId is { } p ? $"/presentes/{p}" : "")}/foto?v={Convert.ToHexStringLower(SHA256.HashData(foto))[..12]}";
    }

    public async Task<byte[]?> Ler(Guid eventoId, Guid? presenteId, CancellationToken ct) =>
        File.Exists(Caminho(eventoId, presenteId)) ? await File.ReadAllBytesAsync(Caminho(eventoId, presenteId), ct) : null;
}

/// <summary>Cloudinary. Só entra em uso com Fotos:Provedor = "cloudinary" e chaves próprias deste projeto.</summary>
public class FotosCloudinary(HttpClient http, IConfiguration config, TimeProvider tempo) : IFotos
{
    public const string Pasta = "casamento";   // separada de qualquer outro projeto

    public async Task<string> Guardar(Guid eventoId, byte[] foto, Guid? presenteId = null, CancellationToken ct = default)
    {
        foreach (var nome in new[] { "Cloudinary:Nuvem", "Cloudinary:Chave", "Cloudinary:Segredo" })
            if (string.IsNullOrWhiteSpace(config[nome])) throw new InvalidOperationException("Falta " + Configuracao.NoServidor(nome));
        var campos = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["type"] = "authenticated",   // só abre com endereço assinado
            ["public_id"] = presenteId is { } p ? $"{Pasta}/{eventoId:N}-{p:N}" : $"{Pasta}/{eventoId:N}",
            ["timestamp"] = tempo.GetUtcNow().ToUnixTimeSeconds().ToString(),
            ["transformation"] = "c_limit,w_1600,h_1600,q_auto",   // grava já reduzida
        };
        var texto = string.Join('&', campos.Select(c => $"{c.Key}={c.Value}")) + config["Cloudinary:Segredo"];
        campos["signature"] = Convert.ToHexStringLower(SHA1.HashData(Encoding.UTF8.GetBytes(texto)));
        campos["api_key"] = config["Cloudinary:Chave"] ?? "";

        using var corpo = new MultipartFormDataContent();
        foreach (var (nome, valor) in campos) corpo.Add(new StringContent(valor), nome);
        corpo.Add(new ByteArrayContent(foto), "file", "foto");
        using var resposta = await http.PostAsync($"https://api.cloudinary.com/v1_1/{config["Cloudinary:Nuvem"]}/image/upload", corpo, ct);
        resposta.EnsureSuccessStatusCode();
        using var json = await JsonDocument.ParseAsync(await resposta.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        return json.RootElement.GetProperty("secure_url").GetString()!;
    }
}
