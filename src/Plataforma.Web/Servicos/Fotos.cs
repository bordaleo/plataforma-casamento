using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Plataforma.Web.Servicos;

/// <summary>Guarda a capa do evento, a foto de um presente dele ou uma do álbum. Uma de cada: a nova substitui a anterior.</summary>
public interface IFotos
{
    /// <returns>O endereço da foto, para usar na página.</returns>
    /// <remarks>O lugar leva sempre o evento: o id vem do navegador e poderia ser o de outro casal. O grupo separa o álbum dos presentes.</remarks>
    Task<string> Guardar(Guid eventoId, byte[] foto, Guid? id = null, CancellationToken ct = default, string grupo = Presentes);
    Task Apagar(Guid eventoId, Guid? id, string grupo, CancellationToken ct = default);

    /// <summary>Falso enquanto faltam as chaves do serviço: nada foi para lá, e nada adianta pedir.</summary>
    bool Pronto => true;

    const string Presentes = "presentes", Album = "album";
    static string Nome(Guid eventoId, Guid? id, string grupo) => id is { } i ? grupo == Presentes ? $"{eventoId:N}-{i:N}" : $"{eventoId:N}-{grupo}-{i:N}" : eventoId.ToString("N");
}

public static class GuardarFoto
{
    /// <summary>Nulo se o serviço de fotos falhou, demorou ou não está configurado. O motivo vai para o registro.</summary>
    public static async Task<string?> Tentar(this IFotos fotos, Guid eventoId, byte[] foto, Guid? id, ILogger registro, CancellationToken ct, string grupo = IFotos.Presentes)
    {
        try { return await fotos.Guardar(eventoId, foto, id, ct, grupo); }
        catch (Exception x) when (!ct.IsCancellationRequested) { registro.LogError(x, "Foto não guardada: {Motivo}", x.Message); return null; }
    }

    /// <summary>A foto já saiu da tela: se o arquivo não puder ser apagado agora, isso não vira erro para o casal. Falso pede nova tentativa.</summary>
    public static async Task<bool> TentarApagar(this IFotos fotos, Guid eventoId, Guid? id, string grupo, ILogger registro)
    {
        try { await fotos.Apagar(eventoId, id, grupo); return true; }
        catch (Exception x) { registro.LogError(x, "Arquivo de foto não apagado: {Motivo}", x.Message); return false; }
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
    private string Caminho(Guid eventoId, Guid? id, string grupo) =>
        Path.Combine(Path.GetFullPath(config["Fotos:Pasta"] ?? "../../.local/fotos", ambiente.ContentRootPath), IFotos.Nome(eventoId, id, grupo));

    public async Task<string> Guardar(Guid eventoId, byte[] foto, Guid? id = null, CancellationToken ct = default, string grupo = IFotos.Presentes)
    {
        var caminho = Caminho(eventoId, id, grupo);
        Directory.CreateDirectory(Path.GetDirectoryName(caminho)!);
        await File.WriteAllBytesAsync(caminho, foto, ct);
        return $"/e/{eventoId}{(id is { } i ? $"/{grupo}/{i}" : "")}/foto?v={Convert.ToHexStringLower(SHA256.HashData(foto))[..12]}";
    }

    public async Task<byte[]?> Ler(Guid eventoId, Guid? id, CancellationToken ct, string grupo = IFotos.Presentes) =>
        File.Exists(Caminho(eventoId, id, grupo)) ? await File.ReadAllBytesAsync(Caminho(eventoId, id, grupo), ct) : null;

    public Task Apagar(Guid eventoId, Guid? id, string grupo, CancellationToken ct = default)
    {
        if (File.Exists(Caminho(eventoId, id, grupo))) File.Delete(Caminho(eventoId, id, grupo));   // a pasta pode nem existir ainda
        return Task.CompletedTask;
    }
}

/// <summary>Cloudinary. Só entra em uso com Fotos:Provedor = "cloudinary" e chaves próprias deste projeto.</summary>
public class FotosCloudinary(HttpClient http, IConfiguration config, TimeProvider tempo) : IFotos
{
    public const string Pasta = "casamento";   // separada de qualquer outro projeto
    private static readonly string[] Chaves = ["Cloudinary:Nuvem", "Cloudinary:Chave", "Cloudinary:Segredo"];

    public bool Pronto => Chaves.All(x => !string.IsNullOrWhiteSpace(config[x]));

    public async Task<string> Guardar(Guid eventoId, byte[] foto, Guid? id = null, CancellationToken ct = default, string grupo = IFotos.Presentes)
    {
        using var json = await Pedir("upload", new() { ["public_id"] = $"{Pasta}/{IFotos.Nome(eventoId, id, grupo)}", ["transformation"] = "c_limit,w_1600,h_1600,q_auto" }, foto, ct);   // grava já reduzida
        return json.RootElement.GetProperty("secure_url").GetString()!;
    }

    /// <summary>"invalidate" pede para as cópias espalhadas pela rede saírem também. Isso pode demorar: a tela não promete que some na hora.</summary>
    public async Task Apagar(Guid eventoId, Guid? id, string grupo, CancellationToken ct = default) =>
        (await Pedir("destroy", new() { ["public_id"] = $"{Pasta}/{IFotos.Nome(eventoId, id, grupo)}", ["invalidate"] = "true" }, null, ct)).Dispose();

    private async Task<JsonDocument> Pedir(string acao, Dictionary<string, string> pedido, byte[]? foto, CancellationToken ct)
    {
        foreach (var nome in Chaves)
            if (string.IsNullOrWhiteSpace(config[nome])) throw new InvalidOperationException("Falta " + Configuracao.NoServidor(nome));
        var campos = new SortedDictionary<string, string>(pedido, StringComparer.Ordinal)
        {
            ["type"] = "authenticated",   // só abre com endereço assinado
            ["timestamp"] = tempo.GetUtcNow().ToUnixTimeSeconds().ToString(),
        };
        var texto = string.Join('&', campos.Select(c => $"{c.Key}={c.Value}")) + config["Cloudinary:Segredo"];
        campos["signature"] = Convert.ToHexStringLower(SHA1.HashData(Encoding.UTF8.GetBytes(texto)));
        campos["api_key"] = config["Cloudinary:Chave"] ?? "";

        using var corpo = new MultipartFormDataContent();
        foreach (var (nome, valor) in campos) corpo.Add(new StringContent(valor), nome);
        if (foto is not null) corpo.Add(new ByteArrayContent(foto), "file", "foto");
        using var resposta = await http.PostAsync($"https://api.cloudinary.com/v1_1/{config["Cloudinary:Nuvem"]}/image/{acao}", corpo, ct);
        resposta.EnsureSuccessStatusCode();
        return await JsonDocument.ParseAsync(await resposta.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
    }
}
