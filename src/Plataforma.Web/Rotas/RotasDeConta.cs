using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Plataforma.Web.Dados;
using Plataforma.Web.Dominio;
using Plataforma.Web.Servicos;

namespace Plataforma.Web.Rotas;

public static class RotasDeConta
{
    public static void MapConta(this WebApplication app)
    {
        var g = app.MapGroup("/conta").RequireRateLimiting("conta");

        g.MapPost("/criar", async (IFormCollection campos, UserManager<Usuario> usuarios, SignInManager<Usuario> login, Codigos codigos, HttpContext http) =>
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
            // Sem vez para mandar, a tela não diz que mandou. Se o serviço de e-mail falhar depois, a vez volta e a pessoa pede outro.
            return Voltar(QueryHelpers.AddQueryString("/confirmar-email", "voltar", Destino(voltar)), "aviso", codigos.Mandar(usuario, http) switch { null => "codigo", "codigosdemais" => "demais", var x => x });
        });

        // O código só vale para quem está nesta conta: quem recebe um que não pediu não abre nada para ninguém.
        g.MapPost("/confirmar", async (IFormCollection campos, HttpContext http, UserManager<Usuario> usuarios, Codigos codigos) =>
        {
            if (await usuarios.Eu(http.User) is not { } eu) return Results.Unauthorized();
            var voltar = campos["voltar"].ToString();
            if (!eu.EmailConfirmed && await codigos.Erro(eu, campos["codigo"].ToString(), http) is { } erro)
                return Voltar(QueryHelpers.AddQueryString("/confirmar-email", "voltar", voltar), "erro", erro);
            return Results.LocalRedirect(Destino(voltar));
        }).RequireAuthorization();

        g.MapPost("/codigo", async (IFormCollection _, HttpContext http, UserManager<Usuario> usuarios, Codigos codigos) =>
        {
            if (await usuarios.Eu(http.User) is not { } eu) return Results.Unauthorized();
            return !eu.EmailConfirmed && codigos.Mandar(eu, http) is { } erro ? Voltar("/confirmar-email", "erro", erro) : Voltar("/confirmar-email", "aviso", "codigo");
        }).RequireAuthorization();

        // Corrige o e-mail digitado errado, só enquanto a conta está vazia e ninguém provou que ele é seu.
        g.MapPost("/email", async (IFormCollection campos, HttpContext http, AppDb db, UserManager<Usuario> usuarios, SignInManager<Usuario> login, Codigos codigos) =>
        {
            const string pagina = "/confirmar-email";
            if (await usuarios.Eu(http.User) is not { } eu) return Results.Unauthorized();
            if (eu.EmailConfirmed || await db.Membros.AnyAsync(m => m.UsuarioId == eu.Id)) return Voltar(pagina, "erro", "emailfixo");
            var f = new Formulario(campos);
            var email = f.Texto("email", 254);
            if (!f.Ok) return Voltar(pagina, "erro", f.Erro!);
            if (string.Equals(email, eu.Email, StringComparison.OrdinalIgnoreCase)) return Voltar(pagina, "erro", "mesmoemail");
            // Sem vaga, aqui não adianta indicar "Esqueci a senha": o link iria para o endereço errado.
            if (codigos.SemVez(eu.Id, email, http) is { } semVez) return Voltar(pagina, "erro", semVez == "semvaga" ? "trocadepois" : semVez);
            eu.UserName = eu.Email = email;
            // Grava o e-mail e invalida, de uma vez, o código e os links de senha que foram para o endereço errado.
            IdentityResult r;
            try { r = await usuarios.UpdateSecurityStampAsync(eu); }
            catch (DbUpdateException) { r = IdentityResult.Failed(); }
            if (!r.Succeeded)
            {
                codigos.Devolver(eu.Id, email, Rede.De(http), aContaPaga: true);   // nada saiu para ninguém, mas perguntar por muitos endereços tem limite
                return Voltar(pagina, "erro", "emailusado");
            }
            await login.RefreshSignInAsync(eu);
            codigos.Mandar(eu, http, jaContou: true);
            return Voltar(pagina, "aviso", "codigo");
        }).RequireAuthorization();

        g.MapPost("/entrar", async (IFormCollection campos, SignInManager<Usuario> login) =>
        {
            var voltar = campos["voltar"].ToString();
            var (email, senha) = (Formulario.Limpo(campos, "email"), campos["senha"].ToString());
            // Sem conta ou com a conta travada, gasta o mesmo tempo: a demora da resposta não conta a ninguém quais e-mails têm cadastro.
            if (await login.UserManager.FindByNameAsync(email) is not { } u || await login.UserManager.IsLockedOutAsync(u)) login.UserManager.PasswordHasher.VerifyHashedPassword(new() { Nome = "" }, SenhaDeNinguem.Value, senha);
            var r = await login.PasswordSignInAsync(email, senha, isPersistent: true, lockoutOnFailure: true);
            return r.Succeeded
                ? Results.LocalRedirect(Destino(voltar))
                : Voltar(QueryHelpers.AddQueryString("/entrar", "voltar", voltar), "erro", "login");
        });

        g.MapPost("/sair", async (IFormCollection _, SignInManager<Usuario> login) =>
        {
            await login.SignOutAsync();
            return Results.LocalRedirect("/");
        }).DisableRateLimiting();   // sair nunca pode falhar por excesso de tentativas

        g.MapPost("/esqueci", async (IFormCollection campos, UserManager<Usuario> usuarios, Correio correio, LimiteDeSenha limite, LimiteDeSenhaPorRede porRede,
            IOptions<Marca> marca, IConfiguration config, HttpContext http) =>
        {
            // Conta todo pedido, exista a conta ou não: assim a recusa não revela quem tem conta.
            if (!porRede.Pode(Rede.De(http))) return Voltar("/esqueci-a-senha", "erro", "senhasdemais");
            var usuario = await usuarios.FindByEmailAsync(Formulario.Limpo(campos, "email"));
            // Quem já provou que o e-mail é seu conta só por si: outra conta, com um apelido da mesma caixa, não tira o link dele.
            var soEle = usuario?.EmailConfirmed == true;
            if (usuario is not null && (soEle ? limite.Pode(usuario.Id) : limite.PodeOsDois(usuario.Id, usuario.Email!)))
            {
                var (id, email) = (usuario.Id, usuario.Email!);
                var token = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(await usuarios.GeneratePasswordResetTokenAsync(usuario)));
                var link = $"{Endereco(config, http.Request)}/nova-senha?u={usuario.Id}&t={token}";
                // Sem o nome da pessoa: ele é texto livre e viraria isca em um e-mail nosso.
                correio.Mandar(new(email, $"Crie outra senha no {marca.Value.Nome}",
                    $"Oi.\n\nPara criar outra senha, abra este link em até 2 horas:\n{link}\n\nSe não foi você, pode ignorar."), seFalhar: () => { if (soEle) limite.Devolver(id); else limite.DevolverOsDois(id, email); });
            }
            return Voltar("/entrar", "aviso", "email-enviado"); // mesma resposta, exista a conta ou não
        });

        g.MapPost("/nova-senha", async (IFormCollection campos, AppDb db, UserManager<Usuario> usuarios, LimiteDaConfirmacao confirmacao, Correio correio) =>
        {
            var usuario = await usuarios.FindByIdAsync(Formulario.Limpo(campos, "u"));
            string token;
            try { token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(campos["t"].ToString())); }
            catch (FormatException) { return Voltar("/entrar", "erro", "link"); }
            if (usuario is null) return Voltar("/entrar", "erro", "link");
            usuario.EmailConfirmed = true;   // quem abriu o link provou que o e-mail é seu. Grava junto com a senha, ou não grava nada
            var r = await usuarios.ResetPasswordAsync(usuario, token, campos["senha"].ToString());
            if (!r.Succeeded) return Voltar("/entrar", "erro", "link");
            // As senhas erradas de antes não seguram a nova.
            await usuarios.SetLockoutEndDateAsync(usuario, null);
            await usuarios.ResetAccessFailedCountAsync(usuario);
            confirmacao.Zerar(usuario.Id);
            // Quem estava dentro com a senha antiga podia ter guardado o link que põe outra pessoa na conta e o que mostra as mesas ao buffet.
            var delas = db.Eventos.Where(e => e.Membros.Any(m => m.UsuarioId == usuario.Id));
            var comBuffet = await delas.Where(e => e.CodigoDoBuffet != null).SelectMany(e => e.Membros).Select(m => m.Usuario!.Email).Distinct().ToListAsync();
            await delas.ExecuteUpdateAsync(s => s.SetProperty(e => e.CodigoConvite, (string?)null).SetProperty(e => e.CodigoDoBuffet, (string?)null));
            if (comBuffet.Count > 0) correio.MandarATodos(comBuffet, "O link do buffet foi desligado", "Oi.\n\nA senha de uma das pessoas da conta do casamento foi trocada. Por segurança, o link do buffet parou de funcionar: quem conhecia a senha antiga podia ter guardado.\n\nPara o buffet continuar vendo as mesas, criem outro link em Mesas e mandem a ele.");
            return Voltar("/entrar", "aviso", "senha-trocada");
        });
    }

    private static readonly Lazy<string> SenhaDeNinguem = new(() => new PasswordHasher<Usuario>().HashPassword(new() { Nome = "" }, Guid.NewGuid().ToString()));

    /// <summary>Pede a senha de novo antes do que é grave. Os erros daqui e os da entrada não se misturam. Nulo se confere.</summary>
    internal static async Task<string?> ErroDaSenha(UserManager<Usuario> usuarios, LimiteDaConfirmacao limite, Usuario eu, IFormCollection campos)
    {
        if (!limite.Pode(eu.Id)) return "senhatravada";   // gasta a vez antes de conferir: muitos pedidos juntos não ganham chutes a mais
        if (!await usuarios.CheckPasswordAsync(eu, campos["senha"].ToString())) return "senha";
        limite.Zerar(eu.Id);
        return null;
    }

    /// <summary>
    /// Quem está na conta, se esta entrada ainda vale. Confere na hora: quem abriu a conta com o e-mail de outra pessoa
    /// perde o acesso assim que ela troca a senha, sem os minutos que o cookie levaria para cair.
    /// </summary>
    internal static async Task<Usuario?> Eu(this UserManager<Usuario> usuarios, ClaimsPrincipal p) =>
        await usuarios.GetUserAsync(p) is { } u && p.FindFirstValue(usuarios.Options.ClaimsIdentity.SecurityStampClaimType) == u.SecurityStamp ? u : null;

    /// <summary>Nulo se a pessoa pode criar um casamento ou entrar em um: a entrada vale e o e-mail foi confirmado.</summary>
    internal static async Task<IResult?> FaltaConfirmar(this UserManager<Usuario> usuarios, ClaimsPrincipal p) =>
        await usuarios.Eu(p) is not { } eu ? Results.Unauthorized() : eu.EmailConfirmed ? null : Voltar("/confirmar-email", "erro", "confirmar");

    public static string? Id(this ClaimsPrincipal p) => p.FindFirstValue(ClaimTypes.NameIdentifier);

    /// <summary>Só aceita caminhos deste site, para um link não levar a pessoa a outro lugar depois do login.</summary>
    public static string Destino(string? voltar) =>
        voltar is { Length: > 1 } && voltar[0] == '/' && voltar[1] is not ('/' or '\\') && voltar.All(c => c is > ' ' and < (char)127) ? voltar : "/eventos";

    public static IResult Voltar(string caminho, string tipo, string codigo) =>
        Results.LocalRedirect(QueryHelpers.AddQueryString(caminho, tipo, codigo));

    /// <summary>Em produção usa o endereço configurado: o cabeçalho Host pode ser forjado.</summary>
    public static string Endereco(IConfiguration config, HttpRequest req) =>
        config["EnderecoPublico"]?.TrimEnd('/') is { Length: > 0 } fixo ? fixo : $"{req.Scheme}://{req.Host}";
}
