using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Plataforma.Nucleo;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Web.Dados;

/// <summary>Casal fictício para ver o sistema cheio. Só roda com --migrar --exemplo, em desenvolvimento.</summary>
public static class Exemplo
{
    public static async Task Criar(IServiceProvider s)
    {
        if (!s.GetRequiredService<IHostEnvironment>().IsDevelopment()) throw new InvalidOperationException("O exemplo só existe em desenvolvimento.");
        var db = s.GetRequiredService<AppDb>();
        var usuarios = s.GetRequiredService<UserManager<Usuario>>();
        var hoje = s.GetRequiredService<Relogio>().Hoje;
        if (await usuarios.FindByEmailAsync("marina@exemplo.test") is not null) { Console.WriteLine("O exemplo já existe."); return; }

        var senha = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(8));
        async Task<Usuario> Pessoa(string nome, string email)
        {
            var u = new Usuario { Nome = nome, UserName = email, Email = email, Origem = "exemplo" };
            var r = await usuarios.CreateAsync(u, senha);
            return r.Succeeded ? u : throw new InvalidOperationException(string.Join("; ", r.Errors.Select(e => e.Description)));
        }
        var (marina, davi) = (await Pessoa("Marina", "marina@exemplo.test"), await Pessoa("Davi", "davi@exemplo.test"));

        var evento = new Evento { Nome = "Casamento da Marina e do Davi", Data = hoje.AddMonths(14), Meta = 38_000 };
        evento.Membros.AddRange([new() { UsuarioId = marina.Id }, new() { UsuarioId = davi.Id }]);
        db.Eventos.Add(evento);
        await db.SaveChangesAsync();
        db.AbrirEvento(evento.Id);

        decimal[] valores = [600, 850, 700, 1200, 900, 1000, 750, 1400];
        for (var i = 0; i < valores.Length; i++)
            db.Add(new Aporte { Quem = i % 2 == 0 ? "Marina" : "Davi", Valor = valores[i], Data = hoje.AddDays(-14 * (valores.Length - i)) });

        void Item(string categoria, string descricao, decimal previsto, decimal? fechado = null, decimal entrada = 0, int vezes = 1, int pagas = 0, string? fornecedor = null)
        {
            var item = new ItemOrcamento { Categoria = categoria, Descricao = descricao, Previsto = previsto, Contratado = fechado, Fornecedor = fornecedor };
            db.Add(item);
            if (fechado is null) return;
            var n = 0;
            foreach (var p in Contrato.Pagamentos(fechado.Value, entrada, vezes, hoje.AddMonths(-pagas).AddDays(9)))
                db.Add(new Parcela { ItemId = item.Id, Numero = ++n, Valor = p.Valor, Vencimento = p.Vencimento, PagoEm = n <= pagas ? p.Vencimento : null });
        }
        Item("Local", "Salão do sítio", 7_000, 6_500, 1_300, 8, 2, "Sítio Boa Hora (fictício)");
        Item("Comida e bebida", "Jantar para 90 pessoas", 14_400);
        Item("Fotos e vídeo", "Fotógrafa, 8 horas", 4_000, 4_300, 0, 10, 0, "Ateliê Lume (fictício)");
        Item("Roupas", "Vestido e terno", 3_200);
        Item("Música", "DJ e som", 2_200);
        Item("Cartório e cerimônia", "Cartório e celebrante", 1_500);
        await db.SaveChangesAsync();

        // A senha fica só no cofre local da máquina, fora do git.
        var arquivo = Path.GetFullPath("../../.local/login-de-teste.txt", s.GetRequiredService<IHostEnvironment>().ContentRootPath);
        await File.WriteAllTextAsync(arquivo, $"Login de teste (casal ficticio, so neste computador)\n\nE-mail: marina@exemplo.test\nE-mail: davi@exemplo.test\nSenha das duas contas: {senha}\n");
        Console.WriteLine($"Exemplo criado. Login em {arquivo}");
    }
}
