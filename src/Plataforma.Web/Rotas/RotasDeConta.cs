using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Web.Rotas;

public static class RotasDeConta
{
    public static void MapConta(this WebApplication app)
    {
        var g = app.MapGroup("/conta").RequireRateLimiting("conta");

        g.MapPost("/criar", async (IFormCollection campos, UserManager<Usuario> usuarios, SignInManager<Usuario> login) =>
        {
            var f = new Formulario(campos);
            var nome = f.Texto("nome", 80);
            var email = f.Texto("email", 254);
            var senha = campos["senha"].ToString();
            var voltar = campos["voltar"].ToString();
            var pagina = QueryHelpers.AddQueryString("/criar-conta", "voltar", voltar);
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);

            var origem = Formulario.Limpo(campos, "origem");
            var usuario = new Usuario
            {
                Nome = nome, UserName = email, Email = email,
                Origem = origem.Length is > 0 and <= 40 ? origem : null,
            };
            IdentityResult r;
            try { r = await usuarios.CreateAsync(usuario, senha); }
            catch (DbUpdateException) { return Voltar(pagina, "erro", "cadastro"); } // dois cliques ao mesmo tempo
            if (!r.Succeeded) return Voltar(pagina, "erro", "cadastro");
            await login.SignInAsync(usuario, isPersistent: true);
            return Results.LocalRedirect(Destino(voltar));
        });

        g.MapPost("/entrar", async (IFormCollection campos, SignInManager<Usuario> login) =>
        {
            var voltar = campos["voltar"].ToString();
            var r = await login.PasswordSignInAsync(Formulario.Limpo(campos, "email"), campos["senha"].ToString(),
                isPersistent: true, lockoutOnFailure: true);
            return r.Succeeded
                ? Results.LocalRedirect(Destino(voltar))
                : Voltar(QueryHelpers.AddQueryString("/entrar", "voltar", voltar), "erro", "login");
        });

        g.MapPost("/sair", async (IFormCollection _, SignInManager<Usuario> login) =>
        {
            await login.SignOutAsync();
            return Results.LocalRedirect("/");
        }).DisableRateLimiting();   // sair nunca pode falhar por excesso de tentativas

        g.MapPost("/esqueci", async (IFormCollection campos, UserManager<Usuario> usuarios, Correio correio, LimiteDeSenha limite,
            IOptions<Marca> marca, IConfiguration config, HttpRequest req) =>
        {
            var usuario = await usuarios.FindByEmailAsync(Formulario.Limpo(campos, "email"));
            if (usuario is not null && limite.Pode(usuario.Id))
            {
                var token = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(await usuarios.GeneratePasswordResetTokenAsync(usuario)));
                var link = $"{Endereco(config, req)}/nova-senha?u={usuario.Id}&t={token}";
                // Sem o nome da pessoa: ele é texto livre e viraria isca em um e-mail nosso.
                correio.Mandar(new(usuario.Email!, $"Crie outra senha no {marca.Value.Nome}",
                    $"Oi.\n\nPara criar outra senha, abra este link em até 2 horas:\n{link}\n\nSe não foi você, pode ignorar."), seFalhar: () => limite.Devolver(usuario.Id));
            }
            return Voltar("/entrar", "aviso", "email-enviado"); // mesma resposta, exista a conta ou não
        });

        g.MapPost("/nova-senha", async (IFormCollection campos, UserManager<Usuario> usuarios, LimiteDaConfirmacao confirmacao) =>
        {
            var usuario = await usuarios.FindByIdAsync(Formulario.Limpo(campos, "u"));
            string token;
            try { token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(campos["t"].ToString())); }
            catch (FormatException) { return Voltar("/entrar", "erro", "link"); }
            if (usuario is null) return Voltar("/entrar", "erro", "link");
            var r = await usuarios.ResetPasswordAsync(usuario, token, campos["senha"].ToString());
            if (!r.Succeeded) return Voltar("/entrar", "erro", "link");
            // Quem abriu o e-mail provou que a conta é sua: as senhas erradas de antes não seguram a nova.
            await usuarios.SetLockoutEndDateAsync(usuario, null);
            await usuarios.ResetAccessFailedCountAsync(usuario);
            confirmacao.Zerar(usuario.Id);
            return Voltar("/entrar", "aviso", "senha-trocada");
        });
    }

    /// <summary>Pede a senha de novo antes do que é grave. Os erros daqui e os da entrada não se misturam. Nulo se confere.</summary>
    internal static async Task<string?> ErroDaSenha(UserManager<Usuario> usuarios, LimiteDaConfirmacao limite, Usuario eu, IFormCollection campos)
    {
        if (!limite.Pode(eu.Id)) return "senhatravada";   // gasta a vez antes de conferir: muitos pedidos juntos não ganham chutes a mais
        if (!await usuarios.CheckPasswordAsync(eu, campos["senha"].ToString())) return "senha";
        limite.Zerar(eu.Id);
        return null;
    }

    public static string? Id(this ClaimsPrincipal p) => p.FindFirstValue(ClaimTypes.NameIdentifier);

    /// <summary>Só aceita caminhos deste site, para um link não levar a pessoa a outro lugar depois do login.</summary>
    public static string Destino(string? voltar) =>
        voltar is { Length: > 1 } && voltar[0] == '/' && voltar[1] is not ('/' or '\\') && !voltar.Any(char.IsControl) ? voltar : "/eventos";

    public static IResult Voltar(string caminho, string tipo, string codigo) =>
        Results.LocalRedirect(QueryHelpers.AddQueryString(caminho, tipo, codigo));

    /// <summary>Em produção usa o endereço configurado: o cabeçalho Host pode ser forjado.</summary>
    public static string Endereco(IConfiguration config, HttpRequest req) =>
        config["EnderecoPublico"]?.TrimEnd('/') is { Length: > 0 } fixo ? fixo : $"{req.Scheme}://{req.Host}";
}
