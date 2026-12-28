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
            var u = new Usuario { Nome = nome, UserName = email, Email = email, EmailConfirmed = true, Origem = "exemplo" };
            var r = await usuarios.CreateAsync(u, senha);
            return r.Succeeded ? u : throw new InvalidOperationException(string.Join("; ", r.Errors.Select(e => e.Description)));
        }
        var (marina, davi) = (await Pessoa("Marina", "marina@exemplo.test"), await Pessoa("Davi", "davi@exemplo.test"));

        var evento = new Evento { Nome = "Casamento da Marina e do Davi", Data = hoje.AddMonths(14), Meta = 38_000, Plano = s.GetRequiredService<Planos>().DeQuemChega };
        evento.Membros.AddRange([new() { UsuarioId = marina.Id, EntrouEm = DateTime.UtcNow.AddDays(-2) }, new() { UsuarioId = davi.Id, EntrouEm = DateTime.UtcNow.AddDays(-1) }]);
        db.Eventos.Add(evento);
        await db.SaveChangesAsync();
        db.AbrirEvento(evento.Id);

        decimal[] valores = [600, 850, 700, 1200, 900, 1000, 750, 1400];
        for (var i = 0; i < valores.Length; i++)
            db.Add(new Aporte { Quem = i % 2 == 0 ? "Marina" : "Davi", Valor = valores[i], Data = hoje.AddDays(-14 * (valores.Length - i)) });

        var ordem = 0;
        void Item(string categoria, string descricao, decimal previsto, decimal? fechado = null, decimal entrada = 0, int vezes = 1, int pagas = 0, string? fornecedor = null, int? unidades = null, string[]? nomes = null, FormaDePagamento? forma = null)
        {
            var item = new ItemOrcamento { Categoria = categoria, Descricao = descricao, Previsto = previsto, Contratado = fechado, Fornecedor = fornecedor, Ordem = ++ordem, Unidades = unidades, Nomes = [.. nomes ?? []], Forma = forma };
            db.Add(item);
            if (fechado is null) return;
            var n = 0;
            foreach (var p in Contrato.Pagamentos(fechado.Value, entrada, vezes, hoje.AddMonths(-pagas).AddDays(9)))
                db.Add(new Parcela { ItemId = item.Id, Numero = ++n, Valor = p.Valor, Vencimento = p.Vencimento, PagoEm = n <= pagas ? p.Vencimento : null });
        }
        Item("Cartório e cerimônia", "Cartório e celebrante", 1_600, 1_500, 300, 4, 2, "Juliana Prado, celebrante (fictícia)", forma: FormaDePagamento.Cartao);
        Item("Música", "DJ e som", 2_200);
        Item("Comida e bebida", "Jantar", 14_400, unidades: 90, nomes: ["Vó Lourdes", "Seu Antônio", "Dona Cida", "Célia", "Osvaldo", "Bia", "Rafa", "Tio Zeca", "Neide",
            "Jorge", "Paula", "Téo", "Iara", "Marcos", "Lúcia", "Dudu", "Sônia", "Beto", "Aline", "Caio", "Rita", "Nando", "Vera", "Prima Tati", "Gustavo", "Lia"]);
        Item("Fotos e vídeo", "Fotógrafa", 4_300);
        Item("Roupas", "Vestido e terno", 3_200);
        Item("Local", "Salão do sítio", 6_500);
        await db.SaveChangesAsync();

        // A senha fica só no cofre local da máquina, fora do git.
        var arquivo = Path.GetFullPath("../../.local/login-de-teste.txt", s.GetRequiredService<IHostEnvironment>().ContentRootPath);
        await File.WriteAllTextAsync(arquivo, $"Login de teste (casal ficticio, so neste computador)\n\nE-mail: marina@exemplo.test\nE-mail: davi@exemplo.test\nSenha das duas contas: {senha}\n");
        Console.WriteLine($"Exemplo criado. Login em {arquivo}");
    }
}
